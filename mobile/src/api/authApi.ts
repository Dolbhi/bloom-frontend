import { requestJson } from './httpClient';
import type { AccountUser, AuthResponse, AuthTokens } from '../types/auth';

export function login(email: string, password: string) {
  return requestJson<AuthResponse>('/auth/login/', {
    method: 'POST',
    body: { email, password },
  });
}

export function signUp(email: string, password: string, displayName: string) {
  return requestJson<AuthResponse>('/auth/signup/', {
    method: 'POST',
    body: { email, password, display_name: displayName },
  });
}

export function refreshTokens(refresh: string) {
  return requestJson<AuthTokens>('/auth/refresh/', {
    method: 'POST',
    body: { refresh },
  });
}

export function getCurrentUser(access: string) {
  return requestJson<AccountUser>('/users/me/', { accessToken: access });
}

export function resendVerification(email: string) {
  return requestJson<{ message: string }>('/auth/resend-verification/', {
    method: 'POST',
    body: { email },
  });
}
