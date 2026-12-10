import { isSeedPhoto } from '../utils/photoPresentation';

import type {
  MapBounds,
  MapPin,
  MapPinsResponse,
} from '../types/map';

import {
  MAP_MAX_POINTS,
} from '../../../shared/constants';

import {
  isValidUuidV4,
} from '../utils/submissionValidation';


// ============================================================
// API configuration
// ============================================================

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim();

if (!API_URL) {
  throw new Error(
    'EXPO_PUBLIC_API_URL must be configured.',
  );
}

const mapPinsUrl =
  `${API_URL.replace(/\/+$/, '')}/map/pins/`;


// ============================================================
// Response validation
// ============================================================

function isMapPin(
  value: unknown,
): value is MapPin {
  if (
    typeof value !== 'object' ||
    value === null
  ) {
    return false;
  }

  const pin = value as Partial<MapPin>;

  return (
    isValidUuidV4(pin.id) &&

    typeof pin.lat === 'number' &&
    Number.isFinite(pin.lat) &&
    pin.lat >= -90 &&
    pin.lat <= 90 &&

    typeof pin.lng === 'number' &&
    Number.isFinite(pin.lng) &&
    pin.lng >= -180 &&
    pin.lng <= 180 &&

    typeof pin.plant === 'object' &&
    pin.plant !== null &&

    isValidUuidV4(pin.plant.id) &&

    typeof pin.plant.common_name === 'string' &&
    pin.plant.common_name.trim() !== '' &&

    (
      pin.plant.growth_habit === null ||
      typeof pin.plant.growth_habit === 'string'
    ) &&

    typeof pin.data_source === 'string' &&
    typeof pin.bloom_start === 'string' &&
    typeof pin.bloom_end === 'string' &&
    typeof pin.bloom_status === 'string' &&

    (
      pin.last_observed_at === null ||
      typeof pin.last_observed_at === 'string'
    ) &&

    typeof pin.submission_count === 'number' &&
    Number.isSafeInteger(pin.submission_count) &&
    pin.submission_count >= 0 &&

    typeof pin.external_count === 'number' &&
    Number.isSafeInteger(pin.external_count) &&
    pin.external_count >= 0 &&

    (
      pin.thumbnail_url === null ||
      typeof pin.thumbnail_url === 'string'
    )
  );
}


// ============================================================
// Retrieve public map sightings
// ============================================================

export async function getMapPins(
  bounds: MapBounds,
  signal?: AbortSignal,
  plantId?: string,
): Promise<MapPinsResponse> {
  const {
    west,
    south,
    east,
    north,
  } = bounds;

  if (
    ![west, south, east, north].every(
      Number.isFinite,
    ) ||

    west < -180 ||
    east > 180 ||

    south < -90 ||
    north > 90 ||

    west >= east ||
    south >= north
  ) {
    throw new Error(
      'Invalid map boundaries.',
    );
  }

  const bbox =
    `${west},${south},${east},${north}`;

  const query = new URLSearchParams({
    bbox,
  });

  if (plantId) {
    query.set('plant', plantId);
  }

  const response = await fetch(
    `${mapPinsUrl}?${query.toString()}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(
      `Map request failed (${response.status}).`,
    );
  }

  const body: unknown =
    await response.json();

  if (
    typeof body !== 'object' ||
    body === null
  ) {
    throw new Error(
      'Invalid map response.',
    );
  }

  const result =
    body as Partial<MapPinsResponse>;

  if (
    typeof result.count !== 'number' ||
    !Number.isSafeInteger(result.count) ||
    result.count < 0 ||

    typeof result.truncated !== 'boolean' ||

    !Array.isArray(result.results)
  ) {
    throw new Error(
      'Unexpected map response format.',
    );
  }

  // Drop individual malformed pins instead of failing the whole response.
  // A wide request (for example, every specimen for one plant) can include
  // one outdated record; the remaining valid pins are still useful.
  const validPins = result.results.filter(isMapPin);

  if (result.results.length > 0 && validPins.length === 0) {
    throw new Error(
      'Unexpected map response format.',
    );
  }

  const results = validPins.slice(0, MAP_MAX_POINTS).map((pin) => ({
    ...pin,
    thumbnail_url: isSeedPhoto(pin.thumbnail_url) ? null : pin.thumbnail_url,
  }));

  return {
    count: result.count,
    truncated: result.truncated,
    results,
  };
}
