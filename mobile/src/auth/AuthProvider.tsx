import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { ApiError, requestJson, type ApiRequestOptions } from '../api/httpClient';
import {
  getCurrentUser,
  login as loginRequest,
  refreshTokens,
  resendVerification as resendVerificationRequest,
  signUp as signUpRequest,
} from '../api/authApi';
import type { AccountUser, AuthResponse, AuthTokens } from '../types/auth';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  user: AccountUser | null;
  sessionError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  resendVerification: (email: string) => Promise<string>;
  signOut: () => Promise<void>;
  requestAuthenticated: <T>(
    path: string,
    options?: Omit<ApiRequestOptions, 'accessToken'>,
  ) => Promise<T>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const REFRESH_TOKEN_KEY = 'bloom.auth.refreshToken';
let webRefreshToken: string | null = null;

async function readRefreshToken() {
  return Platform.OS === 'web' ? webRefreshToken : SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

async function storeRefreshToken(token: string) {
  if (Platform.OS === 'web') {
    webRefreshToken = token;
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
}

async function deleteRefreshToken() {
  if (Platform.OS === 'web') {
    webRefreshToken = null;
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);
  const refreshPromiseRef = useRef<Promise<string> | null>(null);

  const clearLocalSession = useCallback(async () => {
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    setUser(null);
    setStatus('unauthenticated');
    await deleteRefreshToken();
  }, []);

  const saveSession = useCallback(async (response: AuthResponse) => {
    await storeRefreshToken(response.refresh);
    accessTokenRef.current = response.access;
    refreshTokenRef.current = response.refresh;
    setUser(response.user);
    setStatus('authenticated');
    setSessionError(null);
  }, []);

  const refreshAccessToken = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const currentRefreshToken = refreshTokenRef.current;
    if (!currentRefreshToken) throw new Error('Your session has expired. Please sign in again.');

    const pending = (async () => {
      try {
        const tokens = await refreshTokens(currentRefreshToken);
        await storeRefreshToken(tokens.refresh);
        accessTokenRef.current = tokens.access;
        refreshTokenRef.current = tokens.refresh;
        return tokens.access;
      } catch (error) {
        try {
          await clearLocalSession();
        } catch (clearError) {
          throw new Error(`${errorMessage(error)} Could not clear the expired session: ${errorMessage(clearError)}`);
        }
        throw error;
      }
    })();

    refreshPromiseRef.current = pending;
    try {
      return await pending;
    } finally {
      if (refreshPromiseRef.current === pending) refreshPromiseRef.current = null;
    }
  }, [clearLocalSession]);

  const requestAuthenticated = useCallback<AuthContextValue['requestAuthenticated']>(
    async <T,>(path: string, options?: Omit<ApiRequestOptions, 'accessToken'>) => {
      const accessToken = accessTokenRef.current;
      if (!accessToken) throw new Error('Sign in to continue.');

      try {
        return await requestJson<T>(path, { ...options, accessToken });
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
      }

      const currentAccessToken = accessTokenRef.current;
      const retryToken = currentAccessToken && currentAccessToken !== accessToken
        ? currentAccessToken
        : await refreshAccessToken();

      try {
        return await requestJson<T>(path, { ...options, accessToken: retryToken });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await clearLocalSession();
        throw error;
      }
    },
    [clearLocalSession, refreshAccessToken],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    await saveSession(await loginRequest(email, password));
  }, [saveSession]);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    await saveSession(await signUpRequest(email, password, displayName));
  }, [saveSession]);

  const resendVerification = useCallback(async (email: string) => {
    const response = await resendVerificationRequest(email);
    return response.message;
  }, []);

  const signOut = useCallback(async () => {
    let remoteError: unknown;
    try {
      if (refreshTokenRef.current) {
        const access = await refreshAccessToken();
        const refresh = refreshTokenRef.current;
        if (refresh) {
          await requestJson<void>('/auth/logout/', {
            method: 'POST',
            body: { refresh },
            accessToken: access,
          });
        }
      }
    } catch (error) {
      remoteError = error;
    } finally {
      await clearLocalSession();
    }

    if (remoteError) throw remoteError;
  }, [clearLocalSession, refreshAccessToken]);

  useEffect(() => {
    let mounted = true;

    const restoreSession = async () => {
      try {
        const storedRefreshToken = await readRefreshToken();
        if (!storedRefreshToken) {
          if (mounted) setStatus('unauthenticated');
          return;
        }

        refreshTokenRef.current = storedRefreshToken;
        const tokens: AuthTokens = await refreshTokens(storedRefreshToken);
        await storeRefreshToken(tokens.refresh);
        const currentUser = await getCurrentUser(tokens.access);
        if (!mounted) return;

        accessTokenRef.current = tokens.access;
        refreshTokenRef.current = tokens.refresh;
        setUser(currentUser);
        setStatus('authenticated');
      } catch (error) {
        let message = errorMessage(error);
        accessTokenRef.current = null;
        refreshTokenRef.current = null;
        if (error instanceof ApiError && error.status === 401) {
          try {
            await deleteRefreshToken();
          } catch (clearError) {
            message = `${message} Could not clear the stored session: ${errorMessage(clearError)}`;
          }
        }
        if (mounted) {
          setUser(null);
          setStatus('unauthenticated');
          setSessionError(message);
        }
      }
    };

    void restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    user,
    sessionError,
    signIn,
    signUp,
    resendVerification,
    signOut,
    requestAuthenticated,
  }), [status, user, sessionError, signIn, signUp, resendVerification, signOut, requestAuthenticated]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
