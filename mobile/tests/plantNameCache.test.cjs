
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createPlantNameCache,
} = require(
  '../.submission-test-build/mobile/src/services/plantNameCache.js'
);

function suggestion(id, commonName, scientificName = null) {
  return { id, commonName, scientificName };
}

const WATTLE = suggestion(
  '10000000-0000-4000-8000-000000000001',
  'Golden Wattle',
  'Acacia pycnantha',
);

const HEATH = suggestion(
  '10000000-0000-4000-8000-000000000002',
  'Common Heath',
  'Epacris impressa',
);

const LILAC = suggestion(
  '10000000-0000-4000-8000-000000000003',
  'Common Lilac',
  'Syringa vulgaris',
);

test('Matches a cached plant by common name', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([WATTLE, HEATH]);

  const matches = cache.match('wattle');

  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, WATTLE.id);
});

test('Matches a cached plant by scientific name', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([WATTLE, HEATH]);

  const matches = cache.match('acacia');

  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, WATTLE.id);
});

test('Matching ignores case and surrounding spaces', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([WATTLE]);

  const matches = cache.match('  GOLDEN wattle  ');

  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, WATTLE.id);
});

test('Ranks a common-name prefix ahead of a substring match', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([HEATH, LILAC]);

  const matches = cache.match('common');

  assert.deepEqual(
    matches.map((entry) => entry.id),
    [HEATH.id, LILAC.id],
  );
});

test('Deduplicates plants by id and keeps the latest name', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([WATTLE]);
  cache.rememberPlants([
    suggestion(WATTLE.id, 'Golden Wattle', 'Acacia pycnantha'),
  ]);

  assert.equal(cache.size(), 1);
  assert.equal(cache.match('wattle').length, 1);
});

test('Caches ordered search results by normalized query', () => {
  const cache = createPlantNameCache();

  assert.equal(cache.getSearch('common'), null);

  cache.rememberSearch(' Common ', [LILAC, HEATH]);

  const cached = cache.getSearch('common');

  assert.deepEqual(
    cached.map((entry) => entry.id),
    [LILAC.id, HEATH.id],
  );
});

test('Caches an empty search so repeat queries make no request', () => {
  const cache = createPlantNameCache();

  cache.rememberSearch('unknown', []);

  assert.deepEqual(cache.getSearch('unknown'), []);
});

test('Normalizes an unavailable scientific name to null', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([
    suggestion(
      '10000000-0000-4000-8000-000000000004',
      'Unnamed Plant',
      'Scientific name unavailable',
    ),
  ]);

  const [match] = cache.match('unnamed');

  assert.equal(match.scientificName, null);
});

test('Returns no matches for an empty query', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([WATTLE]);

  assert.deepEqual(cache.match('   '), []);
});

test('Respects the match limit', () => {
  const cache = createPlantNameCache();
  cache.rememberPlants([
    LILAC,
    HEATH,
    suggestion(
      '10000000-0000-4000-8000-000000000005',
      'Common Daisy',
      'Bellis perennis',
    ),
  ]);

  assert.equal(cache.match('common', 2).length, 2);
});

test('Clear removes plants and cached searches', () => {
  const cache = createPlantNameCache();
  cache.rememberSearch('wattle', [WATTLE]);

  cache.clear();

  assert.equal(cache.size(), 0);
  assert.equal(cache.getSearch('wattle'), null);
  assert.deepEqual(cache.match('wattle'), []);
});
