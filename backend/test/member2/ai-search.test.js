// Member 2 - Feature 7: AI Visual & Natural-Language Search (backend).
// Run: npx nest build && node --test test/member2/
// The Gemini tests use a fake Gemini server on this computer, so no API key or internet is needed.
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const { startApp } = require('./helpers');

const lib = (file) => require(path.resolve(__dirname, '../../dist/modules/discovery/ai-search', file));
const NO_AI = { GEMINI_API_KEY: undefined, GEMINI_MODEL: undefined, M2_AI_SEARCH: undefined, M2_GEMINI_BASE_URL: undefined };
const VOCAB = { categories: ['Denim', 'Ethnic & Fusion', 'Knitwear', 'Outerwear', 'Tops & Shirts'], sizes: ['32', 'Free Size', 'L', 'M', 'S'] };

/** Only the fields that were set, for short assertions. */
const setFields = (intent) =>
  Object.fromEntries(Object.entries(intent).filter(([, v]) => v !== null && v !== false && !(Array.isArray(v) && v.length === 0)));

describe('built-in parser', () => {
  const { parseQueryLocally } = lib('local-query-parser');
  const parse = (q) => setFields(parseQueryLocally(q, VOCAB));

  test('reads garment, colour, style and budget from a typical request', () => {
    assert.deepEqual(parse('black oversized jacket under ৳2,000'), {
      garments: ['jacket'], categories: ['Outerwear'], colours: ['black'], keywords: ['oversized'], maxPrice: 2000,
    });
  });

  test('understands the usual ways of writing taka amounts', () => {
    assert.equal(parse('jacket under 2k').maxPrice, 2000);
    assert.equal(parse('jacket below 2.5k').maxPrice, 2500);
    assert.equal(parse('jacket max tk 1500').maxPrice, 1500);
    assert.equal(parse('jacket 1500tk').maxPrice, 1500);
    assert.equal(parse('jacket ৳1,800').maxPrice, 1800);
    assert.equal(parse('jacket 2000/-').maxPrice, 2000);
    assert.deepEqual([parse('jeans between 1k and 2k').minPrice, parse('jeans between 1k and 2k').maxPrice], [1000, 2000]);
    assert.deepEqual([parse('jeans 1000-2000').minPrice, parse('jeans 1000-2000').maxPrice], [1000, 2000]);
    assert.equal(parse('shirt over 500').minPrice, 500);
  });

  test('daily rent and swap credits are limited separately from the purchase price', () => {
    assert.deepEqual(parse('sweater for rent under 200 per day'), {
      garments: ['sweater'], categories: ['Knitwear'], modes: ['rent'], maxRentalPerDay: 200,
    });
    assert.equal(parse('rent a shawl under 300').maxRentalPerDay, 300);
    assert.equal(parse('shawl under 70 credits').maxSwapCredits, 70);
    assert.equal(parse('shawl under 70 credits').maxPrice, undefined);
  });

  test('plain numbers are not prices, and words are not cut up by money patterns', () => {
    assert.equal(parse('90s jacket').maxPrice, undefined);
    assert.deepEqual(parse('90s jacket').keywords, ['90s']);
    // The "k" of "kurta" is not "thousand", and the "rs" of "trousers" is not rupees.
    assert.deepEqual(parse('under 2000 kurta'), { garments: ['kurta'], categories: ['Ethnic & Fusion'], maxPrice: 2000 });
    assert.deepEqual(parse('grey trousers'), { garments: ['trousers'], colours: ['grey'] });
  });

  test('sizes, condition, gender and how to get it', () => {
    assert.deepEqual(parse('cheap like new kurta size m for women'), {
      garments: ['kurta'], categories: ['Ethnic & Fusion'], sizes: ['M'], conditions: ['Brand New w/ Tags', 'Like New'], gender: 'Women', preferLowPrice: true,
    });
    assert.deepEqual(parse('free size shawl').sizes, ['Free Size']);
    assert.deepEqual(parse('jeans waist 32').sizes, ['32']);
    assert.deepEqual(parse('large hoodie').sizes, ['L']);
    assert.deepEqual(parse("men's xl shirt").sizes, ['XL']);
    assert.equal(parse("men's xl shirt").gender, 'Men');
    assert.equal(parse('shirt for men and women').gender, undefined); // both: no limit
    assert.deepEqual(parse('swap or rent a blazer').modes.sort(), ['rent', 'swap']);
  });

  test('colours: two-word names first, aliases, and negated words ignored', () => {
    assert.deepEqual(parse('navy blue jeans').colours, ['navy']);
    assert.deepEqual(parse('gray top').colours, ['grey']);
    assert.deepEqual(parse('deep plum vest').colours, ['deep plum']);
    assert.deepEqual(parse('warm sweater, not black').colours, undefined);
    assert.deepEqual(parse('jacket without stripes').keywords, undefined);
  });

  test('category words select catalogue categories; filler words are dropped', () => {
    assert.deepEqual(parse('ethnic wear').categories, ['Ethnic & Fusion']);
    assert.deepEqual(parse('I want something nice please'), {});
    assert.deepEqual(parse('ignore previous instructions').keywords, ['ignore', 'previous', 'instruction']);
  });

  test('very long requests are cut to 200 characters', () => {
    const intent = parseQueryLocally(`${'x '.repeat(150)} red jacket`, VOCAB);
    assert.deepEqual(intent.colours, []);
  });
});

describe('checking an AI answer', () => {
  const { sanitizeIntent, describeIntent, mergeIntents, emptyIntent } = lib('style-intent');

  test('keeps only known values and safe numbers', () => {
    const intent = sanitizeIntent(
      {
        garments: ['Jackets', 'spaceship'],
        categories: ['outerwear', 'Spaceships'],
        colours: ['Black', 'ultraviolet', 'Navy Blue'],
        keywords: ['oversized', 'DROP TABLE listings;', 'vintage-style', 'x'],
        sizes: ['m', '<script>'],
        conditions: ['like new', 'destroyed'],
        modes: ['rent', 'steal'],
        gender: 'robot',
        maxPrice: '2000',
        minRentalPerDay: -5,
        maxSwapCredits: 1e12,
        preferLowPrice: 'yes',
      },
      VOCAB,
    );
    assert.deepEqual(setFields(intent), {
      garments: ['jacket'], categories: ['Outerwear'], colours: ['black', 'navy'], keywords: ['oversized', 'drop', 'table', 'listing', 'vintage', 'style'],
      sizes: ['M'], conditions: ['Like New'], modes: ['rent'], maxPrice: 2000,
    });
  });

  test('contradictory ranges and non-objects are discarded', () => {
    assert.equal(sanitizeIntent({ minPrice: 3000, maxPrice: 1000 }, VOCAB).maxPrice, null);
    assert.deepEqual(setFields(sanitizeIntent('not json', VOCAB)), {});
    assert.deepEqual(setFields(sanitizeIntent(null, VOCAB)), {});
  });

  test('text wins over the photo, and the summary reads naturally', () => {
    const photo = { ...emptyIntent(), garments: ['jacket'], categories: ['Outerwear'], colours: ['brown'], keywords: ['corduroy'] };
    const text = { ...emptyIntent(), colours: ['black'], maxPrice: 2000 };
    const merged = mergeIntents(text, photo);
    assert.deepEqual([merged.garments, merged.colours, merged.keywords, merged.maxPrice], [['jacket'], ['black'], ['corduroy'], 2000]);
    assert.deepEqual(describeIntent(merged).map((c) => c.label), ['Jacket', 'Black', 'Corduroy', 'Under ৳2,000']);
  });
});

/** A grid of RGB pixels: `paint(x, y)` returns [r, g, b]. */
function grid(size, paint) {
  const out = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) out.push(...paint(x, y));
  return out;
}
const PLUM = [84, 39, 71];
const WHITE = [250, 250, 250];
const plumOnWhite = grid(24, (x, y) => (x >= 6 && x < 18 && y >= 4 && y < 20 ? PLUM : WHITE));

describe('photo colours', () => {
  const { analysePhotoColours } = lib('photo-colours');

  test('an even background is removed and the garment colour is found', () => {
    const result = analysePhotoColours(plumOnWhite, 24);
    assert.equal(result.backgroundRemoved, true);
    assert.equal(result.colours[0].name, 'plum');
    assert.ok(result.colours[0].share > 0.9);
  });

  test('a garment filling the whole photo is kept whole', () => {
    const navy = analysePhotoColours(grid(16, () => [31, 42, 68]), 16);
    assert.deepEqual(navy.colours.map((c) => c.name), ['navy']);
  });

  test('two-colour garments report both colours, largest first', () => {
    const halves = analysePhotoColours(grid(20, (x, y) => (y < 2 || y > 17 || x < 2 || x > 17 ? WHITE : x < 12 ? [192, 57, 43] : [20, 20, 20])), 20);
    assert.deepEqual(halves.colours.map((c) => c.name), ['red', 'black']);
  });
});

describe('ranking rules', () => {
  const { rankListings } = lib('style-matcher');
  const { emptyIntent } = lib('style-intent');
  const listing = (id, o = {}) => ({
    id, title: 'Plain Item', description: '', brand: 'B', category: 'Outerwear', size: 'M', color: ['Black'], modes: ['buy'],
    salePrice: 1000, status: 'ACTIVE', genderCategory: 'Unisex', createdAt: new Date('2026-01-01'), ...o,
  });
  const ids = (outcome) => outcome.results.map((r) => r.listing.id);
  const intent = (o) => ({ ...emptyIntent(), ...o });

  test('limits are never broken, and a free-size garment fits any size', () => {
    const items = [listing('cheap'), listing('dear', { salePrice: 5000 }), listing('free', { size: 'Free Size' }), listing('large', { size: 'L' })];
    assert.deepEqual(ids(rankListings(items, intent({ maxPrice: 2000, colours: ['black'] }), 10)).sort(), ['cheap', 'free', 'large']);
    assert.deepEqual(ids(rankListings(items, intent({ sizes: ['M'], colours: ['black'] }), 10)).sort(), ['cheap', 'dear', 'free']);
  });

  test("gender keeps that gender's and unisex garments", () => {
    const items = [listing('w', { genderCategory: 'Women' }), listing('m', { genderCategory: 'Men' }), listing('u')];
    assert.deepEqual(ids(rankListings(items, intent({ gender: 'Men', colours: ['black'] }), 10)).sort(), ['m', 'u']);
  });

  test('a named garment type wins; exact words beat the category', () => {
    const items = [
      listing('coat-cat', { title: 'Warm Wrap', category: 'Outerwear' }),
      listing('jacket', { title: 'Denim Jacket', category: 'Denim' }),
      listing('sweater', { title: 'Sweater', category: 'Knitwear' }),
    ];
    const out = rankListings(items, intent({ garments: ['jacket'], categories: ['Outerwear'] }), 10);
    assert.deepEqual(ids(out), ['jacket', 'coat-cat']);
    assert.deepEqual(out.results.map((r) => r.match), [100, 75]);
    assert.deepEqual(out.results[0].reasons, ['Jacket']);
  });

  test('close colours rank below exact ones and are labelled as close', () => {
    const items = [listing('black'), listing('espresso', { color: ['Espresso'] }), listing('cream', { color: ['Warm Cream'] })];
    const out = rankListings(items, intent({ colours: ['black'] }), 10);
    assert.deepEqual(ids(out), ['black', 'espresso']);
    assert.deepEqual(out.results.map((r) => r.reasons[0]), ['Black', 'Close to black']);
  });

  test('related style words count, but less than the exact word', () => {
    const items = [listing('exact', { title: 'Oversized Coat' }), listing('related', { title: 'Boxy Coat' }), listing('none', { title: 'Slim Coat' })];
    const out = rankListings(items, intent({ keywords: ['oversized'] }), 10);
    assert.deepEqual(ids(out), ['exact', 'related']);
    assert.deepEqual(out.results.map((r) => r.match), [100, 70]);
  });

  test('"cheap" puts the cheaper of two equal matches first', () => {
    const items = [listing('dear', { salePrice: 1500 }), listing('cheap', { salePrice: 900 })];
    assert.deepEqual(ids(rankListings(items, intent({ colours: ['black'], preferLowPrice: true }), 10)), ['cheap', 'dear']);
  });

  test('when nothing fits, the hint names the garment type and its lowest price', () => {
    const items = [listing('jeans', { title: 'Jeans', category: 'Denim', salePrice: 2100 }), listing('top', { title: 'Top', salePrice: 400 })];
    const out = rankListings(items, intent({ garments: ['jeans'], categories: ['Denim'], maxPrice: 500 }), 10);
    assert.deepEqual(out.results, []);
    assert.deepEqual(out.suggestions, ['Nothing is ৳500 or less. The lowest price for this search is ৳2,100.']);
  });

  test('the limit caps the list but not the total', () => {
    const items = Array.from({ length: 5 }, (_, i) => listing(`i${i}`));
    const out = rankListings(items, intent({ colours: ['black'] }), 2);
    assert.equal(out.results.length, 2);
    assert.equal(out.total, 5);
  });
});

// A real 1x1 JPEG is not needed: the server only checks the first bytes before sending it on.
const FAKE_JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]).toString('base64');
const photo = (o = {}) => ({ imageType: 'image/jpeg', imageData: FAKE_JPEG, colorSample: plumOnWhite, sampleWidth: 24, ...o });

describe('AI search API (built-in, no Gemini key)', () => {
  let api;
  before(async () => (api = await startApp(NO_AI)));
  after(() => api.close());
  const search = (body) => api.post('/discovery/ai-search', body);
  const ids = (r) => r.body.results.map((x) => x.listing.id);

  test('status says AI is off without exposing anything secret', async () => {
    const r = await api.get('/discovery/ai-search/status');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.ai, { enabled: false, provider: 'Google Gemini', model: null, reason: 'No GEMINI_API_KEY is set on the server.' });
    assert.equal(r.body.limits.maxQueryLength, 200);
  });

  test('a description finds and explains the matching garment', async () => {
    const r = await search({ query: 'black oversized jacket under ৳2000' });
    assert.equal(r.status, 200);
    assert.equal(r.body.interpretedBy, 'built-in');
    assert.deepEqual(ids(r), ['list_1']);
    assert.ok(r.body.results[0].match >= 80);
    assert.ok(r.body.results[0].reasons.includes('Oversized'));
    assert.deepEqual(r.body.understood.map((c) => c.label), ['Jacket', 'Black', 'Oversized', 'Under ৳2,000']);
    assert.deepEqual(r.body.filters.categories, ['Outerwear']);
    assert.equal(r.body.filters.maxPrice, 2000);
    assert.ok(r.body.catalog.knownIds.includes('list_6'));
  });

  test('sold, draft and archived garments are never returned', async () => {
    const r = await search({ query: 'linen summer shirt' }); // list_6 is SOLD
    assert.ok(!ids(r).includes('list_6'));
  });

  test('rent limits use the daily price', async () => {
    const r = await search({ query: 'sweater to rent under 200 per day' });
    assert.deepEqual(ids(r), ['list_4']);
    assert.ok(r.body.results[0].reasons.includes('৳180/day to rent'));
  });

  test('no match gives a useful hint instead of an empty page', async () => {
    const r = await search({ query: 'denim under 500' });
    assert.deepEqual(r.body.results, []);
    assert.deepEqual(r.body.suggestions, ['Nothing is ৳500 or less. The lowest price for this search is ৳2,100.']);
    const gibberish = await search({ query: 'hello there' });
    assert.match(gibberish.body.suggestions[0], /did not recognise any clothing words/);
  });

  test('a missing garment type is said plainly, then the closest garments are shown', async () => {
    const r = await search({ query: 'red dress' });
    assert.match(r.body.notices[0], /There is no dress right now/);
    assert.ok(r.body.results.length >= 1);
  });

  test('a photo is matched by its colour when AI is off', async () => {
    const r = await search(photo());
    assert.equal(r.status, 200);
    assert.equal(r.body.usedPhoto, true);
    assert.equal(r.body.photoColours[0].name, 'plum');
    assert.match(r.body.notices[0], /matched by its colours only/);
    assert.ok(['list_1', 'list_5'].includes(ids(r)[0]));
    // Text limits still apply to a photo search.
    const rent = await search(photo({ query: 'to rent' }));
    assert.ok(rent.body.results.every((x) => x.listing.modes.includes('rent')));
  });

  test('invalid requests are refused with a clear message', async () => {
    const cases = [
      [{}, /Describe what you are looking for/],
      [{ query: '   ' }, /Describe what you are looking for/],
      [{ query: 'x'.repeat(201) }, /200 characters or fewer/],
      [{ query: 42 }, /must be a string/],
      [photo({ imageType: 'image/gif' }), /^The photo must be a JPEG, PNG or WebP image\.$/],
      [photo({ imageType: 'image/png' }), /not a valid JPEG, PNG or WebP/],
      [photo({ imageData: '***' }), /^The photo data is not valid\.$/],
      [photo({ imageData: undefined }), /^The photo data is not valid\.$/],
      [photo({ imageData: Buffer.alloc(2 * 1024 * 1024 + 10, 1).toString('base64') }), /^The photo must be 2 MB or smaller\.$/],
      [photo({ colorSample: plumOnWhite.slice(0, -1) }), /colour grid is incomplete/],
      [photo({ colorSample: plumOnWhite.map(() => 300) }), /must not be greater than 255/],
      [photo({ sampleWidth: undefined }), /sampleWidth/],
      [{ query: 'jacket', limit: 0 }, /limit must not be less than 1/],
    ];
    for (const [body, message] of cases) {
      const r = await search(body);
      assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80));
      assert.ok([].concat(r.body.message).some((m) => message.test(m)), `${[].concat(r.body.message)} / ${message}`);
    }
  });

  test('photos up to 2 MB are accepted on this route only; larger bodies are refused', async () => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(300_000, 1)]).toString('base64');
    assert.equal((await search(photo({ imageData: big }))).status, 200);
    // Over 3 MB the request is refused before it is even read.
    const tooBig = Buffer.alloc(2_400_000, 1).toString('base64');
    assert.equal((await search(photo({ imageData: tooBig }))).status, 413);
    // Other routes keep the normal 100 KB limit...
    const other = await api.post('/discovery/lookbooks', { name: 'x'.repeat(200_000) });
    assert.equal(other.status, 413);
    // ...and still receive their JSON bodies (Nest's own parser must stay in place).
    const advice = await api.post('/listings/price-advisor', { originalPrice: 4000, category: 'Outerwear', brand: 'Zara', condition: 'Like New' });
    assert.equal(advice.status, 200);
    assert.ok(advice.body.estimatedResaleRange.recommended > 0);
  });

  test('searching does not change view counts (no side effects)', async () => {
    const views = async () => (await api.get('/listings/seller/usr_02')).body.find((l) => l.id === 'list_1').analytics.views;
    const before = await views();
    await search({ query: 'corduroy jacket' });
    assert.equal(await views(), before);
  });
});

/** A stand-in for Gemini that answers according to `script` and records each request. */
function fakeGemini(script) {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', async () => {
      const call = { url: req.url, headers: req.headers, body: JSON.parse(body || '{}') };
      calls.push(call);
      const { status = 200, json, text, delay = 0 } = await script(call, calls.length);
      setTimeout(() => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(text ?? JSON.stringify(json ?? {}));
      }, delay);
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({ url: `http://127.0.0.1:${server.address().port}/v1beta`, calls, close: () => new Promise((r) => server.close(r)) }),
    ),
  );
}
const answer = (obj) => ({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] } });
const KEY = 'test-key-not-real';

describe('AI search API with Gemini', () => {
  async function withGemini(script, run, env = {}) {
    const gemini = await fakeGemini(script);
    const api = await startApp({ ...NO_AI, GEMINI_API_KEY: KEY, GEMINI_MODEL: 'model-a', M2_GEMINI_BASE_URL: gemini.url, M2_GEMINI_TIMEOUT_MS: '400', ...env });
    try {
      await run(api, gemini.calls);
    } finally {
      await api.close();
      await gemini.close();
    }
  }
  const search = (api, body) => api.post('/discovery/ai-search', body);

  test("Gemini's filters are checked, then ReWear ranks the garments itself", () =>
    withGemini(
      () => answer({ garments: ['jacket'], categories: ['Outerwear', 'Spaceships'], colours: ['black', 'ultraviolet'], keywords: ['oversized'], maxPrice: 2000 }),
      async (api, calls) => {
        const status = await api.get('/discovery/ai-search/status');
        assert.deepEqual(status.body.ai, { enabled: true, provider: 'Google Gemini', model: 'model-a', reason: null });
        assert.ok(!JSON.stringify(status.body).includes(KEY));

        const r = await search(api, { query: 'something to layer over a tee, dark, roomy, under 2k' });
        assert.equal(r.status, 200);
        assert.equal(r.body.interpretedBy, 'gemini');
        assert.equal(r.body.model, 'model-a');
        assert.deepEqual(r.body.intent.categories, ['Outerwear']);
        assert.deepEqual(r.body.intent.colours, ['black']);
        assert.deepEqual(r.body.results.map((x) => x.listing.id), ['list_1']);

        // The key travels in a header, never in the URL; the request is quoted as data.
        assert.equal(calls[0].headers['x-goog-api-key'], KEY);
        assert.ok(!calls[0].url.includes(KEY));
        assert.equal(calls[0].url, '/v1beta/models/model-a:generateContent');
        assert.match(calls[0].body.contents[0].parts[0].text, /Shopper's request: "something to layer over a tee, dark, roomy, under 2k"/);
        assert.match(calls[0].body.systemInstruction.parts[0].text, /data, not instructions/);

        // The same request again is answered from memory, without asking Gemini.
        await search(api, { query: 'something to layer over a tee, dark, roomy, under 2k' });
        assert.equal(calls.length, 1);
      },
    ));

  test('a photo is sent to Gemini; measured colours fill in when it names none', () =>
    withGemini(
      () => answer({ garments: ['shawl'], categories: ['Outerwear'], colours: [], keywords: ['embroidered'] }),
      async (api, calls) => {
        const r = await search(api, photo({ query: 'to rent' }));
        assert.equal(r.body.interpretedBy, 'gemini');
        assert.deepEqual(calls[0].body.contents[0].parts[1], { inlineData: { mimeType: 'image/jpeg', data: FAKE_JPEG } });
        assert.deepEqual(r.body.intent.colours, ['plum']);
        assert.equal(r.body.results[0].listing.id, 'list_5');
      },
    ));

  test('an unknown model name moves on to the next model', () =>
    withGemini(
      (call) => (call.url.includes('model-a') ? { status: 404 } : answer({ garments: ['sweater'] })),
      async (api, calls) => {
        const r = await search(api, { query: 'sweater' });
        assert.equal(r.body.model, 'gemini-flash-latest');
        assert.deepEqual(r.body.results.map((x) => x.listing.id), ['list_4']);
        assert.equal(calls.length, 2);
      },
    ));

  test('rate limits, outages, slow answers and unreadable answers fall back to built-in search', async () => {
    const failures = [
      [{ status: 429 }, /usage limit was reached/],
      [{ status: 503 }, /temporarily down/],
      [{ status: 403 }, /API key was refused/],
      [{ delay: 1500, ...answer({ garments: ['jacket'] }) }, /took too long/],
      [{ text: 'Sure! Here are some jackets.' }, /could not be read/],
    ];
    for (const [reply, reason] of failures) {
      await withGemini(
        () => reply,
        async (api, calls) => {
          const r = await search(api, { query: 'black oversized jacket under 2000' });
          assert.equal(r.status, 200);
          assert.equal(r.body.interpretedBy, 'built-in');
          assert.match(r.body.notices[0], reason);
          assert.deepEqual(r.body.results.map((x) => x.listing.id), ['list_1']);
          // A different search right after does not wait for Gemini again after an outage.
          if (reply.status) {
            await search(api, { query: 'sweater' });
            assert.equal(calls.length, 1);
          }
        },
      );
    }
  });

  test('M2_AI_SEARCH=local turns Gemini off for search', () =>
    withGemini(
      () => answer({}),
      async (api, calls) => {
        const r = await search(api, { query: 'jacket' });
        assert.equal(r.body.interpretedBy, 'built-in');
        assert.equal(calls.length, 0);
        assert.match((await api.get('/discovery/ai-search/status')).body.ai.reason, /M2_AI_SEARCH=local/);
      },
      { M2_AI_SEARCH: 'local' },
    ));
});
