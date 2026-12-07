import type { Plant } from '../types/plant';

/** The UI depends on this interface, not fetch() or backend-specific responses. */
export interface PlantApi {
  listPlants(): Promise<Plant[]>;
  getPlantById(id: string): Promise<Plant | null>;
}

type PlantRecord = {
  id: string;
  common_name: string;
  scientific_name: string | null;
  description: string;
};

type PlantDetailRecord = PlantRecord & {
  status: 'approved';
  hero_photo_url: string | null;
  prediction: {
    start: string;
    end: string;
    based_on: number;
    bloom_status: string;
    summary: string;
    starts_in_days?: number;
  } | null;
  locations: {
    submission_id: string;
    lat: number;
    lng: number;
  }[];
  submissions: CursorPage<SubmissionGalleryRecord>;
};

type SubmissionGalleryRecord = {
  id: string;
  plant: { id: string; common_name: string };
  photo_url: string;
  thumbnail_url: string;
  photos: {
    id: string;
    photo_url: string;
    thumbnail_url: string;
    created_at: string;
  }[];
  bloom_start: string;
  bloom_end: string;
  contributor: { id: string; display_name: string };
  created_at: string;
};

type CursorPage<T> = {
  next: string | null;
  previous: string | null;
  results: T[];
};

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
if (!configuredApiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL must be configured in mobile/.env.local with a non-blank API URL.');
}

const urlMatch = configuredApiUrl.match(/https?:\/\/[^\s"'#]+/i);
if (!urlMatch) {
  throw new Error('EXPO_PUBLIC_API_URL must contain an http:// or https:// API URL.');
}

const configuredBase = urlMatch[0].replace(/\/+$/, '');
const apiBaseUrl = /\/api\/v1$/i.test(configuredBase)
  ? configuredBase
  : `${configuredBase}/api/v1`;
const plantsUrl = `${apiBaseUrl}/plants`;

function absoluteUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/')) return new URL(url, `${apiBaseUrl}/`).toString();
  return new URL(url, `${apiBaseUrl}/`).toString();
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(absoluteUrl(url));
  if (!response.ok) {
    throw new Error(`Plant API request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function monthNumber(date: string): number | null {
  const match = /^(\d{2})-\d{2}$/.exec(date);
  if (!match) return null;
  const month = Number(match[1]);
  return month >= 1 && month <= 12 ? month : null;
}

function bloomMonths(start: string | undefined, end: string | undefined): number[] {
  if (!start || !end) return [];
  const startMonth = monthNumber(start);
  const endMonth = monthNumber(end);
  if (!startMonth || !endMonth) return [];
  if (startMonth <= endMonth) {
    return Array.from({ length: endMonth - startMonth + 1 }, (_, index) => startMonth + index);
  }
  return [
    ...Array.from({ length: 13 - startMonth }, (_, index) => startMonth + index),
    ...Array.from({ length: endMonth }, (_, index) => index + 1),
  ];
}

function bloomWindow(summary: string | undefined, start: string | undefined, end: string | undefined): string {
  if (summary) return summary;
  const startMonth = start ? monthNumber(start) : null;
  const endMonth = end ? monthNumber(end) : null;
  if (startMonth && endMonth) {
    return `${monthNames[startMonth - 1]} – ${monthNames[endMonth - 1]}`;
  }
  return 'No bloom data available';
}

function bloomStatus(status: string | undefined): string {
  if (status === 'blooming_now') return 'Blooming now';
  if (status === 'blooming_soon') return 'Blooming soon';
  if (status === 'previously_recorded') return 'Previously recorded';
  if (status === 'not_blooming') return 'Not blooming';
  return 'Unknown';
}

function toPlant(
  record: PlantRecord,
  details?: PlantDetailRecord,
): Plant {
  const start = details?.prediction?.start;
  const end = details?.prediction?.end;
  const location = details && 'locations' in details
    ? (details.locations[0]
      ? `${details.locations[0].lat.toFixed(4)}, ${details.locations[0].lng.toFixed(4)}`
      : 'Location unavailable')
    : 'Location unavailable';
  const photoUrl = details && 'hero_photo_url' in details ? details.hero_photo_url : null;
  const contributorName = details?.submissions.results[0]?.contributor.display_name;

  return {
    id: String(record.id),
    name: record.common_name,
    scientificName: record.scientific_name ?? "Scientific name unavailable",
    description: record.description,
    category: 'Trees',
    location,
    distanceKm: 0,
    photo: photoUrl ? { uri: photoUrl } : require('../../assets/mock/cherry.jpg'),
    bloomMonths: bloomMonths(start, end),
    bloomWindow: bloomWindow(details?.prediction?.summary, start, end),
    bloomStatus: bloomStatus(details?.prediction?.bloom_status),
    pollenLevel: 'High',
    contributorNote: contributorName
      ? `Contributed by ${contributorName}.`
      : "No contributor notes available",
  };
}


export const plantApi: PlantApi = {
  async listPlants() {
    const plants: Plant[] = [];
    let page: CursorPage<PlantRecord> | null =
      await getJson<CursorPage<PlantRecord>>(`${plantsUrl}/?limit=50`);

    while (page) {
      plants.push(...page.results.map((record) => toPlant(record)));
      page = page.next ? await getJson<CursorPage<PlantRecord>>(page.next) : null;
    }

    return plants;
  },

  async getPlantById(id) {
    const response = await fetch(`${plantsUrl}/${encodeURIComponent(id)}/`);
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Error(`Plant API request failed (${response.status})`);
    }

    const record = (await response.json()) as PlantDetailRecord;
    return toPlant(record, record);
  },
};