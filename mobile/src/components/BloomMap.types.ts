
import type { Coordinates } from '../types/location';

export interface BloomMapProps {
  coordinates: Coordinates | null;
  onLocationSelect: (coordinates: Coordinates) => void;
  disabled?: boolean;
}

/**
 * Initial map viewport when no sighting location
 * has been selected.
 *
 * This is not a confirmed sighting location.
 */
export const DEFAULT_MAP_CENTER: Coordinates = {
  latitude: -37.8136,
  longitude: 144.9631,
};

export const DEFAULT_MAP_DELTA = {
  latitudeDelta: 0.025,
  longitudeDelta: 0.025,
};
