import type { Plant, PlantCategory, PollenLevel } from './plant';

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

export function normalizeBloomStatus(status: string): string {
  switch (status.trim().toLowerCase().replace(/_/g, ' ')) {
    case 'blooming':
    case 'blooming now':
    case 'in bloom':
      return 'Blooming now';
    case 'blooming soon':
    case 'upcoming':
      return 'Blooming soon';
    case 'not blooming':
    case 'out of bloom':
      return 'Not blooming';
    case 'previously recorded':
      return 'Previously recorded';
    default:
      return status.trim();
  }
}

export function bloomStatusMatchesFilters(
  status: string,
  filters: BloomFilterValues,
): boolean {
  if (filters.bloomStatuses.length === 0) return true;
  const normalized = normalizeBloomStatus(status);
  return filters.bloomStatuses.includes(normalized) || filters.bloomStatuses.includes(status);
}

export function plantMatchesBloomFilters(
  plant: Plant,
  filters: BloomFilterValues,
): boolean {
  const matchingType =
    filters.plantTypes.length === 0 || filters.plantTypes.includes(plant.category);
  const matchingStatus = bloomStatusMatchesFilters(plant.bloomStatus, filters);
  const matchingMonth =
    filters.months.length === 0 ||
    plant.bloomMonths.some((month) => filters.months.includes(month));
  const matchingDistance =
    filters.maxDistanceKm === null ||
    (Number.isFinite(plant.distanceKm) &&
      (plant.distanceKm as number) <= filters.maxDistanceKm);
  const matchingAllergy =
    filters.allergyRisks.length === 0 ||
    (plant.pollenLevel !== undefined && filters.allergyRisks.includes(plant.pollenLevel));
  return matchingType && matchingStatus && matchingMonth && matchingDistance && matchingAllergy;
}
