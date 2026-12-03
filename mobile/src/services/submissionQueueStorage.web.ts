
import type {
  SubmissionQueueStorage,
} from '../types/submissionQueue';

/**
 * Browser offline persistence is deferred.
 *
 * Do not silently substitute temporary memory
 * storage for durable submission storage.
 */
export const submissionQueueStorage:
  SubmissionQueueStorage = {
    persistent: false,

    async saveNew() {
      throw new Error(
        'Offline submission storage is not yet available on web.',
      );
    },

    async list() {
      return [];
    },

    async update() {
      throw new Error(
        'Offline submission storage is not yet available on web.',
      );
    },
  };
