import { useCallback, useRef, useState } from 'react';

import { plantApi } from '../api/plantApi';
import {
  plantNameCache,
  plantToSuggestion,
} from '../services/plantNameCache';
import type { Plant } from '../types/plant';

export type PlantSearchStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error';

type PlantSearchState = {
  status: PlantSearchStatus;
  results: Plant[];
};

const MIN_SEARCH_LENGTH = 2;

/**
 * Fetch a filtered plant list from the backend.
 *
 * The map screen only holds the first page of `/plants`, so searching that
 * in-memory list can miss matches. `search` performs a fresh `/plants/search/`
 * request and exposes the results for the caller to render.
 */
export function usePlantSearch() {
  const [state, setState] = useState<PlantSearchState>({
    status: 'idle',
    results: [],
  });

  const latestRequest = useRef(0);
  const controller = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    latestRequest.current += 1;
    controller.current?.abort();
    controller.current = null;
    setState((current) =>
      current.status === 'idle' && current.results.length === 0
        ? current
        : { status: 'idle', results: [] },
    );
  }, []);

  const search = useCallback(
    async (query: string) => {
      const normalised = query.trim();

      if (Array.from(normalised).length < MIN_SEARCH_LENGTH) {
        reset();
        return;
      }

      controller.current?.abort();
      const request = new AbortController();
      controller.current = request;

      const requestId = latestRequest.current + 1;
      latestRequest.current = requestId;

      setState({ status: 'loading', results: [] });

      try {
        const results = await plantApi.searchPlants(
          normalised,
          request.signal,
        );

        if (requestId !== latestRequest.current) return;

        plantNameCache.rememberPlants(
          results.map(plantToSuggestion),
        );

        setState(
          results.length
            ? { status: 'success', results }
            : { status: 'empty', results: [] },
        );
      } catch {
        if (
          requestId !== latestRequest.current ||
          request.signal.aborted
        ) {
          return;
        }

        setState({ status: 'error', results: [] });
      }
    },
    [reset],
  );

  return { ...state, search, reset };
}
