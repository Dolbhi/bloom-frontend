
import type {
  SubmissionPhotoTransfer,
} from './submissionApi';


// ============================================================
// Configuration
// ============================================================

export interface PhotoTransferConfig {
  allowedOrigins: readonly string[];
  allowDevelopmentHttp?: boolean;
}


// ============================================================
// Web photograph transfer
// ============================================================

export function createPhotoTransfer(
  _config: PhotoTransferConfig,
): SubmissionPhotoTransfer {
  return {
    async upload() {
      throw new Error(
        'Persistent photograph uploads are not yet available on web.',
      );
    },
  };
}
