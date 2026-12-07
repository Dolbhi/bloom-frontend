/**
 * Shared geographic types for plant submissions
 * and Bloom discovery maps.
 */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type LocationSource = 'gps' | 'manual';

export interface PlantLocation {
  coordinates: Coordinates;
  source: LocationSource;
  accuracyMeters: number | null;
}

/**
 * Validates geographic coordinates before they
 * are displayed on a map or submitted.
 */
export function isValidCoordinates(
    coordinates: Coordinates,
): boolean {
    const { latitude, longitude } = coordinates;

    return (
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
    );
}

/**
 * Formats coordinates for user-facing display.
 * Original coordinate precision is preserved.
 */
export function formatCoordinates(
    coordinates: Coordinates,
): string {
    return `${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`;
}