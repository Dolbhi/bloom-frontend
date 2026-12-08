import { useEffect, useMemo, useState } from 'react';

import { plantApi } from '../api/plantApi';
import {
  plantNameCache,
  plantToSuggestion,
  type PlantNameSuggestion,
} from '../services/plantNameCache';

export type PlantNameSuggestionsStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'empty'
  | 'error';

export interface UsePlantNameSuggestionsOptions {
  enabled?: boolean;
  limit?: number;
  debounceMs?: number;
}

const MIN_QUERY_LENGTH = 2;
const DEFAULT_DEBOUNCE_MS = 250;
const DEFAULT_LIMIT = 8;

function characterLength(value: string): number {
  return Array.from(value).length;
}

/**
 * Offer plant name suggestions while a user types a common or scientific
 * name.
 *
 * The shared {@link plantNameCache} is consulted first so names already
 * loaded by the discovery screen appear instantly and without a request.
 * When the cache cannot satisfy a query, a debounced `/plants/search/`
 * request runs and its result is cached for later use. Only one request is
 * in flight at a time and duplicate queries are served from the cache.
 */
export function usePlantNameSuggestions(
  query: string,
  options: UsePlantNameSuggestionsOptions = {},
) {
  const {
    enabled = true,
    limit = DEFAULT_LIMIT,
    debounceMs = DEFAULT_DEBOUNCE_MS,
  } = options;

  const normalised = query.trim();
  const active =
    enabled && characterLength(normalised) >= MIN_QUERY_LENGTH;

  // Records the last completed request so the derived suggestions re-read
  // the cache when new server results are stored.
  const [searchOutcome, setSearchOutcome] = useState<{
    query: string;
    status: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    if (!active) return;

    // A completed search already holds the best backend matches.
    if (plantNameCache.getSearch(normalised)) return;

    // Enough local matches to choose from; avoid paging in the same data.
    if (plantNameCache.match(normalised, limit).length >= limit) return;

    const controller = new AbortController();
    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const results = await plantApi.searchPlants(
            normalised,
            controller.signal,
          );

          if (cancelled) return;

          plantNameCache.rememberSearch(
            normalised,
            results.map(plantToSuggestion),
          );

          setSearchOutcome({ query: normalised, status: 'success' });
        } catch {
          if (cancelled || controller.signal.aborted) return;
          setSearchOutcome({ query: normalised, status: 'error' });
        }
      })();
    }, debounceMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, normalised, limit, debounceMs]);

  const { suggestions, status } = useMemo(() => {
    if (!active) {
      return {
        suggestions: [] as PlantNameSuggestion[],
        status: 'idle' as PlantNameSuggestionsStatus,
      };
    }

    const cachedSearch = plantNameCache.getSearch(normalised);
    if (cachedSearch) {
      return {
        suggestions: cachedSearch.slice(0, limit),
        status: (cachedSearch.length
          ? 'success'
          : 'empty') as PlantNameSuggestionsStatus,
      };
    }

    const localMatches = plantNameCache.match(normalised, limit);

    if (localMatches.length >= limit) {
      return {
        suggestions: localMatches,
        status: 'success' as PlantNameSuggestionsStatus,
      };
    }

    if (searchOutcome?.query === normalised) {
      return {
        suggestions: localMatches,
        status: (localMatches.length
          ? 'success'
          : searchOutcome.status === 'error'
            ? 'error'
            : 'loading') as PlantNameSuggestionsStatus,
      };
    }

    return {
      suggestions: localMatches,
      status: (localMatches.length
        ? 'success'
        : 'loading') as PlantNameSuggestionsStatus,
    };
  }, [active, normalised, limit, searchOutcome]);

  return { suggestions, status };
}
