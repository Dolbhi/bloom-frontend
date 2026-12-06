
import {
  useEffect,
  useState,
} from 'react';

import {
  getMapPins,
} from '../api/mapApi';

import {
  regionToBounds,
  type MapRegion,
  type MapPin,
} from '../types/map';


// ============================================================
// Map loading state
// ============================================================

type MapStatus =
  | 'loading'
  | 'success'
  | 'error';


// ============================================================
// Retrieve sightings for the visible map region
// ============================================================

export function useMapPins(
  region: MapRegion,
) {
  const [pins, setPins] =
    useState<MapPin[]>([]);

  const [status, setStatus] =
    useState<MapStatus>('loading');

  const [truncated, setTruncated] =
    useState(false);

  const [requestVersion, setRequestVersion] =
    useState(0);

  const {
    latitude,
    longitude,
    latitudeDelta,
    longitudeDelta,
  } = region;

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    setStatus('loading');

    const timeout = setTimeout(
      async () => {
        try {
          const bounds = regionToBounds({
            latitude,
            longitude,
            latitudeDelta,
            longitudeDelta,
          });

          const response =
            await getMapPins(
              bounds,
              controller.signal,
            );

          if (!active) {
            return;
          }

          setPins(response.results);

          setTruncated(
            response.truncated,
          );

          setStatus('success');

        } catch {
          if (
            !active ||
            controller.signal.aborted
          ) {
            return;
          }

          setPins([]);

          setTruncated(false);

          setStatus('error');
        }
      },
      400,
    );

    return () => {
      active = false;

      clearTimeout(timeout);

      controller.abort();
    };

  }, [
    latitude,
    longitude,
    latitudeDelta,
    longitudeDelta,
    requestVersion,
  ]);

  function retry() {
    setRequestVersion(
      (previous) => previous + 1,
    );
  }

  return {
    pins,
    status,
    truncated,
    retry,
  };
}
