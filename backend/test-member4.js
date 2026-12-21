// Test suite for Member 4 (features 16-20).
// Run after `npm run build`:  npm run test:member4
// Database tests run when DATABASE_URL is set (backend/.env) and the Member 4 migration has been applied.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Load backend/.env without overriding real environment variables.
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test_only_secret_for_member4_suite';
delete process.env.MEMBER4_JWT_SECRET;
delete process.env.GEMINI_API_KEY; // keep the coach test offline and free

const dist = path.join(__dirname, 'dist', 'modules');
const { signAccessToken, verifyAccessToken } = require(path.join(dist, 'auth', 'token.util.js'));
const { AuthService } = require(path.join(dist, 'auth', 'auth.service.js'));
const { LookbookIdentityService } = require(path.join(dist, 'discovery', 'lookbooks', 'lookbook-identity.service.js'));
const { Member4Service } = require(path.join(dist, 'member4', 'member4.service.js'));

let passed = 0;
async function check(name, fn) {
  await fn();
  passed++;
  console.log(`  PASS  ${name}`);
}
const rejects = (promiseOrFn, status) =>
  assert.rejects(async () => (typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn), (e) => e.getStatus?.() === status);

async function run() {
  const secret = process.env.JWT_SECRET;
  const runId = Date.now().toString(36);
  const buyer = `m4test_${runId}@example.edu`;
  const other = `m4other_${runId}@example.edu`;
  const auth = new AuthService();
  const registered = new Set();
  const bearer = async (email) => {
    if (!registered.has(email)) {
      await auth.register({ name: email.split('@')[0], email, password: 'demo1234' });
      registered.add(email);
    }
    return `Bearer ${(await auth.login({ email, password: 'demo1234' })).accessToken}`;
  };

  console.log('\n=== Login: signed access tokens ===');
  await check('Login returns a signed token whose subject is the email', async () => {
    await auth.register({ name: 'Student Example', email: 'Student@Example.edu', password: 'demo1234' });
    registered.add('Student@Example.edu');
    const token = (await auth.login({ email: 'Student@Example.edu', password: 'demo1234' })).accessToken;
    assert.notStrictEqual(token, 'jwt_mock_token_rewear_demo');
    assert.strictEqual(verifyAccessToken(token, secret).sub, 'student@example.edu');
  });
  await check('Wrong passwords and duplicate registration are rejected', async () => {
    await rejects(() => auth.login({ email: 'student@example.edu', password: 'wrongpass' }), 401);
    await rejects(() => auth.register({ name: 'Duplicate', email: 'student@example.edu', password: 'demo1234' }), 409);
  });
  await check('Registration persists a password hash through the database store', async () => {
    const rows = new Map();
    const store = {
      async findUserByEmail(email) { return rows.get(email) || null; },
      async createUser(user) {
        if (rows.has(user.email)) throw Object.assign(new Error('duplicate'), { code: '23505' });
        rows.set(user.email, user);
        const { passwordHash, ...safe } = user;
        return safe;
      },
    };
    const databaseAuth = new AuthService(store);
    const created = await databaseAuth.register({ name: 'Persisted User', email: 'persisted@example.edu', password: 'password123' });
    assert.ok(rows.get('persisted@example.edu').passwordHash.startsWith('scrypt$'));
    assert.ok(created.accessToken);
    await rejects(() => databaseAuth.login({ email: 'persisted@example.edu', password: 'badpassword' }), 401);
    assert.ok((await databaseAuth.login({ email: 'persisted@example.edu', password: 'password123' })).accessToken);
  });
  await check('Tampered, wrongly signed and expired tokens are rejected', async () => {
    const token = signAccessToken({ sub: 'a@b.edu', email: 'a@b.edu' }, secret);
    const [h, , s] = token.split('.');
    const forged = `${h}.${Buffer.from(JSON.stringify({ sub: 'admin', exp: 9999999999 })).toString('base64url')}.${s}`;
    assert.strictEqual(verifyAccessToken(forged, secret), null);
    assert.strictEqual(verifyAccessToken(token, 'a_completely_different_secret'), null);
    assert.strictEqual(verifyAccessToken(signAccessToken({ sub: 'a@b.edu', email: 'a@b.edu' }, secret, -10), secret), null);
    assert.strictEqual(verifyAccessToken('jwt_mock_token_rewear_demo', secret), null);
  });
  await check('Member 2 accepts signed account identity and rejects spoofed email headers', async () => {
    const previous = process.env.M2_DEMO_IDENTITY;
    process.env.M2_DEMO_IDENTITY = 'false';
    try {
      const identity = new LookbookIdentityService();
      const token = (await auth.login({ email: 'student@example.edu', password: 'demo1234' })).accessToken;
      assert.strictEqual(identity.resolveUser(encodeURIComponent(`Bearer ${token}`)), 'student@example.edu');
      await rejects(() => identity.resolveUser(encodeURIComponent('victim@example.edu')), 401);
      await rejects(() => identity.resolveUser(encodeURIComponent('Bearer forged.token.value')), 401);
    } finally {
      if (previous === undefined) delete process.env.M2_DEMO_IDENTITY;
      else process.env.M2_DEMO_IDENTITY = previous;
    }
  });

  const m4 = new Member4Service();
  await m4.onModuleInit();

  console.log('\n=== Feature 16: AI Circular Fashion Coach ===');
  await check('Offline fallback gives mode-specific advice with a safety caveat', async () => {
    const res = await m4.coach({ question: 'How do I remove a coffee stain?', fabric: 'cotton', mode: 'stain' });
    assert.strictEqual(res.aiPowered, false);
    assert.match(res.advice, /blot/i);
    assert.match(res.fabricCaution, /care label/i);
  });
  await check('Invalid question, fabric and mode are rejected', async () => {
    await rejects(() => m4.coach({ question: 'hi' }), 400);
    await rejects(() => m4.coach({ question: 'Fix my shirt please', fabric: 'leather' }), 400);
    await rejects(() => m4.coach({ question: 'Fix my shirt please', mode: 'bleach' }), 400);
  });

  console.log('\n=== Feature 18: Sustainability Impact Calculator ===');
  await check('Estimates scale with quantity and include methodology notes', async () => {
    const one = m4.impact({ category: 'jeans', quantity: 1 });
    const three = m4.impact({ category: 'jeans', quantity: 3 });
    assert.strictEqual(three.waterLitersEstimate, one.waterLitersEstimate * 3);
    assert.ok(one.methodology && one.sourceStatus);
  });
  await check('Unknown category and bad quantities are rejected', async () => {
    assert.throws(() => m4.impact({ category: 'shoes', quantity: 1 }));
    assert.throws(() => m4.impact({ category: 'tshirt', quantity: 0 }));
    assert.throws(() => m4.impact({ category: 'tshirt', quantity: 1.5 }));
  });

  console.log('\n=== Signed-in features refuse missing or fake tokens ===');
  await check('Wardrobe rejects no token and the old mock token with 401', async () => {
    await rejects(() => m4.wardrobe(undefined), 401);
    await rejects(() => m4.wardrobe('Bearer jwt_mock_token_rewear_demo'), 401);
  });

  if (!process.env.DATABASE_URL) {
    console.log('\n(DATABASE_URL not set: skipping database tests for features 17, 19 and 20)');
  } else {
    const db = m4.db;
    const buyerAuth = await bearer(buyer);
    const otherAuth = await bearer(other);
    const orderId = `ORD-TEST-${runId}`;
    try {
      console.log('\n=== Feature 17: Verified Reviews & Trust Center ===');
      await m4.recordCompletedOrder(orderId, buyer, 'usr_test_seller');
      await check('Buyer sees the completed order as reviewable', async () => {
        const rows = await m4.reviewableOrders(buyerAuth);
        assert.ok(rows.some((r) => r.order_id === orderId && r.seller_id === 'usr_test_seller'));
      });
      await check('Another user cannot review that order', async () => {
        await rejects(() => m4.addReview({ orderId, sellerId: 'usr_test_seller', rating: 5, comment: 'Not my order' }, otherAuth), 403);
      });
      await check('Buyer can review once; seller rating is updated', async () => {
        const res = await m4.addReview({ orderId, sellerId: 'usr_test_seller', rating: 4, comment: 'Great condition, fast swap' }, buyerAuth);
        assert.strictEqual(res.verifiedPurchase, true);
        const rep = await m4.reviews('usr_test_seller');
        assert.strictEqual(rep.averageRating, 4);
        assert.strictEqual(rep.verifiedCount, 1);
        await rejects(() => m4.addReview({ orderId, sellerId: 'usr_test_seller', rating: 5, comment: 'Second review attempt' }, buyerAuth), 403);
        assert.ok(!(await m4.reviewableOrders(buyerAuth)).some((r) => r.order_id === orderId));
      });

      console.log('\n=== Feature 19: Digital Wardrobe & Cost-per-Wear ===');
      await check('Adding a garment and recording wears updates cost per wear', async () => {
        const item = await m4.addWardrobe({ title: 'Test denim jacket', category: 'jacket', purchasePrice: 1200, wears: 2 }, buyerAuth);
        const worn = await m4.recordWear(item.id, buyerAuth);
        assert.strictEqual(worn.wears, 3);
        assert.strictEqual(worn.costPerWear, 400);
      });
      await check('Users only see and edit their own wardrobe', async () => {
        assert.strictEqual((await m4.wardrobe(otherAuth)).length, 0);
        const mine = await m4.wardrobe(buyerAuth);
        await rejects(() => m4.recordWear(mine[0].id, otherAuth), 400);
      });

      console.log('\n=== Feature 20: Community Swap Events & Challenges ===');
      await check('Hosting and joining an event respects capacity', async () => {
        const startsAt = new Date(Date.now() + 86400000).toISOString();
        const ev = await m4.createEvent({ title: `Test swap ${runId}`, location: 'Test hall', startsAt, capacity: 2 }, buyerAuth);
        assert.deepStrictEqual(await m4.joinEvent(ev.id, buyerAuth), { joined: true, alreadyJoined: false });
        assert.deepStrictEqual(await m4.joinEvent(ev.id, buyerAuth), { joined: false, alreadyJoined: true });
        await m4.joinEvent(ev.id, otherAuth);
        const thirdAuth = await bearer(`third_${runId}@example.edu`);
        await rejects(() => m4.joinEvent(ev.id, thirdAuth), 409);
        const listed = (await m4.events(buyerAuth)).find((e) => e.id === ev.id);
        assert.strictEqual(listed.attendees, 2);
        assert.strictEqual(listed.joined, true);
      });
      await check('Completing a challenge is recorded per user', async () => {
        assert.strictEqual((await m4.completeChallenge('repair', buyerAuth)).completed, true);
        assert.strictEqual((await m4.completeChallenge('repair', buyerAuth)).completed, false);
        assert.strictEqual((await m4.challenges(buyerAuth)).find((c) => c.id === 'repair').completed, true);
        assert.strictEqual((await m4.challenges(otherAuth)).find((c) => c.id === 'repair').completed, false);
      });
    } finally {
      // Remove everything this test run created.
      const users = [buyer, other, `third_${runId}@example.edu`];
      await db.query('DELETE FROM m4_reviews WHERE order_id = $1', [orderId]);
      await db.query('DELETE FROM m4_verified_transactions WHERE order_id = $1', [orderId]);
      await db.query('DELETE FROM m4_wardrobe WHERE user_id = ANY($1)', [users]);
      await db.query('DELETE FROM m4_events WHERE host_id = ANY($1)', [users]);
      await db.query('DELETE FROM m4_challenge_completions WHERE user_id = ANY($1)', [users]);
    }
  }
  await m4.onModuleDestroy();
  console.log(`\nAll ${passed} Member 4 tests passed.\n`);
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
