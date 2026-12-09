import { authRequest, getCurrentUser, getSubmissionAccessToken } from './authApi';

export type EditablePlantField = 'common_name' | 'scientific_name' | 'description';
export const editLimits: Record<EditablePlantField, number> = { common_name: 80, scientific_name: 120, description: 5000 };

export async function suggestPlantEdit(id: string, field: EditablePlantField, value: string, reason: string, expectedUserId: string): Promise<{ id: string; status: string }> {
  const clean = value.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid plant identifier.');
  if (!Object.prototype.hasOwnProperty.call(editLimits, field) || [...clean].length < (field === 'common_name' ? 2 : 1) || [...clean].length > editLimits[field]) throw new Error('Enter a valid correction within the character limit.');
  if (!expectedUserId || !getSubmissionAccessToken()) throw new Error('Please sign in again through Profile.');
  const account = await getCurrentUser();
  if (account.id !== expectedUserId || !account.is_email_verified || !getSubmissionAccessToken()) throw new Error('Your account changed or is no longer verified. Please check Profile.');
  // Never replay a write automatically after a transport failure.
  const result = await authRequest<{ id: string; status: string }>(`/plants/${encodeURIComponent(id)}/edits/`, {
    method: 'POST', body: JSON.stringify({ proposed_changes: { [field]: clean }, reason: reason.trim() }),
  }, false).catch((error: unknown) => {
    if (error instanceof Error && /token not valid|token.*expired|session.*expired|authentication credentials|request failed \(401\)/i.test(error.message)) throw new Error('Your session is no longer valid. Please sign in again through Profile.');
    throw error;
  });
  if (!result || typeof result.id !== 'string' || result.status !== 'pending') throw new Error('The suggestion response could not be confirmed. Check with a moderator before retrying.');
  return result;
}
