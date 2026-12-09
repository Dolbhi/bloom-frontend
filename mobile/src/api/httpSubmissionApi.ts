
import type {
  SubmissionApi,
  SubmissionPhotoTransfer,
  SubmissionRequestOptions,
} from './submissionApi';

import type {
  PhotoPresignRequest,
  PhotoPresignResponse,
  SubmissionCreateRequest,
  SubmissionCreateResponse,
  SubmissionPlantSearchResult,
} from '@/types/submission';

import {
  isValidUuidV4,
  validatePhotoPresignRequest,
  validateSubmissionCreateRequest,
} from '../utils/submissionValidation';

/**
 * API transport boundary for CONTRACT.md v0.2.0.
 *
 * The injected client applies the API base URL,
 * authentication and JSON parsing.
 *
 * It must not automatically retry ambiguous
 * submission creation requests.
 */

export interface SubmissionHttpRequest {
  method: 'GET' | 'POST';
  path: string;
  auth: 'optional' | 'required';
  body?: PhotoPresignRequest | SubmissionCreateRequest;
  signal?: AbortSignal;
}

export interface SubmissionHttpResponse {
  status: number;
  body: unknown;
}

export interface SubmissionHttpClient {
  request(
    request: SubmissionHttpRequest,
  ): Promise<SubmissionHttpResponse>;
}

export type SubmissionOperation =
  | 'search'
  | 'presign'
  | 'upload'
  | 'create';

export type SubmissionApiErrorKind =
  | 'validation'
  | 'http'
  | 'protocol'
  | 'transport'
  | 'cancelled';

/**
 * Structured error information for future
 * submission status and retry handling.
 *
 * Raw server responses and signed storage URLs
 * are deliberately excluded from error messages.
 */
export class SubmissionApiError extends Error {
  constructor(
    public readonly operation: SubmissionOperation,
    public readonly kind: SubmissionApiErrorKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'SubmissionApiError';
  }
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isNonEmptyString(
  value: unknown,
): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0
  );
}

/**
 * Extract a user-facing message from a server error body.
 *
 * Prefers the contract's `detail` field, then the first string or
 * string-array field (for example a DRF field validation error).
 */
function getResponseErrorMessage(
  body: unknown,
): string | null {
  if (!isRecord(body)) {
    return null;
  }

  if (isNonEmptyString(body.detail)) {
    return body.detail;
  }

  for (const value of Object.values(body)) {
    if (isNonEmptyString(value)) {
      return value;
    }

    if (
      Array.isArray(value) &&
      isNonEmptyString(value[0])
    ) {
      return value[0];
    }
  }

  return null;
}

function checkCancelled(
  operation: SubmissionOperation,
  options?: SubmissionRequestOptions,
): void {
  if (options?.signal?.aborted) {
    throw new SubmissionApiError(
      operation,
      'cancelled',
      'The operation was cancelled before execution.',
    );
  }
}

function isPlantSearchResult(
  value: unknown,
): value is SubmissionPlantSearchResult {
  return (
    isRecord(value) &&
    isValidUuidV4(value.id) &&
    isNonEmptyString(value.common_name) &&
    (
      typeof value.scientific_name === 'string' ||
      value.scientific_name === null
    ) &&
    isNonEmptyString(value.status)
  );
}

function isPresignResponse(
  value: unknown,
  expectedContentType: string,
): value is PhotoPresignResponse {
  if (!isRecord(value)) {
    return false;
  }

  const headers = value.headers;

  return (
    isNonEmptyString(value.upload_url) &&
    /^https?:\/\//i.test(value.upload_url) &&
    isNonEmptyString(value.photo_key) &&
    typeof value.expires_in === 'number' &&
    Number.isSafeInteger(value.expires_in) &&
    value.expires_in > 0 &&
    value.method === 'PUT' &&
    isRecord(headers) &&
    headers['Content-Type'] === expectedContentType &&
    Object.values(headers).every(
      (header) => typeof header === 'string',
    )
  );
}

function isSubmissionResponse(
  value: unknown,
): value is SubmissionCreateResponse {
  if (!isRecord(value) || !isRecord(value.plant)) {
    return false;
  }

  return (
    isValidUuidV4(value.id) &&
    value.status === 'approved' &&
    typeof value.revision === 'number' &&
    Number.isSafeInteger(value.revision) &&
    value.revision >= 1 &&
    isValidUuidV4(value.plant.id) &&
    isNonEmptyString(value.plant.common_name) &&
    isNonEmptyString(value.plant.status) &&
    (value.specimen_id === undefined ||
      isValidUuidV4(value.specimen_id)) &&
    (value.observed_at === undefined ||
      (isNonEmptyString(value.observed_at) &&
        Number.isFinite(Date.parse(value.observed_at)))) &&
    isNonEmptyString(value.created_at) &&
    Number.isFinite(Date.parse(value.created_at))
  );
}

/**
 * Create a submission API using injected transports.
 *
 * No authentication tokens are stored here.
 * No mock fallback or automatic retry is performed.
 */
export function createHttpSubmissionApi(
  client: SubmissionHttpClient,
  photoTransfer: SubmissionPhotoTransfer,
): SubmissionApi {
  async function request(
    operation: SubmissionOperation,
    configuration: SubmissionHttpRequest,
    expectedStatus: number,
  ): Promise<unknown> {
    let response: SubmissionHttpResponse;

    try {
      response = await client.request(configuration);
    } catch {
      throw new SubmissionApiError(
        operation,
        'transport',
        'Communication with the Bloom API failed.',
      );
    }

    if (response.status !== expectedStatus) {
      throw new SubmissionApiError(
        operation,
        'http',
        getResponseErrorMessage(response.body) ??
          `Unexpected API response (${response.status}).`,
        response.status,
      );
    }

    return response.body;
  }

  return {
    mode: 'live',

    async searchPlants(query, options) {
      checkCancelled('search', options);

      const normalised = query.trim();

      if (Array.from(normalised).length < 2) {
        throw new SubmissionApiError(
          'search',
          'validation',
          'Enter at least two characters to search.',
        );
      }

      const response = await request(
        'search',
        {
          method: 'GET',
          path:
            '/plants/search/?q=' +
            encodeURIComponent(normalised),
          auth: 'optional',
          signal: options?.signal,
        },
        200,
      );

      if (
        !Array.isArray(response) ||
        response.length > 10 ||
        !response.every(isPlantSearchResult)
      ) {
        throw new SubmissionApiError(
          'search',
          'protocol',
          'Invalid plant search response.',
        );
      }

      return response;
    },

    async presignPhoto(payload, options) {
      checkCancelled('presign', options);

      const validation =
        validatePhotoPresignRequest(payload);

      if (!validation.valid) {
        throw new SubmissionApiError(
          'presign',
          'validation',
          validation.errors
            .map((issue) => issue.message)
            .join(' '),
        );
      }

      const response = await request(
        'presign',
        {
          method: 'POST',
          path: '/uploads/presign/',
          auth: 'required',
          body: { ...payload },
          signal: options?.signal,
        },
        201,
      );

      if (
        !isPresignResponse(
          response,
          payload.content_type,
        )
      ) {
        throw new SubmissionApiError(
          'presign',
          'protocol',
          'Invalid photograph authorisation response.',
        );
      }

      return response;
    },

    async uploadPhoto(authorisation, photo, options) {
      checkCancelled('upload', options);

      const validation =
        validatePhotoPresignRequest(photo.metadata);

      if (!validation.valid || !photo.uri.trim()) {
        throw new SubmissionApiError(
          'upload',
          'validation',
          'A valid local photograph is required.',
        );
      }

      if (
        !isPresignResponse(
          authorisation,
          photo.metadata.content_type,
        )
      ) {
        throw new SubmissionApiError(
          'upload',
          'protocol',
          'Invalid photograph upload authorisation.',
        );
      }

      try {
        await photoTransfer.upload(
          authorisation,
          photo,
          options,
        );
      } catch {
        throw new SubmissionApiError(
          'upload',
          'transport',
          'Photograph transfer failed.',
        );
      }
    },

    async createSubmission(payload, options) {
      checkCancelled('create', options);

      const validation =
        validateSubmissionCreateRequest(payload);

      if (!validation.valid) {
        throw new SubmissionApiError(
          'create',
          'validation',
          validation.errors
            .map((issue) => issue.message)
            .join(' '),
        );
      }

      const normalised: SubmissionCreateRequest =
        payload.new_plant_name !== undefined
          ? {
              ...payload,
              new_plant_name:
                payload.new_plant_name.trim(),
            }
          : { ...payload };

      const response = await request(
        'create',
        {
          method: 'POST',
          path: '/submissions/',
          auth: 'required',
          body: normalised,
          signal: options?.signal,
        },
        201,
      );

      if (!isSubmissionResponse(response)) {
        throw new SubmissionApiError(
          'create',
          'protocol',
          'Invalid submission creation response.',
        );
      }

      return response;
    },
  };
}
