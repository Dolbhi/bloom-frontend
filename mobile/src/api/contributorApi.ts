import { apiBaseUrl, absoluteApiUrl } from './apiClient';
import type { PhotoCredit } from '../types/plant';

export const isContributorId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

type RecordValue = Record<string, unknown>;
function record(value: unknown): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Unexpected contributor response.');
  return value as RecordValue;
}
function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}
function photoUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    // Seed illustrations must not be presented as botanical photographs.
    if (/(^|\/)seed(\/|[-_])/i.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}
function credit(value: unknown): PhotoCredit | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const item = record(value);
  return { attribution: stringOrNull(item.attribution) ?? '', license: stringOrNull(item.license) ?? '',
    source: stringOrNull(item.source) ?? 'Not supplied', sourceUrl: photoUrl(item.source_url) };
}

export type ContributorSighting = {
  id: string;
  plantId: string;
  plantName: string;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  photoCredit: PhotoCredit | null;
  createdAt: string | null;
};
export type ContributorPage = {
  id: string;
  displayName: string;
  reputation: number;
  joinedAt: string | null;
  sightings: ContributorSighting[];
  nextCursor: string | null;
};

function nextCursor(value: unknown, endpoint: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw new Error('Invalid contributor pagination.');
  const expected = new URL(absoluteApiUrl(endpoint));
  const next = new URL(value, `${apiBaseUrl}/`);
  const trim = (path: string) => path.replace(/\/+$/, '');
  const cursor = next.searchParams.get('cursor');
  if (next.origin !== expected.origin || trim(next.pathname) !== trim(expected.pathname) ||
      next.username || next.password || next.hash || !cursor) throw new Error('Invalid contributor pagination link.');
  return cursor;
}

export async function getContributorPage(id: string, cursor?: string, signal?: AbortSignal): Promise<ContributorPage> {
  if (!isContributorId(id)) throw new Error('Contributor identifier is invalid.');
  const endpoint = `/users/${encodeURIComponent(id)}/`;
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('cursor', cursor);
  // This is a public endpoint; do not attach account credentials.
  const response = await fetch(absoluteApiUrl(`${endpoint}?${query.toString()}`), {
    headers: { Accept: 'application/json' }, credentials: 'omit', signal,
  });
  if (response.status === 404) throw new Error('This contributor profile is not available.');
  if (!response.ok) throw new Error(`Could not load contributor (${response.status}).`);
  const data = record(await response.json());
  if (data.id !== id || typeof data.reputation !== 'number' || !Number.isFinite(data.reputation)) {
    throw new Error('Unexpected contributor response.');
  }
  const page = record(data.submissions);
  if (!Array.isArray(page.results)) throw new Error('Contribution history is unavailable.');
  const sightings = page.results.map((value: unknown): ContributorSighting => {
    const item = record(value);
    const plant = record(item.plant);
    if (!isContributorId(item.id) || !isContributorId(plant.id)) throw new Error('Invalid sighting identifier.');
    return { id: item.id, plantId: plant.id, plantName: stringOrNull(plant.common_name) ?? 'Plant name unavailable',
      photoUrl: photoUrl(item.photo_url), thumbnailUrl: photoUrl(item.thumbnail_url),
      photoCredit: credit(item.photo_credit), createdAt: stringOrNull(item.created_at) };
  });
  return { id, displayName: stringOrNull(data.display_name) ?? 'Anonymous', reputation: data.reputation,
    joinedAt: stringOrNull(data.date_joined), sightings, nextCursor: nextCursor(page.next, endpoint) };
}
