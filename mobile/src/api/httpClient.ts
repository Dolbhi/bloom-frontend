export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  accessToken?: string;
};

export type AuthenticatedRequest = <T>(
  path: string,
  options?: Omit<ApiRequestOptions, 'accessToken'>,
) => Promise<T>;

const configuredApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

export function getApiBaseUrl() {
  const baseUrl = configuredApiBaseUrl?.trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('Set EXPO_PUBLIC_API_BASE_URL to the backend /api/v1 URL.');
  }
  return baseUrl;
}

function describeError(payload: unknown, status: number): string {
  if (typeof payload === 'string') {
    const message = payload.trim();
    return message.length > 300 ? `Request failed (${status}).` : message || `Request failed (${status}).`;
  }

  if (Array.isArray(payload)) {
    return payload.map((item) => describeError(item, status)).filter(Boolean).join(' ');
  }

  if (payload && typeof payload === 'object') {
    const fields = Object.entries(payload);
    const detail = fields.find(([key]) => key === 'detail');
    const messages = (detail ? [detail] : fields).flatMap(([key, value]) => {
      const message = describeError(value, status);
      return message ? [key === 'non_field_errors' || key === 'detail' ? message : `${key}: ${message}`] : [];
    });
    if (messages.length) return messages.join(' ');
  }

  return `Request failed (${status}).`;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: unknown,
  ) {
    super(describeError(payload, status));
    this.name = 'ApiError';
  }
}

export async function requestJson<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`;

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  let payload: unknown;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = text;
    }
  }

  if (!response.ok) throw new ApiError(response.status, payload);
  if (response.status === 204 || !text) return undefined as T;
  return payload as T;
}
