
import type { Plant } from './plant';

export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

// CONTRACT.md 7.2: one pin per specimen (physical plant).
export interface MapPin {
  id: string;
  lat: number;
  lng: number;

  plant: {
    id: string;
    common_name: string;
    growth_habit: string | null;
  };

  data_source: string;
  bloom_start: string;
  bloom_end: string;
  bloom_status: string;
  last_observed_at: string | null;
  submission_count: number;
  external_count: number;
  thumbnail_url: string | null;
}

export interface MapFocusTarget {
  latitude: number;
  longitude: number;
  plantId?: string;
  specimenId?: string;
  requestId: string;
}

export function regionForMapFocus(
  target: Pick<MapFocusTarget, 'latitude' | 'longitude'>,
): MapRegion {
  return {
    latitude: target.latitude,
    longitude: target.longitude,
    latitudeDelta: 0.025,
    longitudeDelta: 0.025,
  };
}

export interface MapPinsResponse {
  count: number;
  truncated: boolean;
  results: MapPin[];
}

export type PlantListStatus = 'loading' | 'empty' | 'error' | 'success';
export type MapPinsStatus = 'loading' | 'success' | 'error';

export interface DiscoveryMapProps {
  pins: MapPin[];
  plants: Plant[];
  plantStatus: PlantListStatus;
  onRetryPlants: () => void;
  mapStatus: MapPinsStatus;
  truncated: boolean;
  onRetryMap: () => void;
  onRegionChange: (region: MapRegion) => void;
  onOpenPlant: (plantId: string, specimenId?: string) => void;
  focusTarget?: MapFocusTarget;
}

export const DEFAULT_DISCOVERY_REGION: MapRegion = {
  latitude: -37.85,
  longitude: 145,
  latitudeDelta: 0.7,
  longitudeDelta: 1,
};

export function regionToBounds(
  region: MapRegion,
): MapBounds {
  const halfLatitude =
    region.latitudeDelta / 2;

  const halfLongitude =
    region.longitudeDelta / 2;

  return {
    west: Math.max(
      -180,
      region.longitude - halfLongitude,
    ),

    south: Math.max(
      -90,
      region.latitude - halfLatitude,
    ),

    east: Math.min(
      180,
      region.longitude + halfLongitude,
    ),

    north: Math.min(
      90,
      region.latitude + halfLatitude,
    ),
  };
}
