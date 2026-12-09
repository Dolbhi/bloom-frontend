
/**
 * Plant submission API types.
 *
 * Target: CONTRACT.md v0.2.0, Section 4.
 *
 * These types describe the target contract, not the legacy
 * integer-ID responses currently returned by backend main.
 */

export type SubmissionId = string;
export type SubmissionPlantId = string;

export type SubmissionStatus =
  | 'approved'
  | 'changes_requested'
  | 'rejected'
  | 'removed';

export type PhotoContentType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/heic';

/**
 * Request authorisation to upload one photograph.
 */
export interface PhotoPresignRequest {
  content_type: PhotoContentType;
  size_bytes: number;
}

/**
 * Authorised photograph transfer information.
 */
export interface PhotoPresignResponse {
  upload_url: string;
  photo_key: string;
  expires_in: number;
  method: 'PUT';
  headers: {
    'Content-Type': string;
  };
}

/**
 * Plant search result returned by GET /plants/search/.
 */
export interface SubmissionPlantSearchResult {
  id: SubmissionPlantId;
  common_name: string;
  scientific_name: string | null;
  status: string;
}

/**
 * Fields required for either submission creation path.
 *
 * CONTRACT.md 4.3: `lat`/`lng` are required unless `specimen_id`
 * is supplied, in which case they default to the specimen's anchor.
 */
export interface SubmissionCreateFields {
  photo_key: string;
  lat?: number;
  lng?: number;
  observed_at?: string;
  bloom_start: string;
  bloom_end: string;
  description?: string;
}

/**
 * A sighting of an existing plant.
 */
export type ExistingPlantSubmissionRequest =
  SubmissionCreateFields & {
    plant_id: SubmissionPlantId;
    specimen_id?: string;
    new_plant_name?: never;
  };

/**
 * A sighting introducing a new plant.
 */
export type NewPlantSubmissionRequest =
  SubmissionCreateFields & {
    new_plant_name: string;
    plant_id?: never;
    specimen_id?: never;
  };

/**
 * A sighting of a specimen the user tapped on the map.
 *
 * The plant is derived from the specimen; an optional `plant_id`
 * must match and `new_plant_name` is not permitted.
 */
export type SpecimenSubmissionRequest =
  SubmissionCreateFields & {
    specimen_id: string;
    plant_id?: SubmissionPlantId;
    new_plant_name?: never;
  };

/**
 * Exactly one plant identification method is permitted.
 */
export type SubmissionCreateRequest =
  | ExistingPlantSubmissionRequest
  | NewPlantSubmissionRequest
  | SpecimenSubmissionRequest;

/**
 * Plant summary returned after submission creation.
 */
export interface SubmissionPlantSummary {
  id: SubmissionPlantId;
  common_name: string;
  status: string;
}

/**
 * Photo summary returned with a submission.
 */
export interface SubmissionPhotoSummary {
  id: string;
  photo_url: string;
  thumbnail_url: string;
  created_at: string;
}

/**
 * Successful submission creation response.
 */
export interface SubmissionCreateResponse {
  id: SubmissionId;
  status: SubmissionStatus;
  revision: number;
  plant: SubmissionPlantSummary;
  specimen_id?: string;
  observed_at?: string;
  photos?: SubmissionPhotoSummary[];
  grouped?: boolean;
  message?: string | null;
  created_at: string;
}
