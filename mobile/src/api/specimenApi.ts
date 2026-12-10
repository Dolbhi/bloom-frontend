import { isSeedPhoto } from '../utils/photoPresentation';
import {
  authRequestResponse,
} from './authApi';
import { apiBaseUrl } from './apiClient';
import { getMapPins } from './mapApi';
import { isValidUuidV4 } from '../utils/submissionValidation';
import type {
  MapBounds,
} from '../types/map';
import type {
  PhotoCredit,
  PlantPhoto,
  PlantSubmission,
  Specimen,
  SpecimenExternalSighting,
} from '../types/plant';

// ============================================================
// Specimen API — CONTRACT.md 7.5
// ============================================================

export interface SpecimenApi {
  getSpecimenById(id: string): Promise<Specimen | null>;
}

type BackendId = number | string;

interface CreditRecord {
  attribution: string;
  license: string;
  source: string;
  source_url: string | null;
}

interface PhotoRecord {
  id: BackendId;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  created_at?: string | null;
}

interface SubmissionRecord {
  id: BackendId;
  specimen_id?: BackendId;
  observed_at?: string | null;
  photos?: PhotoRecord[];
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

interface ExternalSightingRecord {
  id: BackendId;
  lat: number;
  lng: number;
  observed_at?: string | null;
  bloom_start?: string | null;
  bloom_end?: string | null;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  photo_credit?: CreditRecord | null;
}

interface PaginatedResponse<T> {
  next?: string | null;
  previous?: string | null;
  results: T[];
}

interface SpecimenRecord {
  id: BackendId;
  lat: number;
  lng: number;
  plant: {
    id: BackendId;
    common_name: string;
    scientific_name?: string | null;
    growth_habit?: string | null;
    status?: string | null;
  };
  data_source?: string | null;
  bloom_start?: string | null;
  bloom_end?: string | null;
  bloom_status?: string | null;
  last_observed_at?: string | null;
  submission_count?: number | null;
  external_count?: number | null;
  photo_url?: string | null;
  thumbnail_url?: string | null;
  photo_credit?: CreditRecord | null;
  submissions?:
    | SubmissionRecord[]
    | PaginatedResponse<SubmissionRecord>;
  external_sightings?: ExternalSightingRecord[];
}

// ============================================================
// Helpers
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

function displayPhotoUrl(value: string | null | undefined): string | null {
  const url = safePhotoUrl(value);
  return isSeedPhoto(url) ? null : url;
}

function toCredit(
  record: CreditRecord | null | undefined,
): PhotoCredit | null {
  if (
    !record ||
    typeof record.source !== 'string' ||
    !record.source.trim()
  ) {
    return null;
  }

  return {
    attribution:
      typeof record.attribution === 'string'
        ? record.attribution.trim()
        : '',
    license:
      typeof record.license === 'string'
        ? record.license.trim()
        : '',
    source: record.source,
    sourceUrl: safePhotoUrl(record.source_url),
  };
}

function toPhotos(record: SubmissionRecord): PlantPhoto[] {
  if (Array.isArray(record.photos)) {
    const photos = record.photos.flatMap(
      (photo): PlantPhoto[] => {
        if (!photo) return [];

        const photoUrl = displayPhotoUrl(photo.photo_url);
        const thumbnailUrl = displayPhotoUrl(photo.thumbnail_url);

        if (!photoUrl && !thumbnailUrl) return [];

        return [{
          id:
            photo.id == null
              ? `legacy-${record.id}`
              : String(photo.id),
          photoUrl,
          thumbnailUrl,
          credit: null,
          createdAt:
            typeof photo.created_at === 'string'
              ? photo.created_at
              : null,
        }];
      },
    );

    if (photos.length > 0) return photos;
  }

  const photoUrl = displayPhotoUrl(record.photo_url);
  const thumbnailUrl = displayPhotoUrl(record.thumbnail_url);

  return photoUrl || thumbnailUrl
    ? [{
        id: `legacy-${record.id}`,
        photoUrl,
        thumbnailUrl,
        credit: null,
        createdAt: record.created_at ?? null,
      }]
    : [];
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
    contributorId:
      record.contributor?.id != null
        ? String(record.contributor.id)
        : undefined,
    contributorName:
      record.contributor?.display_name?.trim() ||
      'Contributor name unavailable',
    submittedAt: record.created_at ?? null,
    observedAt: record.observed_at ?? null,
    photoUrl: displayPhotoUrl(record.photo_url),
    thumbnailUrl: displayPhotoUrl(record.thumbnail_url),
    bloomStart: record.bloom_start ?? null,
    bloomEnd: record.bloom_end ?? null,
  };
}

function toExternalSighting(
  record: ExternalSightingRecord,
): SpecimenExternalSighting | null {
  if (
    !record ||
    !Number.isFinite(record.lat) ||
    !Number.isFinite(record.lng) ||
    Math.abs(record.lat) > 90 ||
    Math.abs(record.lng) > 180
  ) {
    return null;
  }

  return {
    id: String(record.id),
    latitude: record.lat,
    longitude: record.lng,
    observedAt: record.observed_at ?? null,
    bloomStart: record.bloom_start ?? null,
    bloomEnd: record.bloom_end ?? null,
    photoUrl: displayPhotoUrl(record.photo_url),
    thumbnailUrl: displayPhotoUrl(record.thumbnail_url),
    photoCredit: toCredit(record.photo_credit),
  };
}

function getSubmissionRecords(
  record: SpecimenRecord,
): SubmissionRecord[] {
  const submissions = record.submissions;

  if (!submissions) return [];

  if (Array.isArray(submissions)) {
    return submissions;
  }

  return Array.isArray(submissions.results)
    ? submissions.results
    : [];
}

function toCount(
  value: number | null | undefined,
): number {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : 0;
}

function isSpecimenRecord(
  value: unknown,
): value is SpecimenRecord {
  if (
    typeof value !== 'object' ||
    value === null
  ) {
    return false;
  }

  const record = value as Partial<SpecimenRecord>;

  return (
    isValidUuidV4(record.id) &&
    typeof record.lat === 'number' &&
    Number.isFinite(record.lat) &&
    record.lat >= -90 &&
    record.lat <= 90 &&
    typeof record.lng === 'number' &&
    Number.isFinite(record.lng) &&
    record.lng >= -180 &&
    record.lng <= 180 &&
    typeof record.plant === 'object' &&
    record.plant !== null &&
    isValidUuidV4(record.plant.id) &&
    typeof record.plant.common_name === 'string' &&
    record.plant.common_name.trim() !== ''
  );
}

function toSpecimen(record: SpecimenRecord): Specimen {
  return {
    id: String(record.id),
    latitude: record.lat,
    longitude: record.lng,
    plant: {
      id: String(record.plant.id),
      commonName: record.plant.common_name,
      scientificName: record.plant.scientific_name ?? null,
      growthHabit: record.plant.growth_habit ?? null,
      status: record.plant.status ?? 'approved',
    },
    dataSource: record.data_source ?? 'community',
    bloomStart: record.bloom_start ?? null,
    bloomEnd: record.bloom_end ?? null,
    bloomStatus: record.bloom_status ?? '',
    lastObservedAt: record.last_observed_at ?? null,
    submissionCount: toCount(record.submission_count),
    externalCount: toCount(record.external_count),
    photoUrl: displayPhotoUrl(record.photo_url),
    thumbnailUrl: displayPhotoUrl(record.thumbnail_url),
    photoCredit: toCredit(record.photo_credit),
    submissions: getSubmissionRecords(record).map(toSubmission),
    externalSightings: Array.isArray(record.external_sightings)
      ? record.external_sightings
          .map(toExternalSighting)
          .filter(
            (sighting): sighting is SpecimenExternalSighting =>
              sighting !== null,
          )
      : [],
  };
}

// ============================================================
// Public specimen API
// ============================================================

export const specimenApi: SpecimenApi = {
  async getSpecimenById(id) {
    const path =
      `/specimens/${encodeURIComponent(id)}/`;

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
      // Specimen details are public. If the stored bearer token cannot
      // be refreshed, retry anonymously instead of failing the screen.
      response = await fetchAnonymous();
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(
        `Specimen API request failed (${response.status})`,
      );
    }

    const body: unknown = await response.json();

    if (!isSpecimenRecord(body)) {
      throw new Error(
        'Unexpected specimen response format.',
      );
    }

    return toSpecimen(body);
  },
};

export interface PlantSpecimenSummary {
  specimenId: string;
  latitude: number;
  longitude: number;
  externalCount: number;
}

// The map pins endpoint requires a bounding box and imposes no maximum
// area, so a world-sized box returns every specimen for the filtered plant.
const WORLD_BOUNDS: MapBounds = {
  west: -180,
  south: -90,
  east: 180,
  north: 90,
};

/**
 * List the specimens (physical plants) that belong to a plant species.
 *
 * Plant details only embed community submissions and their locations, so
 * imported-only specimens never appear there. The public map pin endpoint
 * is the documented way to enumerate every specimen for a plant.
 */
export async function listSpecimensForPlant(
  plantId: string,
  onIncomplete?: () => void,
): Promise<PlantSpecimenSummary[]> {
  const response = await getMapPins(
    WORLD_BOUNDS,
    undefined,
    plantId,
  );

  if (response.truncated) onIncomplete?.();

  const targetPlantId = plantId.toLowerCase();

  return response.results
    .filter(
      (pin) =>
        pin.plant.id.toLowerCase() === targetPlantId,
    )
    .map((pin) => ({
      specimenId: pin.id,
      latitude: pin.lat,
      longitude: pin.lng,
      externalCount: pin.external_count,
    }));
}

/**
 * Load imported sightings for the given specimens.
 *
 * Plant details expose only community submissions, so imported sightings
 * must be read from each submission's specimen. A specimen that cannot be
 * loaded is skipped rather than failing the whole list.
 */
export async function getExternalSightingsForSpecimens(
  specimenIds: readonly string[],
  onIncomplete?: () => void,
): Promise<SpecimenExternalSighting[]> {
  const uniqueIds = [
    ...new Set(specimenIds.filter((id) => id)),
  ];
  const sightings: SpecimenExternalSighting[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < uniqueIds.length; index += 4) {
    const batch = uniqueIds.slice(index, index + 4);
    const specimens = await Promise.all(
      batch.map(async (id) => {
        try {
          const specimen = await specimenApi.getSpecimenById(id);
          if (!specimen || specimen.externalCount > specimen.externalSightings.length) {
            onIncomplete?.();
          }
          return specimen;
        } catch {
          onIncomplete?.();
          return null;
        }
      }),
    );

    for (const specimen of specimens) {
      for (const sighting of specimen?.externalSightings ?? []) {
        if (seen.has(sighting.id)) continue;
        seen.add(sighting.id);
        sightings.push(sighting);
      }
    }
  }

  return sightings;
}
