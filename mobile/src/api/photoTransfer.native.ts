
import { File } from 'expo-file-system';
import { fetch } from 'expo/fetch';

import type {
  SubmissionPhotoTransfer,
} from './submissionApi';

import {
  validatePhotoPresignRequest,
} from '../utils/submissionValidation';


// ============================================================
// Configuration
// ============================================================

export interface PhotoTransferConfig {
  allowedOrigins: readonly string[];
  allowDevelopmentHttp?: boolean;
}


// ============================================================
// Native photograph transfer
// ============================================================

export function createPhotoTransfer(
  config: PhotoTransferConfig,
): SubmissionPhotoTransfer {
  const allowedOrigins = new Set(
    config.allowedOrigins,
  );

  return {

    // --------------------------------------------------------
    // Upload a saved photograph
    // --------------------------------------------------------

    async upload(authorisation, photo, options) {

      // Check cancellation.
      if (options?.signal?.aborted) {
        throw new Error(
          'Photograph upload was cancelled.',
        );
      }


      // ------------------------------------------------------
      // Validate photograph metadata
      // ------------------------------------------------------

      const validation =
        validatePhotoPresignRequest(
          photo.metadata,
        );

      if (!validation.valid) {
        throw new Error(
          'Invalid photograph metadata.',
        );
      }


      // ------------------------------------------------------
      // Validate upload destination
      // ------------------------------------------------------

      let destination: URL;

      try {
        destination = new URL(
          authorisation.upload_url,
        );
      } catch {
        throw new Error(
          'Invalid photograph upload destination.',
        );
      }

      const developmentHttpAllowed =
        __DEV__ &&
        config.allowDevelopmentHttp === true &&
        destination.protocol === 'http:';

      if (
        destination.protocol !== 'https:' &&
        !developmentHttpAllowed
      ) {
        throw new Error(
          'An authorised HTTPS upload destination is required.',
        );
      }

      if (
        destination.username ||
        destination.password ||
        destination.hash
      ) {
        throw new Error(
          'Invalid photograph upload destination.',
        );
      }

      if (
        allowedOrigins.size > 0 &&
        !allowedOrigins.has(destination.origin)
      ) {
        throw new Error(
          'Photograph upload destination is not authorised.',
        );
      }


      // ------------------------------------------------------
      // Validate upload instructions
      // ------------------------------------------------------

      if (authorisation.method !== 'PUT') {
        throw new Error(
          'Unsupported photograph upload method.',
        );
      }

      const headerNames = Object.keys(
        authorisation.headers,
      );

      if (
        headerNames.length !== 1 ||
        headerNames[0] !== 'Content-Type'
      ) {
        throw new Error(
          'Unexpected photograph upload headers.',
        );
      }

      if (
        authorisation.headers['Content-Type'] !==
        photo.metadata.content_type
      ) {
        throw new Error(
          'Photograph content type does not match.',
        );
      }


      // ------------------------------------------------------
      // Verify the saved photograph
      // ------------------------------------------------------

      if (!photo.uri.startsWith('file://')) {
        throw new Error(
          'A saved local photograph is required.',
        );
      }

      const file = new File(photo.uri);

      if (!file.exists) {
        throw new Error(
          'The saved photograph could not be found.',
        );
      }

      if (
        file.size !== photo.metadata.size_bytes
      ) {
        throw new Error(
          'The saved photograph size has changed.',
        );
      }

      if (
        file.type &&
        file.type !== photo.metadata.content_type
      ) {
        throw new Error(
          'The saved photograph type has changed.',
        );
      }

      if (options?.signal?.aborted) {
        throw new Error(
          'Photograph upload was cancelled.',
        );
      }


      // ------------------------------------------------------
      // Transfer binary photograph contents
      // ------------------------------------------------------

      const response = await fetch(
        authorisation.upload_url,
        {
          method: 'PUT',

          headers: {
            'Content-Type':
              photo.metadata.content_type,
          },

          body: file,

          credentials: 'omit',

          redirect: 'error',

          signal: options?.signal,
        },
      );


      // ------------------------------------------------------
      // Confirm successful transfer
      // ------------------------------------------------------

      if (
        response.redirected ||
        !response.ok
      ) {
        throw new Error(
          'Photograph upload was unsuccessful.',
        );
      }
    },
  };
}
