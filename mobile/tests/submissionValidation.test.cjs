
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  validatePhotoPresignRequest,
  validateSubmissionCreateRequest,
  parseCalendarDate,
} = require(
  '../.submission-test-build/mobile/src/utils/submissionValidation.js'
);

const {
  MAX_UPLOAD_BYTES,
  PLANT_NAME_MIN,
  PLANT_NAME_MAX,
  DESCRIPTION_MAX,
} = require(
  '../.submission-test-build/shared/constants.js'
);

const VALID_UUID =
  '8f1c2a4e-6b7d-4e9a-9d3c-2f5b8a1e7c10';

function photo(overrides = {}) {
  return {
    content_type: 'image/jpeg',
    size_bytes: 1024,
    ...overrides,
  };
}

function submission(overrides = {}) {
  return {
    new_plant_name: 'Golden Wattle',
    photo_key: 'test/photo.jpg',
    lat: -37.8136,
    lng: 144.9631,
    bloom_start: '2026-08-01',
    bloom_end: '2026-09-30',
    ...overrides,
  };
}

function expectValid(result) {
  assert.equal(
    result.valid,
    true,
    JSON.stringify(result.errors)
  );

  assert.deepEqual(result.errors, []);
}

function expectInvalid(result, field) {
  assert.equal(result.valid, false);

  assert.ok(
    result.errors.some((error) => error.field === field),
    `Expected validation error for ${field}: ` +
      JSON.stringify(result.errors)
  );
}

// --------------------------------------------------
// Photograph formats: 4 tests
// --------------------------------------------------

for (const content_type of [
  'image/jpeg',
  'image/png',
  'image/heic',
]) {
  test(`Accepts ${content_type}`, () => {
    expectValid(
      validatePhotoPresignRequest(photo({ content_type }))
    );
  });
}

test('Rejects unsupported photograph format', () => {
  expectInvalid(
    validatePhotoPresignRequest(
      photo({ content_type: 'image/gif' })
    ),
    'content_type'
  );
});

// --------------------------------------------------
// Photograph sizes: 7 tests
// --------------------------------------------------

const photoSizes = [
  ['zero', 0, false],
  ['negative', -1, false],
  ['fractional', 1.5, false],
  ['valid', 1024, true],
  ['maximum', MAX_UPLOAD_BYTES, true],
  ['oversized', MAX_UPLOAD_BYTES + 1, false],
  ['non-finite', Infinity, false],
];

for (const [label, size_bytes, valid] of photoSizes) {
  test(`Photograph size: ${label}`, () => {
    const result = validatePhotoPresignRequest(
      photo({ size_bytes })
    );

    if (valid) {
      expectValid(result);
    } else {
      expectInvalid(result, 'size_bytes');
    }
  });
}

// --------------------------------------------------
// Plant identification: 5 tests
// --------------------------------------------------

test('Accepts existing plant UUID', () => {
  expectValid(
    validateSubmissionCreateRequest(
      submission({
        new_plant_name: undefined,
        plant_id: VALID_UUID,
      })
    )
  );
});

test('Rejects invalid existing plant UUID', () => {
  expectInvalid(
    validateSubmissionCreateRequest(
      submission({
        new_plant_name: undefined,
        plant_id: '123',
      })
    ),
    'plant_id'
  );
});

test('Accepts new plant identification', () => {
  expectValid(
    validateSubmissionCreateRequest(submission())
  );
});

test('Rejects both identification methods', () => {
  expectInvalid(
    validateSubmissionCreateRequest(
      submission({ plant_id: VALID_UUID })
    ),
    'plant_id'
  );
});

test('Rejects missing plant identification', () => {
  expectInvalid(
    validateSubmissionCreateRequest(
      submission({ new_plant_name: undefined })
    ),
    'plant_id'
  );
});

// --------------------------------------------------
// Plant name length: 5 tests
// --------------------------------------------------

const plantNames = [
  ['empty', '   ', false],
  ['short', 'A', false],
  ['minimum', 'A'.repeat(PLANT_NAME_MIN), true],
  ['maximum', 'A'.repeat(PLANT_NAME_MAX), true],
  ['oversized', 'A'.repeat(PLANT_NAME_MAX + 1), false],
];

for (const [label, new_plant_name, valid] of plantNames) {
  test(`Plant name: ${label}`, () => {
    const result = validateSubmissionCreateRequest(
      submission({ new_plant_name })
    );

    if (valid) {
      expectValid(result);
    } else {
      expectInvalid(result, 'new_plant_name');
    }
  });
}

// --------------------------------------------------
// Geographic coordinates: 8 tests
// --------------------------------------------------

const coordinates = [
  ['Melbourne', -37.8136, 144.9631, null],
  ['zero coordinates', 0, 0, null],
  ['positive boundaries', 90, 180, null],
  ['negative boundaries', -90, -180, null],
  ['latitude too high', 90.1, 0, 'lat'],
  ['longitude too low', 0, -180.1, 'lng'],
  ['non-finite latitude', NaN, 0, 'lat'],
  ['non-finite longitude', 0, Infinity, 'lng'],
];

for (const [label, lat, lng, errorField] of coordinates) {
  test(`Coordinates: ${label}`, () => {
    const result = validateSubmissionCreateRequest(
      submission({ lat, lng })
    );

    if (errorField) {
      expectInvalid(result, errorField);
    } else {
      expectValid(result);
    }
  });
}

// --------------------------------------------------
// Calendar dates: 5 tests
// --------------------------------------------------

const calendarDates = [
  ['valid date', '2026-08-01', true],
  ['invalid day', '2026-02-31', false],
  ['leap year', '2028-02-29', true],
  ['non-leap year', '2026-02-29', false],
  ['incorrect format', '01/08/2026', false],
];

for (const [label, value, valid] of calendarDates) {
  test(`Calendar date: ${label}`, () => {
    assert.equal(
      parseCalendarDate(value) !== null,
      valid
    );
  });
}

// --------------------------------------------------
// Flowering windows: 5 tests
// --------------------------------------------------

const bloomWindows = [
  ['same day', '2026-08-01', '2026-08-01', true],
  ['cross-year', '2026-12-15', '2027-02-28', true],
  ['reversed', '2026-09-01', '2026-08-01', false],
  ['366 days', '2026-01-01', '2027-01-02', true],
  ['367 days', '2026-01-01', '2027-01-03', false],
];

for (
  const [label, bloom_start, bloom_end, valid]
  of bloomWindows
) {
  test(`Flowering window: ${label}`, () => {
    const result = validateSubmissionCreateRequest(
      submission({ bloom_start, bloom_end })
    );

    if (valid) {
      expectValid(result);
    } else {
      expectInvalid(result, 'bloom_end');
    }
  });
}

// --------------------------------------------------
// Description: 4 tests
// --------------------------------------------------

const descriptions = [
  ['omitted', undefined, true],
  ['empty', '', true],
  ['maximum', 'A'.repeat(DESCRIPTION_MAX), true],
  ['oversized', 'A'.repeat(DESCRIPTION_MAX + 1), false],
];

for (const [label, description, valid] of descriptions) {
  test(`Description: ${label}`, () => {
    const result = validateSubmissionCreateRequest(
      submission({ description })
    );

    if (valid) {
      expectValid(result);
    } else {
      expectInvalid(result, 'description');
    }
  });
}

// --------------------------------------------------
// Photograph keys: 3 tests
// --------------------------------------------------

const photoKeys = [
  ['valid', 'test/photo.jpg', true],
  ['empty', '', false],
  ['whitespace only', '   ', false],
];

for (const [label, photo_key, valid] of photoKeys) {
  test(`Photograph key: ${label}`, () => {
    const result = validateSubmissionCreateRequest(
      submission({ photo_key })
    );

    if (valid) {
      expectValid(result);
    } else {
      expectInvalid(result, 'photo_key');
    }
  });
}
