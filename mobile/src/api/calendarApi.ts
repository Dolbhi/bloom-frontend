import { apiBaseUrl } from './apiClient';

export type CalendarSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export type CalendarPlant = {
  plant_id: string;
  common_name: string;
  start: string;
  end: string;
  based_on: number;
  starts_in_days?: number;
};

export type CalendarResponse = {
  hemisphere: 'northern' | 'southern';
  season: CalendarSeason;
  months: string[];
  radius_km: number;
  blooming_now: CalendarPlant[];
  blooming_soon: (CalendarPlant & { starts_in_days: number })[];
  timeline: CalendarPlant[];
};

export async function getCalendar(
  latitude: number,
  longitude: number,
  season?: CalendarSeason,
  signal?: AbortSignal,
): Promise<CalendarResponse> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  });
  if (season) params.set('season', season);

  const response = await fetch(
    `${apiBaseUrl}/calendar/?${params.toString()}`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Calendar request failed (${response.status}).`);
  }

  const body = await response.json() as CalendarResponse;
  if (
    !Array.isArray(body.months) ||
    !Array.isArray(body.blooming_now) ||
    !Array.isArray(body.blooming_soon) ||
    !Array.isArray(body.timeline)
  ) {
    throw new Error('Unexpected calendar response format.');
  }
  return body;
}
