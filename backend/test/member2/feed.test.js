// Member 2 - Feature 8: Personalized Fashion Discovery Feed (backend).
// Run: npx nest build && node --test test/member2/
// The API tests also run against PostgreSQL when M2_TEST_DATABASE_URL is set.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { startApp } = require('./helpers');

const DEMO = { M2_DEMO_IDENTITY: 'true' };
const NO_DB = { M2_DATABASE_URL: undefined, DATABASE_URL: undefined };
const PG_URL = process.env.M2_TEST_DATABASE_URL;

describe('feed ranking rules', () => {
  const { buildTasteProfile, rankListings, scoreListing, signalWeight } = require(
    path.resolve(__dirname, '../../dist/modules/discovery/feed/feed-ranking'),
  );
  const NOW = new Date('2026-06-30T00:00:00Z');
  const OLD = new Date('2020-01-01T00:00:00Z'); // freshness is practically 0
  const NONE = { categories: [], sizes: [], modes: [], maxPrice: null };
  const listing = (id, o = {}) => ({
    id, category: 'Outerwear', size: 'M', brand: 'A', color: ['Red'], modes: ['buy'], salePrice: 1000, createdAt: OLD,
    analytics: { views: 0, wishlistSaves: 0, inquiries: 0 }, ...o,
  });
  const rank = (listings, profile, o = {}) =>
    rankListings(listings, profile, { savedIds: new Set(), limit: 10, now: NOW, ...o }).map((r) => r.listing.id);

  test('a signal loses half its weight every 30 days, and repeats count at most three times', () => {
    const daysAgo = (n) => new Date(NOW.getTime() - n * 86400000);
    assert.equal(signalWeight('saved', NOW, NOW), 5);
    assert.equal(signalWeight('saved', daysAgo(30), NOW), 2.5);
    assert.equal(signalWeight('outfit', NOW, NOW, 99), 9);
  });

  test('a new shopper is ranked by popularity and freshness only', () => {
    const popular = listing('popular', { analytics: { views: 100, wishlistSaves: 0, inquiries: 0 } });
    const fresh = listing('fresh', { createdAt: NOW, analytics: { views: 10, wishlistSaves: 0, inquiries: 0 } });
    const quiet = listing('quiet');
    const profile = buildTasteProfile([], NONE);
    assert.deepEqual(rank([quiet, popular, fresh], profile), ['fresh', 'popular', 'quiet']);
    // popularity 10/100 and freshness 1, equally weighted: (0.1 + 1) / 2
    assert.ok(Math.abs(scoreListing(fresh, profile, 100, NOW).score - 0.55) < 1e-9);
  });

  test('score is the weighted average of the known parts', () => {
    const profile = buildTasteProfile([], { ...NONE, categories: ['outerwear'], maxPrice: 800 });
    // category 1 x 35, price 1 - 200/800 = 0.75 x 15, popularity 0 x 5, freshness ~0 x 5, out of 60
    const { score, reasons } = scoreListing(listing('x'), profile, 1, NOW);
    assert.ok(Math.abs(score - (35 + 0.75 * 15) / 60) < 1e-6);
    assert.deepEqual(reasons, ['You chose Outerwear'], 'over budget: no budget reason');
  });

  test('behaviour is learned and explained', () => {
    const profile = buildTasteProfile([{ listing: listing('seed', { category: 'Denim', size: '32', brand: "Levi's" }), weight: 5 }], NONE);
    const result = rankListings(
      [listing('coat'), listing('jeans', { category: 'Denim', size: '32', brand: "Levi's" })],
      profile, { savedIds: new Set(), limit: 10, now: NOW },
    );
    assert.deepEqual(result.map((r) => r.listing.id), ['jeans', 'coat']);
    assert.deepEqual(result[0].reasons, ['You like Denim', 'Your size (32)', "You like Levi's"]);
  });

  test('similar scores are mixed across categories, and saved garments come last', () => {
    const all = [listing('a1'), listing('a2'), listing('a3'), listing('k1', { category: 'Knitwear' })];
    const profile = buildTasteProfile([], NONE);
    assert.deepEqual(rank(all, profile), ['a1', 'k1', 'a2', 'a3']);
    assert.deepEqual(rank(all, profile, { savedIds: new Set(['a1']) }), ['a2', 'k1', 'a3', 'a1']);
    assert.deepEqual(rank(all, profile, { limit: 2 }), ['a1', 'k1']);
    assert.deepEqual(rank([], profile), []);
  });
});

function suite(label, env) {
  describe(`feed API (${label})`, () => {
    let api;
    let n = 0;
    const newUser = () => `feed${++n}.${Date.now()}@student.edu`;
    const ids = (r) => r.body.items.map((i) => i.listing.id);
    before(async () => {
      api = await startApp({ ...env, ...DEMO });
    });
    after(async () => api && api.close());

    test('signed-out visitors get a general feed of available garments only', async () => {
      const r = await api.get('/discovery/feed');
      assert.equal(r.status, 200);
      assert.equal(r.body.personalized, false);
      assert.deepEqual(ids(r).sort(), ['list_1', 'list_2', 'list_3', 'list_4'], 'reserved list_5 and sold list_6 are left out');
      assert.ok(r.body.items.every((i) => i.match === null));
      assert.ok(r.body.options.categories.includes('Knitwear'));
    });

    test('a saved garment changes the feed, and only for that shopper', async () => {
      const [u, other] = [newUser(), newUser()];
      await api.put('/discovery/wishlist/list_3', undefined, u);
      const r = await api.get('/discovery/feed', u);
      assert.equal(r.body.personalized, true);
      assert.equal(r.body.basis.savedItems, 1);
      assert.equal(ids(r).at(-1), 'list_3', 'already saved: shown last');
      assert.ok(r.body.items.every((i) => i.match >= 0 && i.match <= 100));
      assert.equal((await api.get('/discovery/feed', other)).body.personalized, false);
    });

    test('preferences are saved, replaced, and lead the ranking', async () => {
      const u = newUser();
      const saved = await api.put('/discovery/feed/preferences', { categories: ['Knitwear', ' Knitwear '], sizes: ['L'], maxPrice: 1500 }, u);
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      const r = await api.get('/discovery/feed', u);
      assert.equal(ids(r)[0], 'list_4');
      assert.deepEqual(r.body.items[0].reasons, ['You chose Knitwear', 'Your size (L)', 'Within your ৳1,500 budget']);
      assert.deepEqual(r.body.preferences, { categories: ['Knitwear'], sizes: ['L'], modes: [], maxPrice: 1500 });
      await api.put('/discovery/feed/preferences', {}, u);
      assert.equal((await api.get('/discovery/feed', u)).body.personalized, false);
    });

    test('interactions are learned from', async () => {
      const u = newUser();
      for (const type of ['checkout', 'swap', 'outfit', 'swap']) {
        assert.equal((await api.post('/discovery/feed/interactions', { listingId: 'list_4', type }, u)).status, 204);
      }
      const r = await api.get('/discovery/feed', u);
      assert.equal(r.body.basis.interactions, 3, 'repeats are counted, not duplicated');
      assert.equal(ids(r)[0], 'list_4');
    });

    test('"not interested" hides a garment until it is undone', async () => {
      const u = newUser();
      assert.equal((await api.put('/discovery/feed/hidden/list_1', undefined, u)).status, 204);
      assert.equal((await api.put('/discovery/feed/hidden/list_1', undefined, u)).status, 204);
      await api.put('/discovery/feed/hidden/list_2', undefined, u);
      const r = await api.get('/discovery/feed', u);
      assert.ok(!ids(r).includes('list_1') && !ids(r).includes('list_2'));
      assert.equal(r.body.hiddenCount, 2);
      await api.del('/discovery/feed/hidden/list_1', u);
      assert.ok(ids(await api.get('/discovery/feed', u)).includes('list_1'));
      await api.del('/discovery/feed/hidden', u);
      assert.equal((await api.get('/discovery/feed', u)).body.hiddenCount, 0);
    });

    test("a seller's own garments are not recommended to them", async () => {
      const u = newUser();
      const c = await api.post('/listings', {
        title: 'My own coat', description: 'x', brand: 'X', category: 'Outerwear', size: 'M', color: ['Red'], images: [], condition: 'Good',
        defectDisclosure: 'None', modes: ['buy'], salePrice: 500, sellerId: u.toUpperCase(),
      });
      assert.ok(!ids(await api.get('/discovery/feed', u)).includes(c.body.id));
      assert.ok(ids(await api.get('/discovery/feed', newUser())).includes(c.body.id));
      await api.del(`/listings/${c.body.id}`);
    });

    test('limit and validation', async () => {
      const r = await api.get('/discovery/feed?limit=2');
      assert.equal(r.body.items.length, 2);
      assert.equal(r.body.total, 4);
      for (const bad of ['0', '101', '1.5', 'abc']) assert.equal((await api.get(`/discovery/feed?limit=${bad}`)).status, 400, bad);
      const u = newUser();
      for (const bad of [{ maxPrice: 0 }, { maxPrice: 'x' }, { modes: ['gift'] }, { categories: 'Denim' }, { sizes: [''] }, { sizes: [5] }]) {
        assert.equal((await api.put('/discovery/feed/preferences', bad, u)).status, 400, JSON.stringify(bad));
      }
      assert.equal((await api.post('/discovery/feed/interactions', { listingId: 'list_1', type: 'like' }, u)).status, 400);
      assert.equal((await api.post('/discovery/feed/interactions', { listingId: 'nope', type: 'swap' }, u)).status, 404);
      assert.equal((await api.put('/discovery/feed/hidden/nope', undefined, u)).status, 404);
      assert.equal((await api.put('/discovery/feed/preferences', {})).status, 401);
    });
  });
}

suite('memory-demo', { ...NO_DB, M2_LOOKBOOK_STORAGE: 'memory-demo' });
if (PG_URL) suite('postgres', { M2_LOOKBOOK_STORAGE: 'postgres', M2_DATABASE_URL: PG_URL, DATABASE_URL: undefined });

test('when personal data is unavailable, the general feed is served with the reason', async () => {
  for (const env of [
    { ...NO_DB, ...DEMO, M2_LOOKBOOK_STORAGE: undefined },
    { ...DEMO, M2_LOOKBOOK_STORAGE: 'postgres', M2_DATABASE_URL: 'postgres://nobody:nothing@127.0.0.1:1/none' },
  ]) {
    const api = await startApp(env);
    try {
      const r = await api.get('/discovery/feed', 'a@b.edu');
      assert.equal(r.status, 200);
      assert.equal(r.body.personalized, false);
      assert.ok(r.body.items.length > 0);
      assert.match(r.body.notice, /not configured|unavailable/);
    } finally {
      await api.close();
    }
  }
});
