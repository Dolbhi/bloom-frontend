import { authRequest, getCurrentUser, getSubmissionAccessToken } from './authApi';

export type SubmissionReport = {
  id: string;
  status: string;
  weight: number;
  created_at: string;
};

export async function reportSubmission(id: string, reason: string, expectedUserId: string): Promise<SubmissionReport> {
  const clean = reason.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('This sighting cannot be reported.');
  }
  if (!clean || [...clean].length > 1000) {
    throw new Error('Enter a report reason of 1–1,000 characters.');
  }
  // Refresh an expired session through a read-only request before sending a write.
  if (!expectedUserId || !getSubmissionAccessToken()) {
    throw new Error('Please sign in again through Profile before reporting.');
  }
  const account = await getCurrentUser();
  if (account.id !== expectedUserId || !account.is_email_verified || !getSubmissionAccessToken()) {
    throw new Error('Your account changed or is no longer verified. Please check Profile.');
  }
  // Do not replay a POST after an ambiguous transport failure.
  const result = await authRequest<SubmissionReport>(`/submissions/${encodeURIComponent(id)}/reports/`, {
    method: 'POST',
    body: JSON.stringify({ reason: clean }),
  }, false).catch((error: unknown) => {
    if (error instanceof Error && /token not valid|token.*expired|session.*expired|authentication credentials|request failed \(401\)/i.test(error.message)) {
      throw new Error('Your session is no longer valid. Please sign in again through Profile.');
    }
    throw error;
  });
  if (!result || typeof result.id !== 'string' || typeof result.status !== 'string') {
    throw new Error('The report response could not be confirmed. Check before retrying.');
  }
  return result;
}
