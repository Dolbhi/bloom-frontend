
import type {
  SubmissionApi,
  SubmissionRequestOptions,
} from './submissionApi';

import type {
  PhotoPresignRequest,
  PhotoPresignResponse,
  SubmissionPlantSearchResult,
} from '@/types/submission';

import {
  validatePhotoPresignRequest,
  validateSubmissionCreateRequest,
} from '../utils/submissionValidation';

import {
  MOCK_PLANTS,
  MOCK_PHOTO_PRESIGN_RESPONSE,
  MOCK_SUBMISSION_RESPONSE,
} from '../../../mocks/submissions';

const MIN_SEARCH_LENGTH = 2;
const MAX_SEARCH_RESULTS = 10;

interface MockPhotoRecord {
  request: PhotoPresignRequest;
  authorisation: PhotoPresignResponse;
  expiresAt: number;
  uploaded: boolean;
}

function checkCancelled(
  options?: SubmissionRequestOptions,
): void {
  if (options?.signal?.aborted) {
    const error = new Error('Mock request cancelled.');
    error.name = 'AbortError';
    throw error;
  }
}

function mockUuid(sequence: number): string {
  return (
    '30000000-0000-4000-8000-' +
    sequence.toString(16).padStart(12, '0')
  );
}

/**
 * Create an isolated, in-memory mock submission service.
 *
 * No real network requests are performed.
 * State is not persistent across application restarts.
 */
export function createMockSubmissionApi(): SubmissionApi {
  const photos = new Map<string, MockPhotoRecord>();

  const plants: SubmissionPlantSearchResult[] =
    MOCK_PLANTS.map((plant) => ({ ...plant }));

  const specimens = new Map<
    string,
    SubmissionPlantSearchResult
  >();

  let photoSequence = 0;
  let entitySequence = 0;

  return {
    mode: 'mock',

    async searchPlants(query, options) {
      checkCancelled(options);

      const normalised = query.trim().toLowerCase();

      if (normalised.length < MIN_SEARCH_LENGTH) {
        throw new Error(
          'Enter at least two characters to search.',
        );
      }

      return plants
        .filter((plant) =>
          plant.common_name
            .toLowerCase()
            .includes(normalised) ||
          plant.scientific_name
            ?.toLowerCase()
            .includes(normalised),
        )
        .slice(0, MAX_SEARCH_RESULTS)
        .map((plant) => ({ ...plant }));
    },

    async presignPhoto(request, options) {
      checkCancelled(options);

      const validation =
        validatePhotoPresignRequest(request);

      if (!validation.valid) {
        throw new Error(
          validation.errors
            .map((error) => error.message)
            .join(' '),
        );
      }

      photoSequence += 1;

      const photoKey =
        `mock/submissions/${photoSequence}`;

      const authorisation: PhotoPresignResponse = {
        ...MOCK_PHOTO_PRESIGN_RESPONSE,
        upload_url:
          `https://storage.example.invalid/${photoKey}`,
        photo_key: photoKey,
        headers: {
          'Content-Type': request.content_type,
        },
      };

      photos.set(photoKey, {
        request: { ...request },
        authorisation: {
          ...authorisation,
          headers: { ...authorisation.headers },
        },
        expiresAt:
          Date.now() + authorisation.expires_in * 1000,
        uploaded: false,
      });

      return authorisation;
    },

    async uploadPhoto(authorisation, photo, options) {
      checkCancelled(options);

      const record = photos.get(
        authorisation.photo_key,
      );

      if (!record) {
        throw new Error(
          'Mock photograph authorisation not found.',
        );
      }

      if (Date.now() >= record.expiresAt) {
        throw new Error(
          'Mock photograph authorisation expired.',
        );
      }

      if (
        authorisation.upload_url !==
          record.authorisation.upload_url ||
        authorisation.method !== 'PUT' ||
        authorisation.headers['Content-Type'] !==
          record.request.content_type
      ) {
        throw new Error(
          'Invalid mock upload authorisation.',
        );
      }

      const validation =
        validatePhotoPresignRequest(photo.metadata);

      if (!validation.valid) {
        throw new Error(
          validation.errors
            .map((error) => error.message)
            .join(' '),
        );
      }

      if (!photo.uri.trim()) {
        throw new Error(
          'A local photograph reference is required.',
        );
      }

      if (
        photo.metadata.content_type !==
          record.request.content_type ||
        photo.metadata.size_bytes !==
          record.request.size_bytes
      ) {
        throw new Error(
          'Photograph metadata does not match authorisation.',
        );
      }

      // Simulated transfer only.
      // No local files are opened or uploaded.
      record.uploaded = true;
    },

    async createSubmission(request, options) {
      checkCancelled(options);

      const validation =
        validateSubmissionCreateRequest(request);

      if (!validation.valid) {
        throw new Error(
          validation.errors
            .map((error) => error.message)
            .join(' '),
        );
      }

      const photo = photos.get(request.photo_key);

      if (!photo?.uploaded) {
        throw new Error(
          'The mock photograph must be uploaded first.',
        );
      }

      let plant: SubmissionPlantSearchResult;
      let specimenId: string;

      if (request.specimen_id !== undefined) {
        const knownSpecimen = specimens.get(
          request.specimen_id,
        );

        if (knownSpecimen) {
          plant = knownSpecimen;
        } else if (request.plant_id !== undefined) {
          const existingPlant = plants.find(
            (item) => item.id === request.plant_id,
          );

          if (!existingPlant) {
            throw new Error(
              'Mock plant record not found.',
            );
          }

          plant = existingPlant;
          specimens.set(request.specimen_id, plant);
        } else {
          throw new Error(
            'Mock specimen record not found.',
          );
        }

        specimenId = request.specimen_id;
      } else {
        if (request.plant_id !== undefined) {
          const existingPlant = plants.find(
            (item) => item.id === request.plant_id,
          );

          if (!existingPlant) {
            throw new Error(
              'Mock plant record not found.',
            );
          }

          plant = existingPlant;
        } else {
          entitySequence += 1;

          plant = {
            id: mockUuid(entitySequence),
            common_name: request.new_plant_name.trim(),
            scientific_name: null,
            status: 'approved',
          };

          plants.push(plant);
        }

        entitySequence += 1;
        specimenId = mockUuid(entitySequence);
        specimens.set(specimenId, plant);
      }

      entitySequence += 1;

      return {
        ...MOCK_SUBMISSION_RESPONSE,
        id: mockUuid(entitySequence),
        specimen_id: specimenId,
        observed_at:
          request.observed_at ??
          MOCK_SUBMISSION_RESPONSE.observed_at,
        plant: {
          id: plant.id,
          common_name: plant.common_name,
          status: plant.status,
        },
      };
    },
  };
}
