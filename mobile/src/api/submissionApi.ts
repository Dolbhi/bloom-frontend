
import type {
  PhotoPresignRequest,
  PhotoPresignResponse,
  SubmissionCreateRequest,
  SubmissionCreateResponse,
  SubmissionPlantSearchResult,
} from '@/types/submission';

/**
 * Identifies whether a submission service communicates
 * with a real backend or uses simulated responses.
 */
export type SubmissionApiMode = 'mock' | 'live';

/**
 * A photograph prepared for transfer.
 *
 * The URI is a local reference, not a server photo key.
 * Persistent file storage and URI handling will be
 * implemented separately.
 */
export interface SubmissionPhoto {
  readonly uri: string;
  readonly metadata: Readonly<PhotoPresignRequest>;
}

/**
 * Optional cancellation for individual API operations.
 *
 * Cancellation does not guarantee that a server-side
 * operation has been reversed.
 */
export interface SubmissionRequestOptions {
  signal?: AbortSignal;
}

/**
 * Platform-independent photograph transfer interface.
 *
 * Implementations must use the authorised upload URL,
 * method and headers without forwarding Bloom JWTs
 * to external storage.
 */
export interface SubmissionPhotoTransfer {
  upload(
    authorisation: PhotoPresignResponse,
    photo: SubmissionPhoto,
    options?: SubmissionRequestOptions,
  ): Promise<void>;
}

/**
 * Contract-based submission service.
 *
 * Target: CONTRACT.md v0.2.0, Section 4.
 *
 * Network operations are intentionally separate.
 * This interface does not automatically retry
 * submission creation.
 */
export interface SubmissionApi {
  readonly mode: SubmissionApiMode;

  /**
   * Search existing plants by name.
   */
  searchPlants(
    query: string,
    options?: SubmissionRequestOptions,
  ): Promise<SubmissionPlantSearchResult[]>;

  /**
   * Request permission to upload a photograph.
   */
  presignPhoto(
    request: PhotoPresignRequest,
    options?: SubmissionRequestOptions,
  ): Promise<PhotoPresignResponse>;

  /**
   * Transfer the photograph to its authorised URL.
   *
   * A successful transfer does not mean that a
   * plant submission has been published.
   */
  uploadPhoto(
    authorisation: PhotoPresignResponse,
    photo: SubmissionPhoto,
    options?: SubmissionRequestOptions,
  ): Promise<void>;

  /**
   * Create a plant submission using an uploaded
   * photograph key.
   *
   * Callers must not automatically repeat this
   * operation after an uncertain outcome.
   */
  createSubmission(
    request: SubmissionCreateRequest,
    options?: SubmissionRequestOptions,
  ): Promise<SubmissionCreateResponse>;
}
