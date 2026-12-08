import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { plantApi } from '../api/plantApi';
import type { Plant } from '../types/plant';

type TrackedPlantsState =
  | { status: 'loading' | 'empty' | 'error' | 'guest'; plants?: never }
  | { status: 'success'; plants: Plant[] };

export function useTrackedPlants(enabled: boolean) {
  const [state, setState] = useState<TrackedPlantsState>(() =>
    enabled ? { status: 'loading' } : { status: 'guest' },
  );

  // Identifies the newest request so a response that resolves after a
  // sign-out, account change or blur cannot overwrite newer state.
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) {
      setState({ status: 'guest' });
      return;
    }

    const requestId = latestRequest.current + 1;
    latestRequest.current = requestId;

    try {
      const plants = await plantApi.listTrackedPlants();

      if (requestId !== latestRequest.current) return;

      setState(plants.length
        ? { status: 'success', plants }
        : { status: 'empty' });
    } catch {
      if (requestId !== latestRequest.current) return;
      setState({ status: 'error' });
    }
  }, [enabled]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        latestRequest.current += 1;
        setState({ status: 'guest' });
        return undefined;
      }

      setState((current) =>
        current.status === 'success' || current.status === 'empty'
          ? current
          : { status: 'loading' },
      );
      void load();

      return () => {
        latestRequest.current += 1;
      };
    }, [enabled, load]),
  );

  function retry() {
    setState({ status: 'loading' });
    void load();
  }

  return { ...state, retry };
}
