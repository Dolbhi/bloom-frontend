import * as SecureStore from 'expo-secure-store';

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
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
  return SecureStore.getItemAsync(refreshTokenKey);
}

export async function saveRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(refreshTokenKey, token);
}

export async function deleteRefreshToken(): Promise<void> {
  await SecureStore.deleteItemAsync(refreshTokenKey);
}

export function absoluteApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return `${apiBaseUrl}${url}`;
  return new URL(url, `${apiBaseUrl}/`).toString();
}
