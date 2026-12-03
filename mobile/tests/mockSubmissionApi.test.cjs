
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createMockSubmissionApi,
} = require(
  '../.submission-test-build/mobile/src/api/mockSubmissionApi.js'
);

const {
  MOCK_PLANTS,
  MOCK_PHOTO_PRESIGN_REQUEST,
  MOCK_EXISTING_PLANT_REQUEST,
  MOCK_NEW_PLANT_REQUEST,
} = require(
  '../.submission-test-build/mocks/submissions.js'
);

const {
  MAX_UPLOAD_BYTES,
} = require(
  '../.submission-test-build/shared/constants.js'
);

const {
  isValidUuidV4,
} = require(
  '../.submission-test-build/mobile/src/utils/submissionValidation.js'
);

function makePhoto(overrides = {}) {
  return {
    uri: 'file:///mock/photo.jpg',
    metadata: {
      ...MOCK_PHOTO_PRESIGN_REQUEST,
    },
    ...overrides,
  };
}

async function prepareUpload(api) {
  const photo = makePhoto();

  const authorisation = await api.presignPhoto(
    photo.metadata
  );

  return { photo, authorisation };
}

async function uploadPhoto(api) {
  const prepared = await prepareUpload(api);

  await api.uploadPhoto(
    prepared.authorisation,
    prepared.photo
  );

  return prepared.authorisation;
}

function existingRequest(photoKey) {
  return {
    ...MOCK_EXISTING_PLANT_REQUEST,
    photo_key: photoKey,
  };
}

function newRequest(photoKey) {
  return {
    ...MOCK_NEW_PLANT_REQUEST,
    photo_key: photoKey,
  };
}

function cancelledOptions() {
  const controller = new AbortController();
  controller.abort();

  return { signal: controller.signal };
}

// --------------------------------------------------
// Service mode: 1 test
// --------------------------------------------------

test('Identifies itself as a mock service', () => {
  const api = createMockSubmissionApi();

  assert.equal(api.mode, 'mock');
});

// --------------------------------------------------
// Plant search: 6 tests
// --------------------------------------------------

test('Finds a plant by common name', async () => {
  const api = createMockSubmissionApi();

  const results = await api.searchPlants('wattle');

  assert.equal(results.length, 1);
  assert.equal(results[0].common_name, 'Golden Wattle');
});

test('Finds a plant by scientific name', async () => {
  const api = createMockSubmissionApi();

  const results = await api.searchPlants('Acacia');

  assert.equal(results.length, 1);
  assert.equal(
    results[0].scientific_name,
    'Acacia pycnantha'
  );
});

test('Search ignores case and surrounding spaces', async () => {
  const api = createMockSubmissionApi();

  const results = await api.searchPlants('  WATTLE  ');

  assert.equal(results.length, 1);
  assert.equal(results[0].id, MOCK_PLANTS[0].id);
});

test('Unknown plant search returns no results', async () => {
  const api = createMockSubmissionApi();

  assert.deepEqual(
    await api.searchPlants('unknown-test-plant'),
    []
  );
});

test('Rejects a search shorter than two characters', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.searchPlants('a'),
    /at least two characters/
  );
});

test('Search results cannot mutate internal plant records', async () => {
  const api = createMockSubmissionApi();

  const first = await api.searchPlants('wattle');
  first[0].common_name = 'Modified';

  const second = await api.searchPlants('wattle');

  assert.equal(second[0].common_name, 'Golden Wattle');
});

// --------------------------------------------------
// Photograph authorisation: 5 tests
// --------------------------------------------------

test('Authorises a valid JPEG photograph', async () => {
  const api = createMockSubmissionApi();

  const response = await api.presignPhoto(
    MOCK_PHOTO_PRESIGN_REQUEST
  );

  assert.equal(response.method, 'PUT');
  assert.equal(response.expires_in, 300);
  assert.equal(
    response.headers['Content-Type'],
    'image/jpeg'
  );

  assert.ok(response.photo_key);
  assert.equal(
    new URL(response.upload_url).hostname,
    'storage.example.invalid'
  );
});

test('Preserves the requested PNG content type', async () => {
  const api = createMockSubmissionApi();

  const response = await api.presignPhoto({
    content_type: 'image/png',
    size_bytes: 1024,
  });

  assert.equal(
    response.headers['Content-Type'],
    'image/png'
  );
});

test('Issues a different key for each authorisation', async () => {
  const api = createMockSubmissionApi();

  const first = await api.presignPhoto(
    MOCK_PHOTO_PRESIGN_REQUEST
  );

  const second = await api.presignPhoto(
    MOCK_PHOTO_PRESIGN_REQUEST
  );

  assert.notEqual(first.photo_key, second.photo_key);
  assert.notEqual(first.upload_url, second.upload_url);
});

test('Rejects oversized photograph authorisation', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.presignPhoto({
      content_type: 'image/jpeg',
      size_bytes: MAX_UPLOAD_BYTES + 1,
    }),
    /10 MiB/
  );
});

test('Rejects unsupported photograph authorisation', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.presignPhoto({
      content_type: 'image/gif',
      size_bytes: 1024,
    }),
    /JPEG, PNG or HEIC/
  );
});

// --------------------------------------------------
// Photograph transfer: 8 tests
// --------------------------------------------------

test('Accepts an authorised photograph transfer', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  assert.equal(
    await api.uploadPhoto(authorisation, photo),
    undefined
  );
});

test('Rejects an unknown photograph key', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      {
        ...authorisation,
        photo_key: 'unknown-key',
      },
      photo
    ),
    /authorisation not found/
  );
});

test('Rejects a modified upload URL', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      {
        ...authorisation,
        upload_url: 'https://wrong.example.invalid',
      },
      photo
    ),
    /Invalid mock upload authorisation/
  );
});

test('Rejects an incorrect upload method', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      {
        ...authorisation,
        method: 'POST',
      },
      photo
    ),
    /Invalid mock upload authorisation/
  );
});

test('Rejects modified upload content type', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      {
        ...authorisation,
        headers: {
          'Content-Type': 'image/png',
        },
      },
      photo
    ),
    /Invalid mock upload authorisation/
  );
});

test('Rejects mismatched photograph size', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      authorisation,
      {
        ...photo,
        metadata: {
          ...photo.metadata,
          size_bytes: photo.metadata.size_bytes + 1,
        },
      }
    ),
    /metadata does not match/
  );
});

test('Rejects an empty local photograph URI', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      authorisation,
      {
        ...photo,
        uri: '   ',
      }
    ),
    /local photograph reference/
  );
});

test('Rejects expired upload authorisation', async (t) => {
  const api = createMockSubmissionApi();

  const initialTime = Date.now();

  const clock = t.mock.method(
    Date,
    'now',
    () => initialTime
  );

  const { photo, authorisation } =
    await prepareUpload(api);

  clock.mock.mockImplementation(
    () =>
      initialTime +
      authorisation.expires_in * 1000
  );

  await assert.rejects(
    api.uploadPhoto(authorisation, photo),
    /authorisation expired/
  );
});

// --------------------------------------------------
// Submission creation: 7 tests
// --------------------------------------------------

test('Rejects submission before photograph upload', async () => {
  const api = createMockSubmissionApi();

  const { authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.createSubmission(
      existingRequest(authorisation.photo_key)
    ),
    /must be uploaded first/
  );
});

test('Rejects submission with unknown photograph key', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.createSubmission(
      existingRequest('unknown-key')
    ),
    /must be uploaded first/
  );
});

test('Creates an existing plant submission', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  const response = await api.createSubmission(
    existingRequest(authorisation.photo_key)
  );

  assert.equal(response.status, 'approved');
  assert.equal(response.revision, 1);
  assert.equal(response.plant.id, MOCK_PLANTS[0].id);
  assert.equal(response.plant.common_name, 'Golden Wattle');

  assert.ok(isValidUuidV4(response.id));
  assert.ok(Number.isFinite(Date.parse(response.created_at)));
});

test('Creates and exposes a new mock plant', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  const response = await api.createSubmission(
    newRequest(authorisation.photo_key)
  );

  assert.equal(response.status, 'approved');
  assert.equal(response.plant.status, 'approved');
  assert.equal(
    response.plant.common_name,
    'Mock Test Plant'
  );

  assert.ok(isValidUuidV4(response.plant.id));

  const results = await api.searchPlants(
    'Mock Test Plant'
  );

  assert.equal(results.length, 1);
  assert.equal(results[0].id, response.plant.id);
});

test('Rejects an unknown existing plant UUID', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  await assert.rejects(
    api.createSubmission({
      ...existingRequest(authorisation.photo_key),
      plant_id: '90000000-0000-4000-8000-000000000001',
    }),
    /plant record not found/
  );
});

test('Rejects an invalid submission payload', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  await assert.rejects(
    api.createSubmission({
      ...existingRequest(authorisation.photo_key),
      lat: 100,
    }),
    /valid latitude/
  );
});

test('Repeated creation is not automatically deduplicated', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  const request = existingRequest(
    authorisation.photo_key
  );

  const first = await api.createSubmission(request);
  const second = await api.createSubmission(request);

  assert.notEqual(first.id, second.id);

  assert.equal(first.status, 'approved');
  assert.equal(second.status, 'approved');
});

// --------------------------------------------------
// Request cancellation: 4 tests
// --------------------------------------------------

test('Cancels a plant search before execution', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.searchPlants('wattle', cancelledOptions()),
    { name: 'AbortError' }
  );
});

test('Cancels photograph authorisation before execution', async () => {
  const api = createMockSubmissionApi();

  await assert.rejects(
    api.presignPhoto(
      MOCK_PHOTO_PRESIGN_REQUEST,
      cancelledOptions()
    ),
    { name: 'AbortError' }
  );
});

test('Cancelled upload does not mark photograph uploaded', async () => {
  const api = createMockSubmissionApi();

  const { photo, authorisation } =
    await prepareUpload(api);

  await assert.rejects(
    api.uploadPhoto(
      authorisation,
      photo,
      cancelledOptions()
    ),
    { name: 'AbortError' }
  );

  await assert.rejects(
    api.createSubmission(
      existingRequest(authorisation.photo_key)
    ),
    /must be uploaded first/
  );
});

test('Cancelled creation does not add a new plant', async () => {
  const api = createMockSubmissionApi();

  const authorisation = await uploadPhoto(api);

  await assert.rejects(
    api.createSubmission(
      newRequest(authorisation.photo_key),
      cancelledOptions()
    ),
    { name: 'AbortError' }
  );

  assert.deepEqual(
    await api.searchPlants('Mock Test Plant'),
    []
  );
});

// --------------------------------------------------
// Mock instance isolation: 2 tests
// --------------------------------------------------

test('New plants remain isolated to their mock instance', async () => {
  const firstApi = createMockSubmissionApi();
  const secondApi = createMockSubmissionApi();

  const authorisation = await uploadPhoto(firstApi);

  await firstApi.createSubmission(
    newRequest(authorisation.photo_key)
  );

  assert.equal(
    (await firstApi.searchPlants('Mock Test Plant')).length,
    1
  );

  assert.deepEqual(
    await secondApi.searchPlants('Mock Test Plant'),
    []
  );
});

test('Uploaded photographs are not shared between instances', async () => {
  const firstApi = createMockSubmissionApi();
  const secondApi = createMockSubmissionApi();

  const authorisation = await uploadPhoto(firstApi);

  await assert.rejects(
    secondApi.createSubmission(
      existingRequest(authorisation.photo_key)
    ),
    /must be uploaded first/
  );
});
