import { authRequest, type User } from './authApi';
import { absoluteApiUrl } from './apiClient';
import { isContributorId } from './contributorApi';

type Obj = Record<string, unknown>;
function object(value: unknown): Obj {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Unexpected submission history response.');
  return value as Obj;
}
function str(value: unknown): string | null { return typeof value === 'string' && value.trim() ? value : null; }
function imageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password && !/(^|\/)seed(\/|[-_])/i.test(u.pathname) ? u.href : null;
  } catch { return null; }
}
export type MySighting = {
  id: string; plantId: string; plantName: string; plantStatus: string | null;
  status: string; revision: number | null; createdAt: string | null; updatedAt: string | null;
  bloomStart: string | null; bloomEnd: string | null; description: string | null;
  photoUrl: string | null; thumbnailUrl: string | null;
  review: { decision: string; comment: string | null; createdAt: string | null } | null;
};
export type MySightingsPage = { sightings: MySighting[]; nextCursor: string | null };
function cursorOf(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw new Error('Invalid history pagination.');
  const expected = new URL(absoluteApiUrl('/users/me/'));
  const url = new URL(value, expected);
  const cursor = url.searchParams.get('cursor');
  if (url.origin !== expected.origin || url.pathname.replace(/\/+$/, '') !== expected.pathname.replace(/\/+$/, '') || url.username || url.password || url.hash || !cursor) throw new Error('Invalid history pagination link.');
  return cursor;
}
export async function getMySightings(ownerId: string, cursor?: string, signal?: AbortSignal): Promise<MySightingsPage> {
  if (!isContributorId(ownerId)) throw new Error('Sign in to view your sightings.');
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('cursor', cursor);
  const user = await authRequest<User>(`/users/me/?${query.toString()}`, { signal });
  if (user.id !== ownerId) throw new Error('Your account changed. Reopen your profile.');
  const page = object(user.submissions);
  if (!Array.isArray(page.results)) throw new Error('Submission history is unavailable.');
  const sightings = page.results.map((value: unknown): MySighting => {
    const item = object(value); const plant = object(item.plant);
    if (!isContributorId(item.id) || !isContributorId(plant.id)) throw new Error('Invalid submission identifier.');
    const review = item.latest_review == null ? null : object(item.latest_review);
    return { id: item.id, plantId: plant.id, plantName: str(plant.common_name) ?? 'Plant name unavailable', plantStatus: str(plant.status),
      status: str(item.status) ?? 'unknown', revision: typeof item.revision === 'number' ? item.revision : null,
      createdAt: str(item.created_at), updatedAt: str(item.updated_at), bloomStart: str(item.bloom_start), bloomEnd: str(item.bloom_end), description: str(item.description),
      photoUrl: imageUrl(item.photo_url), thumbnailUrl: imageUrl(item.thumbnail_url),
      review: review ? { decision: str(review.decision) ?? 'unknown', comment: str(review.comment), createdAt: str(review.created_at) } : null };
  });
  return { sightings, nextCursor: cursorOf(page.next) };
}
