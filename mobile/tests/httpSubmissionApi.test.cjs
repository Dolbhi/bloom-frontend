
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createHttpSubmissionApi,
  SubmissionApiError,
} = require(
  '../.submission-test-build/mobile/src/api/httpSubmissionApi.js'
);

const {
  MOCK_PLANTS,
  MOCK_PHOTO_PRESIGN_REQUEST,
  MOCK_PHOTO_PRESIGN_RESPONSE,
  MOCK_EXISTING_PLANT_REQUEST,
  MOCK_NEW_PLANT_REQUEST,
  MOCK_SUBMISSION_RESPONSE,
} = require(
  '../.submission-test-build/mocks/submissions.js'
);

const {
  MAX_UPLOAD_BYTES,
} = require(
  '../.submission-test-build/shared/constants.js'
);

/**
 * Creates an isolated HTTP service test harness.
 *
 * No fetch calls, authentication tokens, real files
 * or external network requests are involved.
 */
function harness({
  status = 200,
  body = null,
  requestError,
  uploadError,
} = {}) {
  const requests = [];
  const uploads = [];

  const client = {
    async request(configuration) {
      requests.push(configuration);

      if (requestError) {
        throw requestError;
      }

      return {
        status,
        body: structuredClone(body),
      };
    },
  };

  const photoTransfer = {
    async upload(authorisation, photo, options) {
      uploads.push({
        authorisation,
        photo,
        options,
      });

      if (uploadError) {
        throw uploadError;
      }
    },
  };

  return {
    api: createHttpSubmissionApi(
      client,
      photoTransfer
    ),
    requests,
    uploads,
  };
}

function makePhoto(overrides = {}) {
  return {
    uri: 'file:///test/photo.jpg',
    metadata: {
      ...MOCK_PHOTO_PRESIGN_REQUEST,
    },
    ...overrides,
  };
}

function cancelledOptions() {
  const controller = new AbortController();
  controller.abort();

  return { signal: controller.signal };
}

async function expectApiError(
  promise,
  operation,
  kind,
  status
) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof SubmissionApiError);

    assert.equal(error.name, 'SubmissionApiError');
    assert.equal(error.operation, operation);
    assert.equal(error.kind, kind);
    assert.equal(error.status, status);

    return true;
  });
}

// --------------------------------------------------
// Service mode: 1 test
// --------------------------------------------------

test('Identifies itself as a live HTTP service', () => {
  const { api } = harness();

  assert.equal(api.mode, 'live');
});

// --------------------------------------------------
// Plant search: 8 tests
// --------------------------------------------------

test('Search uses the correct GET endpoint', async () => {
  const { api, requests } = harness({
    body: MOCK_PLANTS,
  });

  const result = await api.searchPlants('wattle');

  assert.deepEqual(result, MOCK_PLANTS);

  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'GET');
  assert.equal(
    requests[0].path,
    '/plants/search/?q=wattle'
  );
  assert.equal(requests[0].auth, 'optional');
  assert.equal(requests[0].body, undefined);
});

test('Search trims and encodes special characters', async () => {
  const { api, requests } = harness({
    body: [],
  });

  await api.searchPlants('  pink & white  ');

  assert.equal(
    requests[0].path,
    '/plants/search/?q=pink%20%26%20white'
  );
});

test('Search accepts an empty results array', async () => {
  const { api } = harness({
    body: [],
  });

  assert.deepEqual(
    await api.searchPlants('unknown'),
    []
  );
});

test('Short search never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.searchPlants('a'),
    'search',
    'validation'
  );

  assert.equal(requests.length, 0);
});

test('Search rejects a non-array response', async () => {
  const { api } = harness({
    body: { results: MOCK_PLANTS },
  });

  await expectApiError(
    api.searchPlants('wattle'),
    'search',
    'protocol'
  );
});

test('Search rejects legacy integer plant IDs', async () => {
  const { api } = harness({
    body: [
      {
        ...MOCK_PLANTS[0],
        id: 1,
      },
    ],
  });

  await expectApiError(
    api.searchPlants('wattle'),
    'search',
    'protocol'
  );
});

test('Search rejects missing plant names', async () => {
  const { api } = harness({
    body: [
      {
        ...MOCK_PLANTS[0],
        common_name: '',
      },
    ],
  });

  await expectApiError(
    api.searchPlants('wattle'),
    'search',
    'protocol'
  );
});

test('Search rejects more than ten results', async () => {
  const { api } = harness({
    body: Array.from(
      { length: 11 },
      () => ({ ...MOCK_PLANTS[0] })
    ),
  });

  await expectApiError(
    api.searchPlants('wattle'),
    'search',
    'protocol'
  );
});

// --------------------------------------------------
// Photograph authorisation: 8 tests
// --------------------------------------------------

test('Presign uses authenticated POST with metadata', async () => {
  const { api, requests } = harness({
    status: 201,
    body: MOCK_PHOTO_PRESIGN_RESPONSE,
  });

  const result = await api.presignPhoto(
    MOCK_PHOTO_PRESIGN_REQUEST
  );

  assert.deepEqual(
    result,
    MOCK_PHOTO_PRESIGN_RESPONSE
  );

  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].auth, 'required');

  assert.equal(
    requests[0].path,
    '/uploads/presign/'
  );

  assert.deepEqual(
    requests[0].body,
    MOCK_PHOTO_PRESIGN_REQUEST
  );
});

test('Invalid photo metadata never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.presignPhoto({
      content_type: 'image/jpeg',
      size_bytes: MAX_UPLOAD_BYTES + 1,
    }),
    'presign',
    'validation'
  );

  assert.equal(requests.length, 0);
});

test('Presign rejects the legacy HTTP 200 status', async () => {
  const { api } = harness({
    status: 200,
    body: MOCK_PHOTO_PRESIGN_RESPONSE,
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'http',
    200
  );
});

test('Presign rejects an empty photo key', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_PHOTO_PRESIGN_RESPONSE,
      photo_key: '',
    },
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'protocol'
  );
});

test('Presign rejects a non-HTTP upload URL', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_PHOTO_PRESIGN_RESPONSE,
      upload_url: 'file:///test/photo.jpg',
    },
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'protocol'
  );
});

test('Presign rejects an invalid upload method', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_PHOTO_PRESIGN_RESPONSE,
      method: 'POST',
    },
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'protocol'
  );
});

test('Presign rejects an invalid expiry duration', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_PHOTO_PRESIGN_RESPONSE,
      expires_in: 0,
    },
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'protocol'
  );
});

test('Presign rejects mismatched content type', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_PHOTO_PRESIGN_RESPONSE,
      headers: {
        'Content-Type': 'image/png',
      },
    },
  });

  await expectApiError(
    api.presignPhoto(MOCK_PHOTO_PRESIGN_REQUEST),
    'presign',
    'protocol'
  );
});

// --------------------------------------------------
// Photograph transfer: 5 tests
// --------------------------------------------------

test('Upload delegates to the separate photo adapter', async () => {
  const { api, requests, uploads } = harness();

  const photo = makePhoto();

  await api.uploadPhoto(
    MOCK_PHOTO_PRESIGN_RESPONSE,
    photo
  );

  assert.equal(requests.length, 0);
  assert.equal(uploads.length, 1);

  assert.deepEqual(
    uploads[0].authorisation,
    MOCK_PHOTO_PRESIGN_RESPONSE
  );

  assert.deepEqual(uploads[0].photo, photo);
});

test('Upload rejects an empty URI before transfer', async () => {
  const { api, uploads } = harness();

  await expectApiError(
    api.uploadPhoto(
      MOCK_PHOTO_PRESIGN_RESPONSE,
      makePhoto({ uri: '   ' })
    ),
    'upload',
    'validation'
  );

  assert.equal(uploads.length, 0);
});

test('Upload rejects invalid photo metadata', async () => {
  const { api, uploads } = harness();

  await expectApiError(
    api.uploadPhoto(
      MOCK_PHOTO_PRESIGN_RESPONSE,
      makePhoto({
        metadata: {
          content_type: 'image/jpeg',
          size_bytes: 0,
        },
      })
    ),
    'upload',
    'validation'
  );

  assert.equal(uploads.length, 0);
});

test('Upload rejects invalid authorisation', async () => {
  const { api, uploads } = harness();

  await expectApiError(
    api.uploadPhoto(
      {
        ...MOCK_PHOTO_PRESIGN_RESPONSE,
        method: 'POST',
      },
      makePhoto()
    ),
    'upload',
    'protocol'
  );

  assert.equal(uploads.length, 0);
});

test('Upload propagates cancellation signal to adapter', async () => {
  const { api, uploads } = harness();

  const controller = new AbortController();

  await api.uploadPhoto(
    MOCK_PHOTO_PRESIGN_RESPONSE,
    makePhoto(),
    { signal: controller.signal }
  );

  assert.equal(
    uploads[0].options.signal,
    controller.signal
  );
});

// --------------------------------------------------
// Submission creation: 8 tests
// --------------------------------------------------

test('Creates submission using authenticated POST', async () => {
  const { api, requests } = harness({
    status: 201,
    body: MOCK_SUBMISSION_RESPONSE,
  });

  const result = await api.createSubmission(
    MOCK_EXISTING_PLANT_REQUEST
  );

  assert.deepEqual(
    result,
    MOCK_SUBMISSION_RESPONSE
  );

  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].auth, 'required');

  assert.equal(
    requests[0].path,
    '/submissions/'
  );

  assert.deepEqual(
    requests[0].body,
    MOCK_EXISTING_PLANT_REQUEST
  );
});

test('Trims a new plant name before transmission', async () => {
  const { api, requests } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      plant: {
        id: '30000000-0000-4000-8000-000000000001',
        common_name: 'Mock Test Plant',
        status: 'approved',
      },
    },
  });

  const payload = {
    ...MOCK_NEW_PLANT_REQUEST,
    new_plant_name: '  Mock Test Plant  ',
  };

  await api.createSubmission(payload);

  assert.equal(
    requests[0].body.new_plant_name,
    'Mock Test Plant'
  );

  assert.equal(
    payload.new_plant_name,
    '  Mock Test Plant  '
  );
});

test('Invalid submission never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.createSubmission({
      ...MOCK_EXISTING_PLANT_REQUEST,
      lat: 100,
    }),
    'create',
    'validation'
  );

  assert.equal(requests.length, 0);
});

test('Creation rejects a legacy integer submission ID', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      id: 123,
    },
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'protocol'
  );
});

test('Creation rejects a legacy integer plant ID', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      plant: {
        ...MOCK_SUBMISSION_RESPONSE.plant,
        id: 1,
      },
    },
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'protocol'
  );
});

test('Creation rejects an unexpected publication status', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      status: 'pending',
    },
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'protocol'
  );
});

test('Creation rejects an invalid revision', async () => {
  const { api } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      revision: 0,
    },
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'protocol'
  );
});

test('Malformed success response does not trigger replay', async () => {
  const { api, requests } = harness({
    status: 201,
    body: {
      ...MOCK_SUBMISSION_RESPONSE,
      created_at: 'invalid-timestamp',
    },
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'protocol'
  );

  assert.equal(requests.length, 1);
});

// --------------------------------------------------
// HTTP status handling: 5 tests
// --------------------------------------------------

for (const status of [400, 401, 403, 429, 500]) {
  test(`Creation preserves HTTP ${status} without retry`, async () => {
    const { api, requests } = harness({
      status,
      body: {
        detail: 'Synthetic server error',
      },
    });

    await expectApiError(
      api.createSubmission(
        MOCK_EXISTING_PLANT_REQUEST
      ),
      'create',
      'http',
      status
    );

    assert.equal(requests.length, 1);
  });
}

// --------------------------------------------------
// Transport failures: 3 tests
// --------------------------------------------------

test('Search classifies transport failure', async () => {
  const { api, requests } = harness({
    requestError: new Error('Simulated network failure'),
  });

  await expectApiError(
    api.searchPlants('wattle'),
    'search',
    'transport'
  );

  assert.equal(requests.length, 1);
});

test('Creation transport failure does not replay POST', async () => {
  const { api, requests } = harness({
    requestError: new Error('Response lost'),
  });

  await expectApiError(
    api.createSubmission(MOCK_EXISTING_PLANT_REQUEST),
    'create',
    'transport'
  );

  assert.equal(requests.length, 1);
});

test('Upload classifies adapter failure', async () => {
  const { api, uploads } = harness({
    uploadError: new Error('Simulated upload failure'),
  });

  await expectApiError(
    api.uploadPhoto(
      MOCK_PHOTO_PRESIGN_RESPONSE,
      makePhoto()
    ),
    'upload',
    'transport'
  );

  assert.equal(uploads.length, 1);
});

// --------------------------------------------------
// Cancellation: 4 tests
// --------------------------------------------------

test('Cancelled search never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.searchPlants('wattle', cancelledOptions()),
    'search',
    'cancelled'
  );

  assert.equal(requests.length, 0);
});

test('Cancelled presign never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.presignPhoto(
      MOCK_PHOTO_PRESIGN_REQUEST,
      cancelledOptions()
    ),
    'presign',
    'cancelled'
  );

  assert.equal(requests.length, 0);
});

test('Cancelled upload never reaches adapter', async () => {
  const { api, uploads } = harness();

  await expectApiError(
    api.uploadPhoto(
      MOCK_PHOTO_PRESIGN_RESPONSE,
      makePhoto(),
      cancelledOptions()
    ),
    'upload',
    'cancelled'
  );

  assert.equal(uploads.length, 0);
});

test('Cancelled creation never reaches transport', async () => {
  const { api, requests } = harness();

  await expectApiError(
    api.createSubmission(
      MOCK_EXISTING_PLANT_REQUEST,
      cancelledOptions()
    ),
    'create',
    'cancelled'
  );

  assert.equal(requests.length, 0);
});
