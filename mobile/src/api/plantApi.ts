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

  getPlantById(
    id: string,
  ): Promise<Plant | null>;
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
  photo_credit?: CreditRecord | null;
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
  const credit = toCredit(record.photo_credit);
  const primaryUrl = safePhotoUrl(record.photo_url);
  if (Array.isArray(record.photos)) {
    const photos = record.photos.flatMap((photo): PlantPhoto[] => {
      if (!photo) return [];
      const photoUrl = safePhotoUrl(photo.photo_url);
      const thumbnailUrl = safePhotoUrl(photo.thumbnail_url);
      if ((!photoUrl && !thumbnailUrl) || isSeedPhoto(photoUrl ?? thumbnailUrl)) return [];
      return [{ id: photo.id == null ? `legacy-${record.id}` : String(photo.id), photoUrl, thumbnailUrl,
        credit: photoUrl && photoUrl === primaryUrl ? credit : null,
        createdAt: typeof photo.created_at === 'string' ? photo.created_at : null }];
    });
    if (photos.length > 0) return photos;
  }
  const photoUrl = safePhotoUrl(record.photo_url);
  const thumbnailUrl = safePhotoUrl(record.thumbnail_url);
  return (photoUrl || thumbnailUrl) && !isSeedPhoto(photoUrl ?? thumbnailUrl) ? [{ id: `legacy-${record.id}`, photoUrl, thumbnailUrl, credit, createdAt: record.created_at ?? null }] : [];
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
    photoCredit: toCredit(record.photo_credit),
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
  const visibleSubmissions = submissions.filter(submission =>
    !isSeedPhoto(submission.photoUrl ?? submission.thumbnailUrl) || Boolean(submission.photos?.length));
  const visibleLocations = toLocations(details)?.filter(location =>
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
    : [];

  return {
    id: String(record.id),

    name: record.common_name,

    scientificName:
      record.scientific_name ??
      'Scientific name unavailable',

    description:
      record.description ||
      'No plant description available.',

    // Existing compatibility fields.
    // These are not verified classification
    // or geographic information.
    category: ({ tree: 'Trees', shrub: 'Shrubs', herb: 'Herbs', climber: 'Climbers' } as Record<string, Plant['category']>)[record.growth_habit?.trim().toLowerCase() ?? ''] ?? (record.growth_habit?.trim() ? 'Other' : 'Unknown'),
    family: record.family ?? null,
    growthHabit: record.growth_habit ?? null,
    typicalFloweringMonths: Array.isArray(record.flowering_months)
      ? [...new Set(record.flowering_months.filter(month => /^(0[1-9]|1[0-2])$/.test(month)).map(Number))].sort((a, b) => a - b)
      : [],

    location: 'Location unavailable',

    distanceKm: Number.NaN, // Unknown; not a measured distance.

    photo: heroPhotoUrl
      ? { uri: heroPhotoUrl }
      : require('../../assets/mock/cherry.jpg'),

    hasRealPhoto: heroPhotoUrl !== null,
    heroPhotoCredit: useBackendHero
      ? toCredit(details?.hero_photo_credit ?? record.hero_photo_credit)
      : fallbackPhoto?.credit ?? null,

    bloomMonths,

    bloomWindow:
      prediction?.summary ??
      'No bloom data available',

    bloomStatus:
      prediction?.status ??
      'Unknown',

    // Retained for compatibility with other
    // screens. Not a verified pollen risk.
    pollenLevel: 'High',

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
  // Retrieve individual plant details
  // ----------------------------------------------------------

  async getPlantById(id) {
    const response = await fetch(
      `${plantsUrl}/${encodeURIComponent(id)}`,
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
};
