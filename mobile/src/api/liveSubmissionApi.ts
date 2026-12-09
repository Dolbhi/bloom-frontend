import { fetch } from 'expo/fetch';
import { apiBaseUrl } from './apiClient';
import { getSubmissionAccessToken } from './authApi';
import { createHttpSubmissionApi, type SubmissionHttpClient } from './httpSubmissionApi';
import { createPhotoTransfer } from './photoTransfer';
import { createSubmissionQueue, type SubmissionQueue } from '../services/submissionQueue';
import { submissionQueueStorage } from '../services/submissionQueueStorage';

const base = apiBaseUrl.replace(/\/+$/, '');
const configuredUrl = new URL(base);
const origin = configuredUrl.origin;
if (configuredUrl.username || configuredUrl.password || configuredUrl.hash || configuredUrl.search ||
    (configuredUrl.protocol !== 'https:' && !(__DEV__ && configuredUrl.protocol === 'http:'))) {
  throw new Error('Invalid submission API configuration.');
}

// Restrict requests to known API paths. CONTRACT.md documents these with a
// trailing slash, so normalise to that canonical form.
function createClient(ownerId: string): SubmissionHttpClient {
  return {
    async request(request) {
      const [path, query] = request.path.split('?');
      const canonical = `${path.replace(/\/+$/, '')}/`;
      if (!['/plants/search/', '/uploads/presign/', '/submissions/'].includes(canonical)) {
        throw new Error('Unsupported submission endpoint.');
      }
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (request.auth === 'required') {
        const token = getSubmissionAccessToken();
        if (!token) return { status: 401, body: null };
        // Verify ownership with the very same token that will sign the write.
        // Do not automatically refresh or replay a publication request.
        const identity = await fetch(`${base}/users/me/`, {
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
          signal: request.signal, redirect: 'error', credentials: 'omit',
        });
        if (!identity.ok) return { status: identity.status, body: null };
        const user = await identity.json() as { id?: string; is_email_verified?: boolean };
        if (user.id !== ownerId || !user.is_email_verified || token !== getSubmissionAccessToken()) {
          return { status: 403, body: null };
        }
        headers.Authorization = `Bearer ${token}`;
      }
      if (request.body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${base}${canonical}${query ? `?${query}` : ''}`, {
        method: request.method, headers,
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
        signal: request.signal, redirect: 'error', credentials: 'omit',
      });
      let body: unknown = null;
      try { body = await response.json(); } catch { /* Decoder handles malformed success. */ }
      return { status: response.status, body };
    },
  };
}

export function liveSubmissionApi(ownerId: string) {
  return createHttpSubmissionApi(createClient(ownerId), createPhotoTransfer({
    allowedOrigins: [origin], allowDevelopmentHttp: __DEV__,
  }));
}

// Reuse one controller per account across screen remounts; never auto-retry.
const queues = new Map<string, SubmissionQueue>();
export function liveSubmissionQueue(ownerId: string): SubmissionQueue {
  const existing = queues.get(ownerId);
  if (existing) return existing;
  const queue = createSubmissionQueue(ownerId, submissionQueueStorage, liveSubmissionApi(ownerId));
  queues.set(ownerId, queue);
  return queue;
}
