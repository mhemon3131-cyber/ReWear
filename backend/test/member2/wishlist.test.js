// Member 2 - Feature 9: Smart Wishlist & Price/Availability Alerts (backend).
// Run: npx nest build && node --test test/member2/
// PostgreSQL tests run only when M2_TEST_DATABASE_URL points at a migrated test database.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helpers');

const DEMO = { M2_DEMO_IDENTITY: 'true' };
const NO_DB = { M2_DATABASE_URL: undefined, DATABASE_URL: undefined };
const PG_URL = process.env.M2_TEST_DATABASE_URL;

let counter = 0;
const newUser = () => `shopper${++counter}.${Date.now()}@student.edu`;

function suite(label, env) {
  describe(`wishlist and alerts (${label})`, () => {
    let api;
    before(async () => {
      api = await startApp({ ...env, ...DEMO });
    });
    after(async () => api && api.close());

    const as = (user) => ({
      get: () => api.get('/discovery/wishlist', user),
      save: (id) => api.put(`/discovery/wishlist/${id}`, undefined, user),
      remove: (id) => api.del(`/discovery/wishlist/${id}`, user),
      settings: (id, body) => api.patch(`/discovery/wishlist/${id}`, body, user),
      read: (body = {}) => api.post('/discovery/wishlist/alerts/read', body, user),
    });
    const newListing = async (overrides = {}) => {
      const r = await api.post('/listings', {
        title: 'Alert Test Jacket', description: 'test', brand: 'Test', category: 'Outerwear', size: 'M', color: ['Red'],
        images: ['https://example.com/a.jpg'], condition: 'Good', defectDisclosure: 'None', modes: ['buy', 'rent', 'swap'],
        salePrice: 1000, rentalPricePerDay: 100, swapCredits: 40, status: 'ACTIVE', sellerId: 'seller@student.edu', ...overrides,
      });
      assert.equal(r.status, 201, JSON.stringify(r.body));
      return r.body.id;
    };
    const setPrice = (id, prices) => api.put(`/listings/${id}`, prices);
    const setStatus = (id, status) => api.patch(`/listings/${id}/status`, { status });
    const types = (r) => r.body.alerts.map((a) => a.type);

    test('saving is idempotent, newest first, and private to each user', async () => {
      const [a, b] = [as(newUser()), as(newUser())];
      assert.equal((await a.save('list_1')).status, 200);
      const again = await a.save('list_1');
      assert.deepEqual(again.body.items.map((i) => i.listingId), ['list_1']);
      const two = await a.save('list_2');
      assert.deepEqual(two.body.items.map((i) => i.listingId), ['list_2', 'list_1']);
      assert.equal(two.body.items[1].garment.title, 'Vintage Corduroy Oversized Jacket');
      assert.equal(two.body.items[1].availability, 'available');
      assert.deepEqual(two.body.items[1].currentPrices, { buy: 1850, rent: 250, swap: 45 });
      assert.equal(two.body.unreadCount, 0);
      assert.deepEqual((await b.get()).body.items, []);
    });

    test('removing is idempotent', async () => {
      const u = as(newUser());
      await u.save('list_1');
      assert.deepEqual((await u.remove('list_1')).body.items, []);
      assert.equal((await u.remove('list_1')).status, 200);
    });

    test('only marketplace listings can be saved', async () => {
      const u = as(newUser());
      assert.equal((await u.save('list_999')).status, 404);
      const sold = await u.save('list_6');
      assert.equal(sold.status, 400);
      assert.match(sold.body.message, /no longer available/);
      assert.equal((await u.save(await newListing({ status: 'DRAFT' }))).status, 404);
      assert.equal((await u.save('list_5')).status, 200); // reserved garments can be watched
    });

    test('a sign-in is required, and the header is validated', async () => {
      assert.equal((await api.get('/discovery/wishlist')).status, 401);
      for (const bad of ['', '   ', '%E0%A4%A', 'a%0Ab', 'x'.repeat(255)]) {
        assert.equal((await api.get('/discovery/wishlist', bad, { raw: true })).status, 401, JSON.stringify(bad));
      }
      const mixed = newUser();
      await as(mixed).save('list_1');
      assert.equal((await as(mixed.toUpperCase()).get()).body.items.length, 1, 'email case does not matter');
    });

    test('a price drop creates exactly one alert, even with simultaneous requests', async () => {
      const u = as(newUser());
      const id = await newListing();
      await u.save(id);
      await setPrice(id, { salePrice: 800 });
      await Promise.all(Array.from({ length: 10 }, () => u.get()));
      const r = await u.get();
      assert.deepEqual(types(r), ['PRICE_DROP']);
      assert.equal(r.body.alerts[0].message, 'Now ৳800, was ৳1,000 (-20%).');
      assert.equal(r.body.unreadCount, 1);
      assert.deepEqual(r.body.items[0].priceChanges, [{ mode: 'buy', from: 1000, to: 800, percent: -20 }]);
    });

    test('price rises are shown but do not alert; units are reported separately', async () => {
      const u = as(newUser());
      const id = await newListing();
      await u.save(id);
      await setPrice(id, { salePrice: 1200 });
      assert.deepEqual(types(await u.get()), []);
      await setPrice(id, { rentalPricePerDay: 80, swapCredits: 30 });
      const r = await u.get();
      assert.deepEqual(r.body.alerts.map((a) => a.message).sort(), ['Now 30 credits, was 40 credits (-25%).', 'Now ৳80/day, was ৳100/day (-20%).']);
      assert.equal(r.body.items[0].priceChanges.find((c) => c.mode === 'buy').percent, 20);
    });

    test('target price: validated, reported once, and reported again after the price went back up', async () => {
      const u = as(newUser());
      const id = await newListing({ modes: ['buy'] });
      await u.save(id);
      for (const [target, pattern] of [
        [{ mode: 'buy', amount: 1000 }, /lower than the current price \(৳1,000\)/],
        [{ mode: 'rent', amount: 10 }, /not offered in that way/],
        [{ mode: 'buy', amount: 0 }, /at least 1/],
        [{ mode: 'buy', amount: 'cheap' }, /must be a number/],
        [{ mode: 'cash', amount: 5 }, /mode/],
        [[], /target/],
        ['700', /target/],
      ]) {
        const r = await u.settings(id, { target });
        assert.equal(r.status, 400, JSON.stringify(target));
        assert.match(JSON.stringify(r.body.message), pattern);
      }
      const ok = await u.settings(id, { target: { mode: 'buy', amount: 700 }, notifyPriceDrop: false });
      assert.deepEqual(ok.body.items[0].settings, { notifyPriceDrop: false, notifyAvailability: true, target: { mode: 'buy', amount: 700 } });

      await setPrice(id, { salePrice: 800 });
      assert.deepEqual(types(await u.get()), [], 'ordinary drops are switched off');
      await setPrice(id, { salePrice: 700 });
      const reached = await u.get();
      assert.deepEqual(types(reached), ['TARGET_REACHED']);
      assert.equal(reached.body.alerts[0].message, 'Now ৳700. Your target was ৳700.');
      await setPrice(id, { salePrice: 650 });
      assert.equal((await u.get()).body.alerts.length, 1, 'still below target: no repeat');
      await setPrice(id, { salePrice: 900 });
      await u.get();
      await setPrice(id, { salePrice: 600 });
      assert.deepEqual(types(await u.get()), ['TARGET_REACHED', 'TARGET_REACHED']);

      assert.equal((await u.settings(id, { target: null })).body.items[0].settings.target, null);
      assert.equal((await u.settings('list_1', { notifyPriceDrop: true })).status, 404, 'not in this wishlist');
    });

    test('availability: reserved, back, paused (without leaking the draft), removed', async () => {
      const u = as(newUser());
      const id = await newListing();
      await u.save(id);
      await setStatus(id, 'RESERVED');
      assert.deepEqual(types(await u.get()), ['RESERVED']);
      await setStatus(id, 'ACTIVE');
      assert.deepEqual(types(await u.get()), ['BACK_AVAILABLE', 'RESERVED']);

      await api.put(`/listings/${id}`, { title: 'Secret new title' });
      await setStatus(id, 'DRAFT');
      const paused = await u.get();
      assert.equal(paused.body.alerts[0].message, 'The seller has paused this listing.');
      assert.equal(paused.body.items[0].availability, 'unavailable');
      assert.equal(paused.body.items[0].listing, null);
      assert.equal(paused.body.items[0].garment.title, 'Alert Test Jacket');

      await api.del(`/listings/${id}`);
      const gone = await u.get();
      assert.equal(gone.body.items[0].availability, 'missing');
      assert.equal(gone.body.alerts.length, 3, 'already reported as unavailable: no second alert');
      assert.equal((await u.settings(id, { target: { mode: 'buy', amount: 5 } })).status, 400);
    });

    test('a drop while reserved is reported when the garment is available again', async () => {
      const u = as(newUser());
      const id = await newListing();
      await u.save(id);
      await setStatus(id, 'RESERVED');
      await u.get();
      await setPrice(id, { salePrice: 500 });
      assert.deepEqual(types(await u.get()), ['RESERVED']);
      await setStatus(id, 'ACTIVE');
      assert.deepEqual(types(await u.get()).sort(), ['BACK_AVAILABLE', 'PRICE_DROP', 'RESERVED']);
    });

    test('availability alerts can be switched off', async () => {
      const u = as(newUser());
      const id = await newListing();
      await u.save(id);
      await u.settings(id, { notifyAvailability: false });
      await setStatus(id, 'SOLD');
      const r = await u.get();
      assert.deepEqual(types(r), []);
      assert.equal(r.body.items[0].availability, 'unavailable');
    });

    test('alerts can be read one by one or all together, and leave with the garment', async () => {
      const [u, other] = [as(newUser()), as(newUser())];
      const id = await newListing();
      await u.save(id);
      await other.save(id);
      await setPrice(id, { salePrice: 900, swapCredits: 20 });
      const first = await u.get();
      assert.equal(first.body.unreadCount, 2);
      await other.get();
      assert.equal((await u.read({ ids: [first.body.alerts[0].id] })).body.unreadCount, 1);
      assert.equal((await u.read()).body.unreadCount, 0);
      assert.equal((await other.get()).body.unreadCount, 2, "another shopper's alerts are untouched");
      assert.equal((await u.read({ ids: ['not-a-uuid'] })).status, 400);
      assert.deepEqual((await u.remove(id)).body.alerts, []);
    });
  });
}

suite('memory-demo', { ...NO_DB, M2_LOOKBOOK_STORAGE: 'memory-demo' });

describe('wishlist safety defaults', () => {
  const expectRefused = async (env, status, pattern) => {
    const api = await startApp(env);
    try {
      for (const r of [await api.get('/discovery/wishlist', 'a@b.edu'), await api.put('/discovery/wishlist/list_1', undefined, 'a@b.edu')]) {
        assert.equal(r.status, status);
        assert.match(r.body.message, pattern);
      }
    } finally {
      await api.close();
    }
  };
  test('refused with 401 unless the demonstration login is enabled', () =>
    expectRefused({ ...NO_DB, M2_LOOKBOOK_STORAGE: 'memory-demo', M2_DEMO_IDENTITY: undefined }, 401, /M2_DEMO_IDENTITY=true/));
  test('refused with 503 and setup help when no storage is configured', () =>
    expectRefused({ ...NO_DB, ...DEMO, M2_LOOKBOOK_STORAGE: undefined }, 503, /member2-migrate/));
  test('refused with 503 when PostgreSQL is unreachable', () =>
    expectRefused({ ...DEMO, M2_LOOKBOOK_STORAGE: 'postgres', M2_DATABASE_URL: 'postgres://nobody:nothing@127.0.0.1:1/none' }, 503, /Nothing was changed/));
});

if (PG_URL) {
  const PG_ENV = { M2_LOOKBOOK_STORAGE: 'postgres', M2_DATABASE_URL: PG_URL, DATABASE_URL: undefined };
  suite('postgres', PG_ENV);
  test('PostgreSQL: wishlist, settings, alerts and feed data survive a backend restart', async () => {
    const user = newUser();
    let api = await startApp({ ...PG_ENV, ...DEMO });
    await api.put('/discovery/wishlist/list_1', undefined, user);
    await api.patch('/discovery/wishlist/list_1', { target: { mode: 'buy', amount: 1500.5 } }, user);
    await api.put('/listings/list_1', { salePrice: 1700 });
    await api.get('/discovery/wishlist', user);
    await api.put('/discovery/feed/preferences', { sizes: ['M'], maxPrice: 2000 }, user);
    await api.put('/discovery/feed/hidden/list_2', undefined, user);
    await api.close();

    api = await startApp({ ...PG_ENV, ...DEMO });
    const w = (await api.get('/discovery/wishlist', user)).body;
    assert.deepEqual(w.items.map((i) => i.listingId), ['list_1']);
    assert.deepEqual(w.items[0].settings.target, { mode: 'buy', amount: 1500.5 });
    assert.deepEqual(w.alerts.map((a) => a.type), ['PRICE_DROP']);
    const f = (await api.get('/discovery/feed', user)).body;
    assert.deepEqual(f.preferences, { categories: [], sizes: ['M'], modes: [], maxPrice: 2000 });
    assert.equal(f.hiddenCount, 1);
    await api.close();
  });
} else {
  test('PostgreSQL wishlist tests', { skip: 'M2_TEST_DATABASE_URL not set' }, () => {});
}
