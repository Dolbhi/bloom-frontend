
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
  config: PhotoTransferConfig,
): SubmissionPhotoTransfer {
  return {
    async upload(authorisation, photo) {
      let destination: URL;
      try {
        destination = new URL(authorisation.upload_url);
      } catch {
        throw new Error('Invalid photograph upload destination.');
      }
      if (
        destination.protocol !== 'https:' &&
        !(config.allowDevelopmentHttp && destination.protocol === 'http:' && __DEV__)
      ) {
        throw new Error('An authorised HTTPS upload destination is required.');
      }
      if (config.allowedOrigins.length > 0 && !config.allowedOrigins.includes(destination.origin)) {
        throw new Error('Photograph upload destination is not authorised.');
      }
      const source = await fetch(photo.uri);
      const body = await source.blob();
      const response = await fetch(authorisation.upload_url, {
        method: 'PUT',
        headers: authorisation.headers,
        body,
      });
      if (!response.ok) {
        throw new Error(`Photograph upload failed (${response.status}).`);
      }
    },
  };
}
