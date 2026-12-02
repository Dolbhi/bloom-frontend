
import { useCallback, useRef, useState } from 'react';
import * as Location from 'expo-location';

import {
  isValidCoordinates,
  type PlantLocation,
} from '../types/location';

const LOCATION_TIMEOUT_MS = 20_000;

class LocationTimeoutError extends Error {
  constructor() {
    super('Location retrieval timed out.');
    this.name = 'LocationTimeoutError';
  }
}

async function withLocationTimeout<T>(
  request: Promise<T>,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new LocationTimeoutError());
      }, LOCATION_TIMEOUT_MS);
    });

    return await Promise.race([
      request,
      timeout,
    ]);
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

export type LocationStatus =
  | 'idle'
  | 'requesting-permission'
  | 'locating'
  | 'success'
  | 'permission-denied'
  | 'services-disabled'
  | 'error';

export function usePlantLocation() {
  const [status, setStatus] =
    useState<LocationStatus>('idle');

  const [error, setError] =
    useState<string | null>(null);

  const requestInProgress = useRef(false);

  const getCurrentLocation = useCallback(
    async (): Promise<PlantLocation | null> => {
      if (requestInProgress.current) {
        return null;
      }

      requestInProgress.current = true;
      setError(null);

      try {
        setStatus('requesting-permission');

        const permission =
          await Location.requestForegroundPermissionsAsync();

        if (!permission.granted) {
          setStatus('permission-denied');

          setError(
            permission.canAskAgain
              ? 'Location permission was denied. Try again or select a location manually.'
              : 'Location access is disabled. Enable it in your device settings or select a location manually.',
          );

          return null;
        }

        const servicesEnabled =
          await Location.hasServicesEnabledAsync();

        if (!servicesEnabled) {
          setStatus('services-disabled');

          setError(
            'Location services are turned off. Enable them in your device settings or select a location manually.',
          );

          return null;
        }

        setStatus('locating');

        const position = await withLocationTimeout(
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          }),
        );

        const coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        if (!isValidCoordinates(coordinates)) {
          setStatus('error');

          setError(
            'The device returned an invalid location. Please try again or select a location manually.',
          );

          return null;
        }

        const accuracy = position.coords.accuracy;

        const location: PlantLocation = {
          coordinates,
          source: 'gps',
          accuracyMeters:
            accuracy !== null &&
            Number.isFinite(accuracy) &&
            accuracy >= 0
              ? accuracy
              : null,
        };

        setStatus('success');

        return location;
      } catch (error) {
        setStatus('error');

        setError(
          error instanceof LocationTimeoutError
            ? 'Finding your location took too long. Try again in an open area or select a location manually.'
            : 'Unable to retrieve your current location. Please try again or select a location manually.',
        );

        return null;
      } finally {
        requestInProgress.current = false;
      }
    },
    [],
  );

  const isLoading =
    status === 'requesting-permission' ||
    status === 'locating';

  return {
    status,
    error,
    isLoading,
    getCurrentLocation,
  };
}
