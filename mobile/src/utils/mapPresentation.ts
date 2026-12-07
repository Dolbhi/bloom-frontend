
import { colors } from '../theme/colors';


// ============================================================
// Backend bloom status presentation
// ============================================================

export function getMapBloomStatus(
  status: string,
) {
  switch (status) {
    case 'blooming_now':
      return {
        label: 'Estimated to be flowering',
        color: colors.purple,
      };

    case 'blooming_soon':
      return {
        label: 'Expected to flower soon',
        color: colors.leafGreen,
      };

    case 'not_blooming':
      return {
        label: 'Outside estimated flowering period',
        color: colors.leafGreen,
      };

    default:
      return {
        label: 'Flowering status unavailable',
        color: colors.leafGreen,
      };
  }
}


// ============================================================
// Format recorded calendar dates
// ============================================================

export function formatMapDate(
  value: string | null | undefined,
): string {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return 'Date unavailable';
  }

  const date =
    new Date(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return 'Date unavailable';
  }

  return date.toLocaleDateString(
    'en-AU',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    },
  );
}
