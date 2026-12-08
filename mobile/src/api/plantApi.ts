import {
  authRequest,
  authRequestResponse,
} from './authApi';
import type {
  Plant,
  PlantPhoto,
  PlantSightingLocation,
  PlantSubmission,
  BloomPrediction,
} from '../types/plant';


// ============================================================
// Public plant API interface
// ============================================================

export interface PlantApi {
  listPlants(): Promise<Plant[]>;

  listTrackedPlants(): Promise<Plant[]>;

  getPlantById(
    id: string,
  ): Promise<Plant | null>;

  trackPlant(id: string): Promise<void>;

  untrackPlant(id: string): Promise<void>;
}


// ============================================================
// Backend response types
// ============================================================

type BackendId = number | string;

interface PaginatedResponse<T> {
  count?: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

interface PlantRecord {
  id: BackendId;
  common_name: string;
  scientific_name: string | null;
  description: string;
  hero_photo_url?: string | null;
  family?: string | null;
  growth_habit?: string | null;
  flowering_months?: string[];
  is_tracked?: boolean;
}

interface PredictionRecord {
  summary: string;
  bloom_status: string;
  start?: string | null;
  end?: string | null;
  based_on?: number | null;
}

interface PhotoRecord {
  id: BackendId;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  created_at?: string | null;
}

interface SubmissionRecord {
  photos?: PhotoRecord[];
  id: BackendId;

  photo_url?: string | null;
  thumbnail_url?: string | null;

  bloom_start?: string | null;
  bloom_end?: string | null;

  contributor?: {
    id: BackendId;
    display_name: string | null;
  } | null;

  created_at?: string | null;
}

interface PlantDetailRecord extends PlantRecord {
  locations?: { submission_id: BackendId; lat: number; lng: number }[];
  prediction?: PredictionRecord | null;

  submissions?:
    | SubmissionRecord[]
    | PaginatedResponse<SubmissionRecord>;
}


// ============================================================
// API configuration
// ============================================================

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim();

if (!API_URL) {
  throw new Error(
    'EXPO_PUBLIC_API_URL must be configured ' +
    'in mobile/.env.local with a non-blank API URL.',
  );
}

const plantsUrl =
  `${API_URL.replace(/\/+$/, '')}/plants`;

const previewPhotoRequests =
  new Map<string, Promise<string | null>>();


// ============================================================
// HTTP helpers
// ============================================================

async function getJson<T>(
  url: string,
): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Plant API request failed (${response.status})`,
    );
  }

  return (await response.json()) as T;
}


// ============================================================
// Photograph URL handling
// ============================================================

function safePhotoUrl(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string' || !value) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== 'https:' &&
      url.protocol !== 'http:'
    ) {
      return null;
    }

    if (url.username || url.password) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}


// ============================================================
// Bloom prediction helpers
// ============================================================

function formatBloomStatus(
  value: string | null | undefined,
): string {
  if (!value) {
    return 'Unknown';
  }

  switch (value.toLowerCase()) {
    case 'blooming':
    case 'blooming_now':
    case 'in_bloom':
      return 'Blooming now';

    case 'not_blooming':
    case 'out_of_bloom':
      return 'Not blooming';

    case 'blooming_soon':
    case 'upcoming':
      return 'Blooming soon';

    case 'unknown':
      return 'Unknown';

    default:
      return value.replace(/_/g, ' ');
  }
}

/**
 * Accept prediction dates expressed as MM-DD.
 * Return null when the supplied date is invalid.
 */
function getPredictionMonth(
  value: string | null,
): number | null {
  if (
    !value ||
    !/^\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  // A leap year allows recurring February 29
  // predictions to be represented.
  const date = new Date(
    `2000-${value}T00:00:00.000Z`,
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(5, 10) !== value
  ) {
    return null;
  }

  return date.getUTCMonth() + 1;
}

/**
 * Convert a predicted flowering window
 * into inclusive calendar months.
 *
 * Supports windows that cross December
 * into January.
 */
function getBloomMonths(
  start: string | null,
  end: string | null,
): number[] {
  const startMonth = getPredictionMonth(start);
  const endMonth = getPredictionMonth(end);

  if (
    startMonth === null ||
    endMonth === null
  ) {
    return [];
  }

  const months: number[] = [];

  let current = startMonth;

  for (let index = 0; index < 12; index += 1) {
    months.push(current);

    if (current === endMonth) {
      break;
    }

    current = current === 12
      ? 1
      : current + 1;
  }

  return months;
}

function toPrediction(
  record: PredictionRecord | null | undefined,
): BloomPrediction | null {
  if (!record) {
    return null;
  }

  return {
    summary:
      record.summary ||
      'Prediction summary unavailable',

    start: record.start ?? null,

    end: record.end ?? null,

    basedOn:
      typeof record.based_on === 'number' &&
      Number.isSafeInteger(record.based_on) &&
      record.based_on >= 0
        ? record.based_on
        : null,

    status: formatBloomStatus(
      record.bloom_status,
    ),
  };
}


// ============================================================
// Community submission mapping
// ============================================================

function toPhotos(record: SubmissionRecord): PlantPhoto[] {
  if (Array.isArray(record.photos)) {
    const photos = record.photos.flatMap((photo): PlantPhoto[] => {
      if (!photo || (typeof photo.id !== 'string' && typeof photo.id !== 'number')) return [];
      const photoUrl = safePhotoUrl(photo.photo_url);
      const thumbnailUrl = safePhotoUrl(photo.thumbnail_url);
      if (!photoUrl && !thumbnailUrl) return [];
      return [{ id: String(photo.id), photoUrl, thumbnailUrl,
        createdAt: typeof photo.created_at === 'string' ? photo.created_at : null }];
    });
    if (photos.length > 0) return photos;
  }
  const photoUrl = safePhotoUrl(record.photo_url);
  const thumbnailUrl = safePhotoUrl(record.thumbnail_url);
  return photoUrl || thumbnailUrl ? [{ id: `legacy-${record.id}`, photoUrl, thumbnailUrl, createdAt: null }] : [];
}

function toLocations(details?: PlantDetailRecord): PlantSightingLocation[] | undefined {
  if (!Array.isArray(details?.locations)) return undefined;
  return details.locations.flatMap((location): PlantSightingLocation[] => {
    if (!location || (typeof location.submission_id !== 'string' && typeof location.submission_id !== 'number') ||
      !Number.isFinite(location.lat) || !Number.isFinite(location.lng) ||
      Math.abs(location.lat) > 90 || Math.abs(location.lng) > 180) return [];
    return [{ submissionId: String(location.submission_id), latitude: location.lat, longitude: location.lng }];
  });
}

function toSubmission(
  record: SubmissionRecord,
): PlantSubmission {
  return {
    id: String(record.id),
    photos: toPhotos(record),
    contributorId: record.contributor?.id != null ? String(record.contributor.id) : undefined,

    contributorName:
      record.contributor?.display_name?.trim() ||
      'Contributor name unavailable',

    submittedAt:
      record.created_at ?? null,

    photoUrl:
      safePhotoUrl(record.photo_url),

    thumbnailUrl:
      safePhotoUrl(record.thumbnail_url),

    bloomStart:
      record.bloom_start ?? null,

    bloomEnd:
      record.bloom_end ?? null,
  };
}

function getSubmissionRecords(
  details?: PlantDetailRecord,
): SubmissionRecord[] {
  const submissions = details?.submissions;

  if (!submissions) {
    return [];
  }

  if (Array.isArray(submissions)) {
    return submissions;
  }

  return Array.isArray(submissions.results)
    ? submissions.results
    : [];
}

function getSubmissionCount(
  details?: PlantDetailRecord,
): number | undefined {
  const submissions = details?.submissions;

  if (!submissions) {
    return undefined;
  }

  if (Array.isArray(submissions)) {
    return submissions.length;
  }

  if (
    typeof submissions.count === 'number' &&
    Number.isSafeInteger(submissions.count) &&
    submissions.count >= 0
  ) {
    return submissions.count;
  }

  // A cursor-based response may not expose
  // the total number of matching records.
  if (submissions.next || submissions.previous) {
    return undefined;
  }

  return submissions.results.length;
}


// ============================================================
// Convert backend data to the shared UI model
// ============================================================

function toPlant(
  record: PlantRecord,
  details?: PlantDetailRecord,
): Plant {
  const prediction =
    toPrediction(details?.prediction);

  const submissions =
    getSubmissionRecords(details)
      .map(toSubmission);

  const heroPhotoUrl =
    safePhotoUrl(
      details?.hero_photo_url ??
      record.hero_photo_url,
    ) ??
    submissions.find(
      (submission) => submission.photoUrl,
    )?.photoUrl ??
    null;

  const bloomMonths = prediction
    ? getBloomMonths(
        prediction.start,
        prediction.end,
      )
    : (record.flowering_months ?? [])
        .map((month) => Number(month))
        .filter((month) =>
          Number.isInteger(month) &&
          month >= 1 &&
          month <= 12,
        );

  return {
    id: String(record.id),

    name: record.common_name,

    scientificName:
      record.scientific_name ??
      'Scientific name unavailable',

    isTracked: record.is_tracked === true,

    description:
      record.description ||
      'No plant description available.',

    category:
      /shrub|bush/i.test(record.growth_habit ?? '')
        ? 'Shrubs'
        : /flower|herb|vine/i.test(record.growth_habit ?? '')
          ? 'Flowers'
          : 'Trees',

    photo: heroPhotoUrl ? { uri: heroPhotoUrl } : null,

    hasRealPhoto: heroPhotoUrl !== null,

    bloomMonths,

    bloomWindow:
      prediction?.summary ??
      'No bloom data available',

    bloomStatus:
      prediction?.status ??
      'Unknown',

    // Pollen levels are intentionally omitted:
    // CONTRACT.md 6.4 has no pollen provider endpoint.

    contributorNote:
      'No contributor notes available',

    locations: toLocations(details),
    hasMoreSubmissions: Boolean(details?.submissions && !Array.isArray(details.submissions) && details.submissions.next),
    submissions: details?.submissions
      ? submissions
      : undefined,

    submissionCount:
      getSubmissionCount(details),

    prediction,
  };
}


// ============================================================
// Public plant API
// ============================================================

export const plantApi: PlantApi = {

  // ----------------------------------------------------------
  // Retrieve plants
  // ----------------------------------------------------------

  async listPlants() {
    const response = await getJson<
      PlantRecord[] |
      PaginatedResponse<PlantRecord>
    >(plantsUrl);

    const records = Array.isArray(response)
      ? response
      : response.results;

    if (!Array.isArray(records)) {
      throw new Error(
        'Unexpected plant list response.',
      );
    }

    return records.map(
      (record) => toPlant(record),
    );
  },


  // ----------------------------------------------------------
  // Retrieve individual plant details
  // ----------------------------------------------------------

  async getPlantById(id) {
    const response = await authRequestResponse(
      `/plants/${encodeURIComponent(id)}`,
    );

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(
        `Plant API request failed (${response.status})`,
      );
    }

    const record =
      (await response.json()) as PlantDetailRecord;

    return toPlant(record, record);
  },


  // ----------------------------------------------------------
  // Tracked plants
  // ----------------------------------------------------------

  async listTrackedPlants() {
    const records: PlantRecord[] = [];
    const seen = new Set<string>();
    let next: string | null = '/plants/tracked/';

    while (next && !seen.has(next)) {
      seen.add(next);

      const response: PlantRecord[] |
        PaginatedResponse<PlantRecord> =
        await authRequest(next);

      if (Array.isArray(response)) {
        records.push(...response);
        next = null;
      } else {
        if (!Array.isArray(response?.results)) {
          throw new Error(
            'Unexpected tracked plants response.',
          );
        }
        records.push(...response.results);
        next = response.next;
      }
    }

    return records.map(
      (record) => toPlant({ ...record, is_tracked: true }),
    );
  },

  async trackPlant(id) {
    await authRequest(
      `/plants/${encodeURIComponent(id)}/track/`,
      { method: 'POST' },
    );
  },

  async untrackPlant(id) {
    await authRequest(
      `/plants/${encodeURIComponent(id)}/track/`,
      { method: 'DELETE' },
    );
  },
};

export function getPlantPreviewPhoto(
  id: string,
): Promise<string | null> {
  const cached = previewPhotoRequests.get(id);
  if (cached) return cached;

  const request = (async () => {
    const response = await fetch(
      `${plantsUrl}/${encodeURIComponent(id)}`,
    );
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(
        `Plant API request failed (${response.status})`,
      );
    }

    const details =
      (await response.json()) as PlantDetailRecord;
    const heroPhoto = safePhotoUrl(details.hero_photo_url);
    if (heroPhoto) return heroPhoto;

    const galleryPhoto = getSubmissionRecords(details)
      .flatMap(toPhotos)
      .find((photo) => photo.photoUrl || photo.thumbnailUrl);
    return galleryPhoto?.photoUrl ?? galleryPhoto?.thumbnailUrl ?? null;
  })();

  previewPhotoRequests.set(id, request);
  void request.catch(() => {
    if (previewPhotoRequests.get(id) === request) {
      previewPhotoRequests.delete(id);
    }
  });
  return request;
}
