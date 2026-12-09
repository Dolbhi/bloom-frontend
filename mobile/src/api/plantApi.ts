import {
  authRequest,
  authRequestResponse,
} from './authApi';
import { apiBaseUrl } from './apiClient';
import { monthNames } from '../utils/calendar';
import type {
  Plant,
  PlantPhoto,
  PhotoCredit,
  PlantSightingLocation,
  PlantSubmission,
  BloomPrediction,
} from '../types/plant';


// ============================================================
// Public plant API interface
// ============================================================

export interface PlantApi {
  listPlants(): Promise<Plant[]>;

  searchPlants(
    query: string,
    signal?: AbortSignal,
  ): Promise<Plant[]>;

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

interface CreditRecord {
  attribution: string;
  license: string;
  source: string;
  source_url: string | null;
}

interface PlantRecord {
  family?: string | null;
  growth_habit?: string | null;
  flowering_months?: string[] | null;
  hero_photo_credit?: CreditRecord | null;
  id: BackendId;
  common_name: string;
  scientific_name: string | null;
  description: string;
  hero_photo_url?: string | null;
  is_tracked?: boolean;
}

interface PlantSearchRecord {
  id: BackendId;
  common_name: string;
  scientific_name?: string | null;
  status?: string | null;
  is_tracked?: boolean;
}

interface PredictionRecord {
  confidence?: number | null;
  confidence_label?: string | null;
  method?: string | null;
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

  specimen_id?: BackendId;
  observed_at?: string | null;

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

const plantsPath = '/plants';
const trackedPlantsPath = '/plants/tracked/';
const plantsUrl = `${apiBaseUrl}${plantsPath}`;

// Bound cursor pagination so a malfunctioning backend
// cannot keep the client looping indefinitely.
const MAX_TRACKED_PLANT_PAGES = 100;

const previewPhotoRequests =
  new Map<string, Promise<string | null>>();


// ============================================================
// HTTP helpers
// ============================================================

async function getJson<T>(
  url: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = signal
    ? await fetch(url, { signal })
    : await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Plant API request failed (${response.status})`,
    );
  }

  return (await response.json()) as T;
}


// ============================================================
// Pagination handling
// ============================================================

/**
 * Extract only the cursor from a server-supplied pagination link.
 *
 * The link is never requested directly so a caller's bearer token is
 * never forwarded to a host named by the response. The cursor is rebuilt
 * against the configured API base URL instead.
 */
function cursorFromTrackedPlantsNextPage(
  next: string,
): string {
  let cursor: string | null;

  try {
    cursor = new URL(next, `${apiBaseUrl}/`)
      .searchParams.get('cursor');
  } catch {
    throw new Error(
      'The tracked plants response contained ' +
      'an invalid pagination link.',
    );
  }

  if (!cursor) {
    throw new Error(
      'The tracked plants response omitted ' +
      'its pagination cursor.',
    );
  }

  return cursor;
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

function formatMonthRange(
  start: number,
  end: number,
): string {
  const startName = monthNames[start - 1];

  return start === end
    ? startName
    : `${startName}–${monthNames[end - 1]}`;
}

/**
 * Derive a human-readable flowering label from calendar months.
 *
 * Used when the API supplies species flowering months but no
 * sighting-based prediction summary.
 */
function formatBloomMonths(
  months: number[],
): string | null {
  const uniqueMonths = [...new Set(months)]
    .sort((left, right) => left - right);

  if (uniqueMonths.length === 0) {
    return null;
  }

  const ranges: string[] = [];
  let rangeStart = uniqueMonths[0];
  let rangeEnd = uniqueMonths[0];

  for (
    let index = 1;
    index < uniqueMonths.length;
    index += 1
  ) {
    const month = uniqueMonths[index];

    if (month === rangeEnd + 1) {
      rangeEnd = month;
      continue;
    }

    ranges.push(formatMonthRange(rangeStart, rangeEnd));
    rangeStart = month;
    rangeEnd = month;
  }

  ranges.push(formatMonthRange(rangeStart, rangeEnd));

  return `Flowers ${ranges.join(', ')}`;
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

    confidence: typeof record.confidence === 'number' && Number.isFinite(record.confidence) && record.confidence >= 0 && record.confidence <= 1 ? record.confidence : null,
    confidenceLabel: typeof record.confidence_label === 'string' ? record.confidence_label : null,
    method: typeof record.method === 'string' ? record.method : null,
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

function toCredit(record: CreditRecord | null | undefined): PhotoCredit | null {
  if (!record || typeof record.source !== 'string' || !record.source.trim()) return null;
  return {
    attribution: typeof record.attribution === 'string' ? record.attribution.trim() : '',
    license: typeof record.license === 'string' ? record.license.trim() : '',
    source: record.source,
    sourceUrl: safePhotoUrl(record.source_url),
  };
}

function isSeedPhoto(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    return /\/api\/v1\/photos\/submissions\/[^/]+\/seed\//.test(new URL(value).pathname);
  } catch { return false; }
}

function toPhotos(record: SubmissionRecord): PlantPhoto[] {
  if (Array.isArray(record.photos)) {
    const photos = record.photos.flatMap((photo): PlantPhoto[] => {
      if (!photo) return [];
      const photoUrl = safePhotoUrl(photo.photo_url);
      const thumbnailUrl = safePhotoUrl(photo.thumbnail_url);
      if ((!photoUrl && !thumbnailUrl) || isSeedPhoto(photoUrl ?? thumbnailUrl)) return [];
      return [{ id: photo.id == null ? `legacy-${record.id}` : String(photo.id), photoUrl, thumbnailUrl,
        credit: null,
        createdAt: typeof photo.created_at === 'string' ? photo.created_at : null }];
    });
    if (photos.length > 0) return photos;
  }
  const photoUrl = safePhotoUrl(record.photo_url);
  const thumbnailUrl = safePhotoUrl(record.thumbnail_url);
  return (photoUrl || thumbnailUrl) && !isSeedPhoto(photoUrl ?? thumbnailUrl) ? [{ id: `legacy-${record.id}`, photoUrl, thumbnailUrl, credit: null, createdAt: record.created_at ?? null }] : [];
}

function toLocations(
  details: PlantDetailRecord | undefined,
  specimensBySubmission: Map<string, string>,
): PlantSightingLocation[] | undefined {
  if (!Array.isArray(details?.locations)) return undefined;
  return details.locations.flatMap((location): PlantSightingLocation[] => {
    if (!location || (typeof location.submission_id !== 'string' && typeof location.submission_id !== 'number') ||
      !Number.isFinite(location.lat) || !Number.isFinite(location.lng) ||
      Math.abs(location.lat) > 90 || Math.abs(location.lng) > 180) return [];
    const submissionId = String(location.submission_id);
    return [{
      submissionId,
      specimenId: specimensBySubmission.get(submissionId),
      latitude: location.lat,
      longitude: location.lng,
    }];
  });
}

function toSubmission(
  record: SubmissionRecord,
): PlantSubmission {
  return {
    id: String(record.id),
    specimenId:
      record.specimen_id != null
        ? String(record.specimen_id)
        : null,
    photos: toPhotos(record),
    contributorId: record.contributor?.id != null ? String(record.contributor.id) : undefined,

    contributorName:
      record.contributor?.display_name?.trim() ||
      'Contributor name unavailable',

    submittedAt:
      record.created_at ?? null,

    observedAt:
      record.observed_at ?? null,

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
  const specimensBySubmission = new Map<string, string>();
  for (const submission of submissions) {
    if (submission.specimenId) {
      specimensBySubmission.set(
        submission.id,
        submission.specimenId,
      );
    }
  }
  const visibleSubmissions = submissions.filter(submission =>
    !isSeedPhoto(submission.photoUrl ?? submission.thumbnailUrl) || Boolean(submission.photos?.length));
  const visibleLocations = toLocations(details, specimensBySubmission)?.filter(location =>
    !submissions.some(submission => submission.id === location.submissionId &&
      !visibleSubmissions.includes(submission)));

  const backendHero = safePhotoUrl(details?.hero_photo_url ?? record.hero_photo_url);
  const fallbackPhoto = visibleSubmissions.flatMap(submission => submission.photos ?? [])
    .find(photo => photo.photoUrl || photo.thumbnailUrl);
  const useBackendHero = Boolean(backendHero && !isSeedPhoto(backendHero));
  const heroPhotoUrl = useBackendHero ? backendHero : fallbackPhoto?.photoUrl ?? fallbackPhoto?.thumbnailUrl ?? null;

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
        : /tree/i.test(record.growth_habit ?? '')
          ? 'Trees'
          : /herb/i.test(record.growth_habit ?? '')
            ? 'Herbs'
            : /climb|vine/i.test(record.growth_habit ?? '')
              ? 'Climbers'
              : /flower/i.test(record.growth_habit ?? '')
                ? 'Flowers'
                : record.growth_habit?.trim()
                  ? 'Other'
                  : 'Unknown',

    family: record.family ?? null,
    growthHabit: record.growth_habit ?? null,
    typicalFloweringMonths: Array.isArray(record.flowering_months)
      ? [...new Set(record.flowering_months
        .filter((month): month is string => typeof month === 'string' && /^(0[1-9]|1[0-2])$/.test(month))
        .map(Number))]
        .sort((a, b) => a - b)
      : [],

    photo: heroPhotoUrl ? { uri: heroPhotoUrl } : null,

    hasRealPhoto: heroPhotoUrl !== null,
    heroPhotoCredit: useBackendHero
      ? toCredit(details?.hero_photo_credit ?? record.hero_photo_credit)
      : fallbackPhoto?.credit ?? null,

    bloomMonths,

    bloomWindow:
      prediction?.summary ??
      formatBloomMonths(bloomMonths) ??
      'No bloom data available',

    bloomStatus:
      prediction?.status ??
      'Unknown',

    // Pollen levels are intentionally omitted:
    // CONTRACT.md 6.4 has no pollen provider endpoint.

    contributorNote:
      'No contributor notes available',

    locations: visibleLocations,
    hasMoreSubmissions: Boolean(details?.submissions && !Array.isArray(details.submissions) && details.submissions.next),
    submissions: details?.submissions
      ? visibleSubmissions
      : undefined,

    submissionCount:
      getSubmissionCount(details),
    hiddenSeedSightings: submissions.length - visibleSubmissions.length,

    prediction,
  };
}


// ============================================================
// Plant name search mapping
// ============================================================

function isPlantSearchRecord(
  value: unknown,
): value is PlantSearchRecord {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const record = value as Partial<PlantSearchRecord>;

  return (
    (typeof record.id === 'string' ||
      typeof record.id === 'number') &&
    typeof record.common_name === 'string'
  );
}

/**
 * Map a search result onto the shared UI model.
 *
 * The search endpoint only returns identity and naming information, so
 * optional detail fields use neutral defaults. `PlantTile` and the preview
 * photo loader fetch any remaining details lazily.
 */
function toSearchPlant(
  record: PlantSearchRecord,
): Plant {
  return {
    id: String(record.id),

    name: record.common_name,

    scientificName:
      record.scientific_name ??
      'Scientific name unavailable',

    isTracked: record.is_tracked === true,

    description:
      'No plant description available.',

    category: 'Trees',

    photo: null,

    hasRealPhoto: false,

    bloomMonths: [],

    bloomWindow:
      'No bloom data available',

    bloomStatus: '',

    contributorNote:
      'No contributor notes available',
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
    const records = new Map<string, PlantRecord>();
    const seen = new Set<string>();
    const catalogue = new URL(plantsUrl);
    let next: string | null = plantsUrl;
    while (next) {
      const url: URL = new URL(next, plantsUrl);
      if (url.origin !== catalogue.origin || url.pathname.replace(/\/+$/, '') !== catalogue.pathname.replace(/\/+$/, '') || url.username || url.password || seen.has(url.href) || seen.size >= 100) {
        throw new Error('Invalid or excessive catalogue pagination.');
      }
      seen.add(url.href);
      const response: PlantRecord[] | PaginatedResponse<PlantRecord> = await getJson(url.href);
      const page = Array.isArray(response) ? response : response.results;
      if (!Array.isArray(page)) throw new Error('Unexpected plant list response.');
      for (const record of page) records.set(String(record.id), record);
      next = Array.isArray(response) ? null : response.next;
    }
    // The catalogue does not yet expose photos or predictions. Enrich it
    // using the public detail endpoint, with at most four requests in flight.
    const cataloguePlants = [...records.values()];
    const enriched: Plant[] = [];
    for (let index = 0; index < cataloguePlants.length; index += 4) {
      const batch = cataloguePlants.slice(index, index + 4);
      const results = await Promise.all(batch.map(async (record): Promise<Plant> => {
        try {
          const detail = await getJson<PlantDetailRecord>(
            `${plantsUrl}/${encodeURIComponent(String(record.id))}`,
          );
          if (String(detail.id) !== String(record.id)) {
            throw new Error('Unexpected plant detail ID.');
          }
          return toPlant(record, detail);
        } catch {
          // Keep the catalogue usable if an individual detail request fails.
          return toPlant(record);
        }
      }));
      enriched.push(...results);
    }
    return enriched;
  },


  // ----------------------------------------------------------
  // Search plants by common or scientific name
  // ----------------------------------------------------------

  async searchPlants(query, signal) {
    const normalised = query.trim();

    if (Array.from(normalised).length < 2) {
      return [];
    }

    const response = await getJson<
      PlantSearchRecord[] |
      PaginatedResponse<PlantSearchRecord>
    >(
      `${plantsUrl}/search/?q=${encodeURIComponent(normalised)}`,
      signal,
    );

    const records = Array.isArray(response)
      ? response
      : response.results;

    if (!Array.isArray(records)) {
      throw new Error(
        'Unexpected plant search response.',
      );
    }

    return records
      .filter(isPlantSearchRecord)
      .slice(0, 10)
      .map(toSearchPlant);
  },


  // ----------------------------------------------------------
  // Retrieve individual plant details
  // ----------------------------------------------------------

  async getPlantById(id) {
    const path =
      `${plantsPath}/${encodeURIComponent(id)}`;

    const fetchAnonymous = () =>
      fetch(
        `${apiBaseUrl}${path}`,
        { headers: { Accept: 'application/json' } },
      );

    let response: Response;

    try {
      response = await authRequestResponse(path);

      if (response.status === 401) {
        response = await fetchAnonymous();
      }
    } catch {
      // Plant details are public. If the stored bearer token cannot be
      // refreshed, retry anonymously instead of making the screen fail.
      response = await fetchAnonymous();
    }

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
    const seenCursors = new Set<string>();
    let cursor: string | undefined;
    let page = 0;

    while (true) {
      if (page >= MAX_TRACKED_PLANT_PAGES) {
        throw new Error(
          'Tracked plants pagination exceeded the page limit.',
        );
      }
      page += 1;

      const query = new URLSearchParams({
        limit: '50',
      });
      if (cursor) query.set('cursor', cursor);

      const response: PlantRecord[] |
        PaginatedResponse<PlantRecord> =
        await authRequest<PlantRecord[] |
          PaginatedResponse<PlantRecord>>(
            `${trackedPlantsPath}?${query.toString()}`,
          );

      if (Array.isArray(response)) {
        records.push(...response);
        break;
      }

      if (!Array.isArray(response?.results)) {
        throw new Error(
          'Unexpected tracked plants response.',
        );
      }

      records.push(...response.results);

      if (!response.next) {
        break;
      }

      const nextCursor =
        cursorFromTrackedPlantsNextPage(response.next);

      if (seenCursors.has(nextCursor)) {
        throw new Error(
          'The tracked plants response repeated ' +
          'a pagination cursor.',
        );
      }

      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }

    return records.map(
      (record) => toPlant({ ...record, is_tracked: true }),
    );
  },

  async trackPlant(id) {
    await authRequest(
      `${plantsPath}/${encodeURIComponent(id)}/track/`,
      { method: 'POST' },
    );
  },

  async untrackPlant(id) {
    await authRequest(
      `${plantsPath}/${encodeURIComponent(id)}/track/`,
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
