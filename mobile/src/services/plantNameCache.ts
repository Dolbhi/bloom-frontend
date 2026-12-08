import type { Plant } from '@/types/plant';

/**
 * A lightweight name record used to offer plant autocomplete suggestions.
 *
 * The cache deliberately stores only identity and naming information so it
 * can be seeded cheaply from lists, searches and submissions.
 */
export interface PlantNameSuggestion {
  id: string;
  commonName: string;
  scientificName: string | null;
}

export interface PlantNameCache {
  /** Add or refresh one or more plants in the cache. */
  rememberPlants(entries: Iterable<PlantNameSuggestion>): void;
  /** Store the ordered result of a completed `/plants/search/` query. */
  rememberSearch(
    query: string,
    entries: Iterable<PlantNameSuggestion>,
  ): void;
  /** Return the cached result for an exact search query, if any. */
  getSearch(query: string): PlantNameSuggestion[] | null;
  /** Return locally cached plants that match a query, best first. */
  match(query: string, limit?: number): PlantNameSuggestion[];
  /** Remove all cached names and queries. */
  clear(): void;
  /** Number of cached plant names. */
  size(): number;
}

const DEFAULT_MATCH_LIMIT = 8;
const MAX_CACHED_PLANTS = 2_000;
const MAX_CACHED_QUERIES = 100;
const INVALID_SCIENTIFIC_NAMES = new Set([
  'scientific name unavailable',
]);

function normalise(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
}

function normalizeScientificName(
  value: string | null | undefined,
): string | null {
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!trimmed) return null;
  if (INVALID_SCIENTIFIC_NAMES.has(trimmed.toLocaleLowerCase())) {
    return null;
  }

  return trimmed;
}

/**
 * Convert the shared UI plant model into a cache record.
 */
export function plantToSuggestion(plant: Plant): PlantNameSuggestion {
  return {
    id: plant.id,
    commonName: plant.name,
    scientificName: normalizeScientificName(plant.scientificName),
  };
}

/**
 * Rank a cached plant against a normalised query.
 *
 * Lower scores are better; `null` means the plant does not match.
 */
function scoreSuggestion(
  entry: PlantNameSuggestion,
  query: string,
): number | null {
  const common = normalise(entry.commonName);
  const scientific = entry.scientificName
    ? normalise(entry.scientificName)
    : '';

  if (common === query) return 0;
  if (common.startsWith(query)) return 1;
  if (scientific === query) return 2;
  if (scientific.startsWith(query)) return 3;
  if (common.includes(query)) return 4;
  if (scientific.includes(query)) return 5;

  return null;
}

export function createPlantNameCache(): PlantNameCache {
  const plants = new Map<string, PlantNameSuggestion>();
  const searches = new Map<string, string[]>();

  function rememberPlants(
    entries: Iterable<PlantNameSuggestion>,
  ): void {
    for (const entry of entries) {
      if (!entry.id || !entry.commonName.trim()) continue;

      // Re-inserting moves the record to the end so the oldest entry is
      // evicted first when the cache reaches its bound.
      plants.delete(entry.id);
      plants.set(entry.id, {
        id: entry.id,
        commonName: entry.commonName.trim(),
        scientificName: normalizeScientificName(
          entry.scientificName,
        ),
      });
    }

    while (plants.size > MAX_CACHED_PLANTS) {
      const oldestId = plants.keys().next().value;
      if (oldestId === undefined) break;
      plants.delete(oldestId);
    }
  }

  function rememberSearch(
    query: string,
    entries: Iterable<PlantNameSuggestion>,
  ): void {
    const normalised = normalise(query);
    if (!normalised) return;

    const list = Array.from(entries);
    rememberPlants(list);

    searches.delete(normalised);
    searches.set(
      normalised,
      list.map((entry) => entry.id),
    );

    while (searches.size > MAX_CACHED_QUERIES) {
      const oldestQuery = searches.keys().next().value;
      if (oldestQuery === undefined) break;
      searches.delete(oldestQuery);
    }
  }

  function getSearch(query: string): PlantNameSuggestion[] | null {
    const normalised = normalise(query);
    if (!normalised) return null;

    const ids = searches.get(normalised);
    if (!ids) return null;

    return ids.flatMap((id): PlantNameSuggestion[] => {
      const entry = plants.get(id);
      return entry ? [{ ...entry }] : [];
    });
  }

  function match(
    query: string,
    limit = DEFAULT_MATCH_LIMIT,
  ): PlantNameSuggestion[] {
    const normalised = normalise(query);
    if (!normalised) return [];

    const matches: { entry: PlantNameSuggestion; score: number }[] = [];

    for (const entry of plants.values()) {
      const score = scoreSuggestion(entry, normalised);
      if (score !== null) matches.push({ entry, score });
    }

    matches.sort((left, right) => {
      if (left.score !== right.score) {
        return left.score - right.score;
      }

      const leftCommon = normalise(left.entry.commonName);
      const rightCommon = normalise(right.entry.commonName);

      if (leftCommon.length !== rightCommon.length) {
        return leftCommon.length - rightCommon.length;
      }

      return leftCommon.localeCompare(rightCommon);
    });

    return matches
      .slice(0, Math.max(0, limit))
      .map(({ entry }) => ({ ...entry }));
  }

  return {
    rememberPlants,
    rememberSearch,
    getSearch,
    match,
    clear() {
      plants.clear();
      searches.clear();
    },
    size() {
      return plants.size;
    },
  };
}

/**
 * Process-wide cache shared by the discovery search and sighting form.
 *
 * A module-level instance lets one screen warm the cache for another
 * without introducing a network call.
 */
export const plantNameCache = createPlantNameCache();
