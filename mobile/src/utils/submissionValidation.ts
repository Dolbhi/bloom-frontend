
import {
  DESCRIPTION_MAX,
  MAX_UPLOAD_BYTES,
  PLANT_NAME_MIN,
  PLANT_NAME_MAX,
} from '../../../shared/constants';

import type {
  PhotoContentType,
  PhotoPresignRequest,
  SubmissionCreateRequest,
} from '@/types/submission';

/**
 * Submission validation based on CONTRACT.md v0.2.0.
 *
 * These functions validate network-ready requests.
 * Incomplete local drafts may remain saved without passing
 * all submission creation requirements.
 */

export type SubmissionValidationField =
  | 'content_type'
  | 'size_bytes'
  | 'plant_id'
  | 'new_plant_name'
  | 'photo_key'
  | 'lat'
  | 'lng'
  | 'bloom_start'
  | 'bloom_end'
  | 'description';

export interface SubmissionValidationIssue {
  field: SubmissionValidationField;
  message: string;
}

export interface SubmissionValidationResult {
  valid: boolean;
  errors: SubmissionValidationIssue[];
}

const ALLOWED_PHOTO_TYPES: readonly PhotoContentType[] = [
  'image/jpeg',
  'image/png',
  'image/heic',
];

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const MAX_BLOOM_WINDOW_DAYS = 366;
const MILLISECONDS_PER_DAY = 86_400_000;

function result(
  errors: SubmissionValidationIssue[],
): SubmissionValidationResult {
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function isSupportedPhotoType(
  value: unknown,
): value is PhotoContentType {
  return ALLOWED_PHOTO_TYPES.some(
    (contentType) => contentType === value,
  );
}

export function isValidUuidV4(
  value: unknown,
): value is string {
  return (
    typeof value === 'string' &&
    UUID_V4_PATTERN.test(value)
  );
}

/**
 * Parse a calendar date without accepting automatic
 * JavaScript date rollover.
 */
export function parseCalendarDate(
  value: unknown,
): number | null {
  if (
    typeof value !== 'string' ||
    !DATE_PATTERN.test(value) ||
    value.startsWith('0000-')
  ) {
    return null;
  }

  const timestamp = Date.parse(
    `${value}T00:00:00.000Z`,
  );

  if (!Number.isFinite(timestamp)) {
    return null;
  }

  const normalised = new Date(timestamp)
    .toISOString()
    .slice(0, 10);

  return normalised === value ? timestamp : null;
}

/**
 * Validate photograph metadata before requesting
 * upload authorisation.
 */
export function validatePhotoPresignRequest(
  request: PhotoPresignRequest,
): SubmissionValidationResult {
  const errors: SubmissionValidationIssue[] = [];

  if (!isSupportedPhotoType(request.content_type)) {
    errors.push({
      field: 'content_type',
      message: 'Choose a JPEG, PNG or HEIC photograph.',
    });
  }

  if (
    !Number.isSafeInteger(request.size_bytes) ||
    request.size_bytes <= 0
  ) {
    errors.push({
      field: 'size_bytes',
      message: 'The photograph has an invalid file size.',
    });
  } else if (request.size_bytes > MAX_UPLOAD_BYTES) {
    errors.push({
      field: 'size_bytes',
      message: 'The photograph must be 10 MiB or smaller.',
    });
  }

  return result(errors);
}

/**
 * Validate a complete submission creation request.
 */
export function validateSubmissionCreateRequest(
  request: SubmissionCreateRequest,
): SubmissionValidationResult {
  const errors: SubmissionValidationIssue[] = [];

  const hasPlantId = request.plant_id !== undefined;
  const hasNewPlantName =
    request.new_plant_name !== undefined;

  // Exactly one plant identification method.
  if (hasPlantId === hasNewPlantName) {
    errors.push({
      field: 'plant_id',
      message:
        'Select an existing plant or enter a new plant name.',
    });
  } else if (hasPlantId) {
    if (!isValidUuidV4(request.plant_id)) {
      errors.push({
        field: 'plant_id',
        message: 'Select a valid existing plant.',
      });
    }
  } else {
    const name =
      typeof request.new_plant_name === 'string'
        ? request.new_plant_name.trim()
        : '';

    const nameLength = Array.from(name).length;

    if (
      nameLength < PLANT_NAME_MIN ||
      nameLength > PLANT_NAME_MAX
    ) {
      errors.push({
        field: 'new_plant_name',
        message:
          `Plant names must contain between ` +
          `${PLANT_NAME_MIN} and ${PLANT_NAME_MAX} characters.`,
      });
    }
  }

  // Uploaded photograph reference.
  if (
    typeof request.photo_key !== 'string' ||
    request.photo_key.trim().length === 0
  ) {
    errors.push({
      field: 'photo_key',
      message: 'A photograph must be uploaded first.',
    });
  }

  // Geographic coordinates.
  if (
    !Number.isFinite(request.lat) ||
    request.lat < -90 ||
    request.lat > 90
  ) {
    errors.push({
      field: 'lat',
      message: 'Select a valid latitude.',
    });
  }

  if (
    !Number.isFinite(request.lng) ||
    request.lng < -180 ||
    request.lng > 180
  ) {
    errors.push({
      field: 'lng',
      message: 'Select a valid longitude.',
    });
  }

  // Flowering date validation.
  const start = parseCalendarDate(request.bloom_start);
  const end = parseCalendarDate(request.bloom_end);

  if (start === null) {
    errors.push({
      field: 'bloom_start',
      message: 'Enter a valid flowering start date.',
    });
  }

  if (end === null) {
    errors.push({
      field: 'bloom_end',
      message: 'Enter a valid flowering end date.',
    });
  }

  if (start !== null && end !== null) {
    if (end < start) {
      errors.push({
        field: 'bloom_end',
        message:
          'The flowering end date cannot be before the start date.',
      });
    } else {
      const durationDays =
        (end - start) / MILLISECONDS_PER_DAY;

      if (durationDays > MAX_BLOOM_WINDOW_DAYS) {
        errors.push({
          field: 'bloom_end',
          message:
            `The flowering period cannot exceed ` +
            `${MAX_BLOOM_WINDOW_DAYS} days.`,
        });
      }
    }
  }

  // Optional description.
  if (request.description !== undefined) {
    if (typeof request.description !== 'string') {
      errors.push({
        field: 'description',
        message: 'Enter a valid description.',
      });
    } else if (
      Array.from(request.description).length > DESCRIPTION_MAX
    ) {
      errors.push({
        field: 'description',
        message:
          `Descriptions cannot exceed ` +
          `${DESCRIPTION_MAX} characters.`,
      });
    }
  }

  return result(errors);
}
