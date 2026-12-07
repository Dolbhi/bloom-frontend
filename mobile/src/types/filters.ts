import type { PlantCategory, PollenLevel } from './plant';

// Filter values are UI state only. Screens own how they are applied to data.
export type BloomFilterValues = {
  plantTypes: PlantCategory[];
  bloomStatuses: string[];
  months: number[]; // 1 = January, 12 = December. Empty means any month.
  maxDistanceKm: number | null; // null means any distance.
  allergyRisks: PollenLevel[]; // Empty means any pollen risk.
};

export const emptyBloomFilters: BloomFilterValues = {
  plantTypes: [],
  bloomStatuses: [],
  months: [],
  maxDistanceKm: null,
  allergyRisks: [],
};

export function hasActiveBloomFilters(filters: BloomFilterValues): boolean {
  return (
    filters.plantTypes.length > 0 ||
    filters.bloomStatuses.length > 0 ||
    filters.months.length > 0 ||
    filters.maxDistanceKm !== null ||
    filters.allergyRisks.length > 0
  );
}
