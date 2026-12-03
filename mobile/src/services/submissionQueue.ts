
import type {
  SubmissionApi,
} from '../api/submissionApi';

import {
  SubmissionApiError,
} from '../api/httpSubmissionApi';

import type {
  NewQueuedSubmission,
  SubmissionQueueItem,
  SubmissionQueueStorage,
  QueueStatus,
} from '../types/submissionQueue';

export interface SubmissionQueue {
  save(
    input: NewQueuedSubmission,
  ): Promise<SubmissionQueueItem>;

  restore(): Promise<SubmissionQueueItem[]>;

  retry(
    id: string,
  ): Promise<SubmissionQueueItem>;

  retryPending(): Promise<void>;
}

function classifyFailure(
  error: unknown,
  creating: boolean,
): QueueStatus {
  if (error instanceof SubmissionApiError) {
    if (
      error.kind === 'http' &&
      (error.status === 401 || error.status === 403)
    ) {
      return 'auth_required';
    }

    if (
      creating &&
      error.kind === 'validation'
    ) {
      return 'failed';
    }

    if (
      creating &&
      error.kind === 'http' &&
      error.status === 400
    ) {
      return 'failed';
    }
  }

  // Once creation has begun, a lost response
  // may mean the server has already published.
  if (creating) {
    return 'outcome_unknown';
  }

  return 'failed';
}

function statusMessage(status: QueueStatus): string {
  switch (status) {
    case 'auth_required':
      return 'Sign in or check your account before retrying.';

    case 'outcome_unknown':
      return 'Publication could not be confirmed. Check your submissions before trying again.';

    default:
      return 'Submission could not be sent. Your saved information has been retained.';
  }
}

function canRetry(status: QueueStatus): boolean {
  return (
    status === 'queued' ||
    status === 'failed' ||
    status === 'auth_required'
  );
}

/**
 * Create an account-scoped submission queue.
 *
 * Keep one controller per active account.
 * Do not share it across account changes.
 */
export function createSubmissionQueue(
  ownerId: string,
  storage: SubmissionQueueStorage,
  api: SubmissionApi,
  options: {
    allowMock?: boolean;
  } = {},
): SubmissionQueue {
  if (
    api.mode !== 'live' &&
    !(__DEV__ && options.allowMock)
  ) {
    throw new Error(
      'A live submission API is required.',
    );
  }

  // Prevent simultaneous delivery attempts
  // within this controller.
  const active = new Map<
    string,
    Promise<SubmissionQueueItem>
  >();

  async function transition(
    item: SubmissionQueueItem,
    status: QueueStatus,
    changes: Partial<
      Pick<
        SubmissionQueueItem,
        'attempts' |
        'lastError' |
        'serverSubmission'
      >
    > = {},
  ): Promise<SubmissionQueueItem> {
    const next: SubmissionQueueItem = {
      ...item,
      ...changes,
      status,
      updatedAt: new Date().toISOString(),
    };

    await storage.update(next);

    return next;
  }

  async function restore():
    Promise<SubmissionQueueItem[]> {
    const items = await storage.list(ownerId);
    const restored: SubmissionQueueItem[] = [];

    for (const item of items) {
      if (active.has(item.id)) {
        restored.push(item);
        continue;
      }

      if (item.status === 'submitting') {
        // The application may have closed after
        // sending the final creation request.
        restored.push(
          await transition(
            item,
            'outcome_unknown',
            {
              lastError:
                statusMessage('outcome_unknown'),
            },
          ),
        );
      } else if (item.status === 'uploading') {
        // A fresh presign and upload may be
        // attempted safely.
        restored.push(
          await transition(
            item,
            'queued',
            {
              lastError: undefined,
            },
          ),
        );
      } else {
        restored.push(item);
      }
    }

    return restored;
  }

  async function deliver(
    id: string,
  ): Promise<SubmissionQueueItem> {
    const items = await storage.list(ownerId);

    let item = items.find(
      (entry) => entry.id === id,
    );

    if (!item) {
      throw new Error(
        'Saved submission could not be found.',
      );
    }

    if (!canRetry(item.status)) {
      return item;
    }

    let creating = false;

    item = await transition(
      item,
      'uploading',
      {
        attempts: item.attempts + 1,
        lastError: undefined,
      },
    );

    try {
      const requestedAt = Date.now();

      const authorisation =
        await api.presignPhoto(
          item.photo.metadata,
        );

      // Use a conservative authorisation
      // expiry calculated from request start.
      const expiresAt =
        requestedAt +
        authorisation.expires_in * 1000;

      if (Date.now() + 30_000 >= expiresAt) {
        throw new Error(
          'Photograph authorisation expired.',
        );
      }

      await api.uploadPhoto(
        authorisation,
        item.photo,
      );

      // Persist before dispatching the POST.
      item = await transition(
        item,
        'submitting',
      );

      creating = true;

      const response =
        await api.createSubmission({
          ...item.payload,
          photo_key: authorisation.photo_key,
        });

      return await transition(
        item,
        'published',
        {
          serverSubmission: response,
          lastError: undefined,
        },
      );
    } catch (error) {
      const status = classifyFailure(
        error,
        creating,
      );

      return transition(
        item,
        status,
        {
          lastError: statusMessage(status),
        },
      );
    }
  }

  function retry(
    id: string,
  ): Promise<SubmissionQueueItem> {
    const existing = active.get(id);

    if (existing) {
      return existing;
    }

    const operation = deliver(id).finally(() => {
      active.delete(id);
    });

    active.set(id, operation);

    return operation;
  }

  return {
    async save(input) {
      if (input.ownerId !== ownerId) {
        throw new Error(
          'Submission account does not match.',
        );
      }

      return storage.saveNew(input);
    },

    restore,

    retry,

    async retryPending() {
      const items = await restore();

      // Process sequentially to limit network
      // and photograph transfer load.
      for (const item of items) {
        if (
          item.status === 'queued' ||
          item.status === 'failed'
        ) {
          await retry(item.id);
        }
      }
    },
  };
}
