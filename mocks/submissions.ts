
import type {
  PhotoPresignRequest,
  PhotoPresignResponse,
  SubmissionCreateRequest,
  SubmissionCreateResponse,
  SubmissionPlantSearchResult,
} from '../mobile/src/types/submission';

/**
 * Mock fixtures for CONTRACT.md v0.8.0, Section 4.
 *
 * These fixtures contain synthetic data.
 * They must never be treated as live backend records.
 */

export const MOCK_PLANTS: readonly SubmissionPlantSearchResult[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    common_name: 'Golden Wattle',
    scientific_name: 'Acacia pycnantha',
    status: 'approved',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    common_name: 'Common Heath',
    scientific_name: 'Epacris impressa',
    status: 'approved',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    common_name: 'Jacaranda',
    scientific_name: 'Jacaranda mimosifolia',
    status: 'approved',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    common_name: 'Common Lilac',
    scientific_name: 'Syringa vulgaris',
    status: 'approved',
  },
];

export const MOCK_PHOTO_PRESIGN_REQUEST: PhotoPresignRequest = {
  content_type: 'image/jpeg',
  size_bytes: 1_843_021,
};

export const MOCK_PHOTO_PRESIGN_RESPONSE: PhotoPresignResponse = {
  upload_url: 'https://storage.example.invalid/mock/photo.jpg',
  photo_key: 'mock/submissions/photo.jpg',
  expires_in: 300,
  method: 'PUT',
  headers: {
    'Content-Type': 'image/jpeg',
  },
};

export const MOCK_EXISTING_PLANT_REQUEST: SubmissionCreateRequest = {
  plant_id: MOCK_PLANTS[0].id,
  photo_key: MOCK_PHOTO_PRESIGN_RESPONSE.photo_key,
  lat: -37.8136,
  lng: 144.9631,
  observed_at: '2026-08-14T03:20:00Z',
  bloom_start: '2026-08-01',
  bloom_end: '2026-09-30',
  description: 'Mock flowering sighting for development.',
};

export const MOCK_NEW_PLANT_REQUEST: SubmissionCreateRequest = {
  new_plant_name: 'Mock Test Plant',
  photo_key: MOCK_PHOTO_PRESIGN_RESPONSE.photo_key,
  lat: -37.8136,
  lng: 144.9631,
  observed_at: '2026-12-01T03:20:00Z',
  bloom_start: '2026-12-01',
  bloom_end: '2027-02-28',
  description: 'Synthetic cross-year flowering period.',
};

export const MOCK_SUBMISSION_RESPONSE: SubmissionCreateResponse = {
  id: '20000000-0000-4000-8000-000000000001',
  status: 'approved',
  revision: 1,
  plant: {
    id: MOCK_PLANTS[0].id,
    common_name: MOCK_PLANTS[0].common_name,
    status: 'approved',
  },
  specimen_id: '40000000-0000-4000-8000-000000000001',
  observed_at: '2026-08-14T03:20:00Z',
  created_at: '2026-12-03T05:00:00Z',
};
