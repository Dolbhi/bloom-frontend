
import {
  Directory,
  File,
  Paths,
} from 'expo-file-system';

import type {
  NewQueuedSubmission,
  SubmissionQueueItem,
  SubmissionQueueStorage,
} from '../types/submissionQueue';

import {
  isValidUuidV4,
  validatePhotoPresignRequest,
  validateSubmissionCreateRequest,
} from '../utils/submissionValidation';

const QUEUE_DIRECTORY = 'bloom-submission-queue-v1';

function requireSafeId(value: string): void {
  if (!isValidUuidV4(value)) {
    throw new Error('Invalid queue identifier.');
  }
}

function ownerDirectory(ownerId: string): Directory {
  requireSafeId(ownerId);

  return new Directory(
    Paths.document,
    QUEUE_DIRECTORY,
    ownerId,
  );
}

function itemDirectory(
  ownerId: string,
  id: string,
): Directory {
  requireSafeId(id);

  return new Directory(
    ownerDirectory(ownerId),
    id,
  );
}

function photoExtension(
  contentType: string,
): string {
  switch (contentType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/heic':
      return 'heic';
    default:
      throw new Error('Unsupported photograph format.');
  }
}

function recordFile(
  directory: Directory,
): File {
  return new File(directory, 'submission.json');
}

/**
 * Use a separate temporary file and retain
 * the previous record until replacement succeeds.
 *
 * The retry controller must serialise updates
 * for each queue item.
 */
async function writeRecord(
  directory: Directory,
  item: SubmissionQueueItem,
): Promise<void> {
  const current = recordFile(directory);
  const temporary = new File(directory, 'submission.tmp');
  const backup = new File(directory, 'submission.bak');

  if (temporary.exists) {
    temporary.delete();
  }

  // Recover the previous record if a replacement
  // was interrupted.
  if (!current.exists && backup.exists) {
    await backup.move(current);
  }

  temporary.create();

  await temporary.write(JSON.stringify(item));

  if (backup.exists) {
    backup.delete();
  }

  if (current.exists) {
    await current.copy(backup);
    current.delete();
  }

  await temporary.move(
    recordFile(directory),
  );

  if (backup.exists) {
    backup.delete();
  }
}

async function readRecord(
  directory: Directory,
): Promise<SubmissionQueueItem | null> {
  const current = recordFile(directory);
  const backup = new File(directory, 'submission.bak');

  const source = current.exists
    ? current
    : backup.exists
      ? backup
      : null;

  if (!source) {
    return null;
  }

  const item = JSON.parse(
    await source.text(),
  ) as SubmissionQueueItem;

  if (
    item.schemaVersion !== 1 ||
    !isValidUuidV4(item.id) ||
    !isValidUuidV4(item.ownerId)
  ) {
    throw new Error('Invalid saved submission record.');
  }

  return item;
}

export const submissionQueueStorage:
  SubmissionQueueStorage = {
    persistent: true,

    async saveNew(input: NewQueuedSubmission) {
      requireSafeId(input.id);
      requireSafeId(input.ownerId);

      const validation =
        validatePhotoPresignRequest(
          input.photo.metadata,
        );

      if (!validation.valid) {
        throw new Error('Invalid photograph metadata.');
      }

      const payloadValidation =
        validateSubmissionCreateRequest({
          ...input.payload,
          photo_key: 'local-validation-only',
        });

      if (!payloadValidation.valid) {
        throw new Error('Invalid submission details.');
      }

      if (!input.photo.uri.startsWith('file://')) {
        throw new Error(
          'A readable local photograph is required.',
        );
      }

      const source = new File(input.photo.uri);

      if (
        !source.exists ||
        source.size !== input.photo.metadata.size_bytes
      ) {
        throw new Error(
          'The selected photograph is missing or has changed.',
        );
      }

      const directory = itemDirectory(
        input.ownerId,
        input.id,
      );

      if (directory.exists) {
        throw new Error(
          'This submission identifier already exists.',
        );
      }

      directory.create({
        intermediates: true,
      });

      try {
        const extension = photoExtension(
          input.photo.metadata.content_type,
        );

        const destination = new File(
          directory,
          `photo.${extension}`,
        );

        await source.copy(destination);

        if (
          !destination.exists ||
          destination.size !== source.size
        ) {
          throw new Error(
            'The photograph could not be saved.',
          );
        }

        const timestamp = new Date().toISOString();

        const item: SubmissionQueueItem = {
          schemaVersion: 1,
          id: input.id,
          ownerId: input.ownerId,
          payload: { ...input.payload },
          photo: {
            uri: destination.uri,
            metadata: {
              ...input.photo.metadata,
            },
          },
          status: 'queued',
          attempts: 0,
          createdAt: timestamp,
          updatedAt: timestamp,
        };

        await writeRecord(directory, item);

        return item;
      } catch {
        if (directory.exists) {
          directory.delete();
        }

        throw new Error(
          'The submission could not be saved on this device.',
        );
      }
    },

    async list(ownerId) {
      const root = ownerDirectory(ownerId);

      if (!root.exists) {
        return [];
      }

      const items: SubmissionQueueItem[] = [];

      for (const entry of root.list()) {
        if (!(entry instanceof Directory)) {
          continue;
        }

        const item = await readRecord(entry);

        if (item) {
          if (
            item.ownerId !== ownerId ||
            item.id !== entry.name
          ) {
            throw new Error(
              'Saved submission ownership mismatch.',
            );
          }

          items.push(item);
        }
      }

      return items.sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt),
      );
    },

    async update(item) {
      const directory = itemDirectory(
        item.ownerId,
        item.id,
      );

      const existing = await readRecord(directory);

      if (
        !existing ||
        existing.ownerId !== item.ownerId ||
        existing.id !== item.id
      ) {
        throw new Error(
          'Saved submission could not be found.',
        );
      }

      await writeRecord(directory, {
        ...existing,
        status: item.status,
        attempts: item.attempts,
        lastError: item.lastError,
        serverSubmission: item.serverSubmission,
        updatedAt: new Date().toISOString(),
      });
    },
  };
