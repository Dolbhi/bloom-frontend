
import type {
  SubmissionCreateRequest,
  SubmissionCreateResponse,
} from './submission';

import type {
  SubmissionPhoto,
} from '../api/submissionApi';

export type QueueStatus =
  | 'queued'
  | 'uploading'
  | 'submitting'
  | 'published'
  | 'failed'
  | 'auth_required'
  | 'outcome_unknown';

/**
 * Submission information before the server
 * has issued a photograph key.
 */
type WithoutPhotoKey<T> =
  T extends unknown
    ? Omit<T, 'photo_key'>
    : never;

export type QueuedSubmissionPayload =
  WithoutPhotoKey<SubmissionCreateRequest>;

export interface SubmissionQueueItem {
  schemaVersion: 1;
  id: string;
  ownerId: string;
  payload: QueuedSubmissionPayload;
  photo: SubmissionPhoto;
  status: QueueStatus;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
  serverSubmission?: SubmissionCreateResponse;
}

export interface NewQueuedSubmission {
  id: string;
  ownerId: string;
  payload: QueuedSubmissionPayload;
  photo: SubmissionPhoto;
}

export interface SubmissionQueueStorage {
  readonly persistent: boolean;

  saveNew(
    submission: NewQueuedSubmission,
  ): Promise<SubmissionQueueItem>;

  list(
    ownerId: string,
  ): Promise<SubmissionQueueItem[]>;

  update(
    item: SubmissionQueueItem,
  ): Promise<void>;
}
