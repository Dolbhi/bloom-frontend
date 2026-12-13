import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  getCurrentUser,
  onSessionExpired,
  restoreSession,
  signOut,
  type User,
} from '@/api/authApi';

type AuthState = {
  status: 'loading' | 'guest' | 'authenticated';
  user: User | null;
  refresh: (knownUser?: User) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [user, setUser] = useState<User | null>(null);

  const refresh = useCallback(async (knownUser?: User) => {
    if (knownUser) {
      setUser(knownUser);
      setStatus('authenticated');
      return;
    }

    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setStatus('authenticated');
    } catch {
      setUser(null);
      setStatus('guest');
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const restored = await restoreSession();
        if (active) {
          setUser(restored);
          setStatus(restored ? 'authenticated' : 'guest');
        }
      } catch {
        if (active) {
          setUser(null);
          setStatus('guest');
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    return onSessionExpired(() => {
      setUser(null);
      setStatus('guest');
    });
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setUser(null);
    setStatus('guest');
  }, []);

  const value = useMemo<AuthState>(() => ({
    status,
    user,
    refresh,
    signOut: logout,
  }), [status, user, refresh, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
