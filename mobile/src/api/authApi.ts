import {
  absoluteApiUrl,
  deleteRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from './apiClient';

export type User = {
  id: string;
  email: string;
  display_name: string;
  reputation: number;
  role: 'user' | 'moderator' | 'admin';
  is_email_verified: boolean;
  can_moderate: boolean;
  reviewer_disabled: boolean;
  reviewer_eligibility: {
    eligible: boolean;
    reason: string;
    disabled: boolean;
    reputation: number;
    reputation_required: number;
    submissions: number;
    submissions_required: number;
    declined_submissions: number;
    declined_percent: number;
    max_declined_percent: number;
  };
  submissions?: {
    next: string | null;
    previous: string | null;
    results: unknown[];
  };
};

type AuthTokens = {
  access: string;
  refresh: string;
  user: User;
};

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

type SessionExpiredListener = () => void;
const sessionExpiredListeners =
  new Set<SessionExpiredListener>();

/**
 * Subscribe to session expiry detected while refreshing an
 * authenticated request. AuthContext uses this to reflect the sign-out
 * that authRequestResponse performs when a refresh cannot succeed.
 */
export function onSessionExpired(
  listener: SessionExpiredListener,
): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

// Used only by the account-checked submission transport. Never log this token.
export function getSubmissionAccessToken(): string | null {
  return accessToken;
}

function notifySessionExpired() {
  for (const listener of sessionExpiredListeners) {
    listener();
  }
}

/**
 * An authenticated request that failed with a non-2xx HTTP status.
 *
 * The status is exposed so callers can distinguish expected conditions
 * (such as an endpoint that is not implemented yet) without matching
 * against human-readable error text.
 */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = await response.json() as Record<string, unknown>;
    if (typeof body.detail === 'string') return body.detail;
    const firstField = Object.keys(body)[0];
    const value = firstField ? body[firstField] : null;
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  } catch {
    // The HTTP status remains the fallback error.
  }
  return `Request failed (${response.status})`;
}

/**
 * Perform an authenticated request and return the raw response.
 *
 * Unlike authRequest, non-2xx responses (for example 400 validation
 * errors) are returned rather than thrown so callers can map the real
 * HTTP status and server message.
 */
export async function authRequestResponse(
  path: string,
  init: RequestInit = {},
  retryAfterRefresh = true,
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  const response = await fetch(absoluteApiUrl(path), { ...init, headers });
  if (response.status === 401 && retryAfterRefresh) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) {
      await signOut();
      notifySessionExpired();
      throw new Error('Your session has expired. Please sign in again.');
    }
    return authRequestResponse(path, init, false);
  }
  return response;
}

export async function authRequest<T>(
  path: string,
  init: RequestInit = {},
  retryAfterRefresh = true,
): Promise<T> {
  const response = await authRequestResponse(path, init, retryAfterRefresh);
  if (!response.ok) throw new ApiRequestError(await parseError(response), response.status);
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refresh = await getRefreshToken();
    if (!refresh) return null;
    const response = await fetch(absoluteApiUrl('/auth/refresh/'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) {
      accessToken = null;
      await deleteRefreshToken();
      return null;
    }
    const tokens = await response.json() as { access: string; refresh: string };
    accessToken = tokens.access;
    await saveRefreshToken(tokens.refresh);
    return tokens.access;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function restoreSession(): Promise<User | null> {
  const refreshed = await refreshAccessToken();
  if (!refreshed) return null;
  return authRequest<User>('/users/me/');
}

export async function login(email: string, password: string): Promise<User> {
  const result = await authRequest<AuthTokens>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }, false);
  accessToken = result.access;
  await saveRefreshToken(result.refresh);
  return result.user;
}

export async function signup(email: string, password: string, displayName: string): Promise<User> {
  const result = await authRequest<AuthTokens>('/auth/signup/', {
    method: 'POST',
    body: JSON.stringify({ email, password, display_name: displayName }),
  }, false);
  accessToken = result.access;
  await saveRefreshToken(result.refresh);
  return result.user;
}

export type PasswordResetResponse = {
  message: string;
};

export async function requestPasswordReset(email: string): Promise<PasswordResetResponse> {
  return authRequest<PasswordResetResponse>('/auth/password-reset/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }, false);
}

export async function signOut(): Promise<void> {
  const refresh = await getRefreshToken();
  if (refresh && accessToken) {
    try {
      await authRequest('/auth/logout/', {
        method: 'POST',
        body: JSON.stringify({ refresh }),
      }, false);
    } catch {
      // Clear the local session even if the backend logout is unavailable.
    }
  }
  accessToken = null;
  await deleteRefreshToken();
}

export async function getCurrentUser(): Promise<User> {
  return authRequest<User>('/users/me/');
}

export async function updateDisplayName(displayName: string): Promise<User> {
  return authRequest<User>('/users/me/', {
    method: 'PATCH',
    body: JSON.stringify({ display_name: displayName }),
  });
}

export async function updateEmail(email: string): Promise<User> {
  return authRequest<User>('/users/me/', {
    method: 'PATCH',
    body: JSON.stringify({ email }),
  });
}

export async function updatePersonalDetails(details: {
  display_name?: string;
  email?: string;
}): Promise<User> {
  return authRequest<User>('/users/me/', {
    method: 'PATCH',
    body: JSON.stringify(details),
  });
}
