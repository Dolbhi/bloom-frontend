
/**
 * Shared Bloom API contract constants.
 *
 * Source: CONTRACT.md v0.9.0, Section 10.
 *
 * Keep these values aligned with the agreed API contract.
 * This file is maintained manually until contract generation
 * tooling is established.
 */

export const API_CONTRACT_VERSION = '0.9.0';

export const PASSWORD_MIN_LENGTH = 8;
export const DISPLAY_NAME_MAX = 50;

export const PLANT_NAME_MIN = 2;
export const PLANT_NAME_MAX = 80;
export const BOTANICAL_NAME_MAX = 120;

export const DESCRIPTION_MIN = 0;
export const DESCRIPTION_MAX = 2000;

export const MEDIA_PER_SUBMISSION_MIN = 1;
export const MEDIA_PER_SUBMISSION_MAX = 1;

export const BLOOM_WINDOWS_MIN = 1;
export const BLOOM_WINDOWS_MAX = 1;

export const MAX_UPLOAD_BYTES = 10_485_760;

// A submission within this radius of a specimen's anchor joins that
// specimen instead of creating a new one (CONTRACT.md 4.3, 7.5).
export const SPECIMEN_RADIUS_M = 20;

// `observed_at` may not be more than this many minutes in the future.
export const OBSERVED_AT_FUTURE_LEEWAY_MINUTES = 10;

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL = '30d';

export const PUBLIC_LOCATION_PRECISION = 'exact coordinates';

export const MAP_MAX_POINTS = 500;

export const SPECIMEN_EXTERNAL_LIMIT = 20;

export const PAGE_SIZE_DEFAULT = 20;
export const PAGE_SIZE_MAX = 50;

export const NOTIFICATION_TTL_DAYS = 7;
export const NOTIFICATION_TITLE_MAX = 120;

export const ALERT_RADIUS_KM_DEFAULT = 50;
export const ALERT_RADIUS_KM_MAX = 500;
export const BLOOM_ALERT_COOLDOWN_DAYS = 7;
