import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

let webRefreshToken: string | null = null;
const webRefreshTokenKey = 'bloom.refreshToken';

function readWebRefreshToken(): string | null {
  if (typeof window === 'undefined') return webRefreshToken;
  if (webRefreshToken === null) {
    webRefreshToken = window.localStorage.getItem(webRefreshTokenKey);
  }
  return webRefreshToken;
}

function writeWebRefreshToken(token: string | null): void {
  webRefreshToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      window.localStorage.setItem(webRefreshTokenKey, token);
    } else {
      window.localStorage.removeItem(webRefreshTokenKey);
    }
  }
}

const configuredApiUrl =
  process.env.EXPO_PUBLIC_API_URL?.trim()
  ?? process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const urlMatch = configuredApiUrl?.match(/https?:\/\/[^\s"'#]+/i);

export const apiBaseUrl = (() => {
  if (!urlMatch) {
    throw new Error('EXPO_PUBLIC_API_URL must contain an http:// or https:// API URL.');
  }
  const configuredBase = urlMatch[0].replace(/\/+$/, '');
  return /\/api\/v1$/i.test(configuredBase)
    ? configuredBase
    : `${configuredBase}/api/v1`;
})();

export const refreshTokenKey = 'bloom.refreshToken';

export async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') return readWebRefreshToken();
  return SecureStore.getItemAsync(refreshTokenKey);
}

export async function saveRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    writeWebRefreshToken(token);
    return;
  }
  await SecureStore.setItemAsync(refreshTokenKey, token);
}

export async function deleteRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') {
    writeWebRefreshToken(null);
    return;
  }
  await SecureStore.deleteItemAsync(refreshTokenKey);
}

export function absoluteApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return `${apiBaseUrl}${url}`;
  return new URL(url, `${apiBaseUrl}/`).toString();
}
