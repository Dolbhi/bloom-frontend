import { useCallback, useState } from 'react';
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

  const load = useCallback(async () => {
    if (!enabled) {
      setState({ status: 'guest' });
      return;
    }

    try {
      const plants = await plantApi.listTrackedPlants();
      setState(plants.length
        ? { status: 'success', plants }
        : { status: 'empty' });
    } catch {
      setState({ status: 'error' });
    }
  }, [enabled]);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        setState({ status: 'guest' });
        return;
      }

      setState((current) =>
        current.status === 'success' || current.status === 'empty'
          ? current
          : { status: 'loading' },
      );
      void load();
    }, [enabled, load]),
  );

  function retry() {
    setState({ status: 'loading' });
    void load();
  }

  return { ...state, retry };
}
