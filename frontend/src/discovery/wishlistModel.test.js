// Member 2: wishlist and feed helper tests.  Run: node --test src/discovery/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeBasis, formatPrice, offeredPrices, parseAmount } from './wishlistModel.js';

test('prices keep their own unit', () => {
  assert.equal(formatPrice('buy', 1850), '৳1,850');
  assert.equal(formatPrice('rent', 250), '৳250/day');
  assert.equal(formatPrice('swap', 45), '45 credits');
});

test('only prices for the offered modes are listed', () => {
  const garment = { modes: ['swap', 'buy', 'rent'], salePrice: 900, rentalPricePerDay: null, swapCredits: 20 };
  assert.deepEqual(offeredPrices(garment), [{ mode: 'buy', amount: 900 }, { mode: 'swap', amount: 20 }]);
  assert.deepEqual(offeredPrices({ modes: ['rent'], salePrice: 900, rentalPricePerDay: 50 }), [{ mode: 'rent', amount: 50 }]);
});

test('typed amounts are validated', () => {
  assert.deepEqual(parseAmount(' 1500 '), { amount: 1500 });
  assert.deepEqual(parseAmount('99.999'), { amount: 100 });
  for (const bad of ['', '  ', 'abc', '0', '-5', '10000001', 'Infinity']) assert.ok(parseAmount(bad).error, bad);
});

test('the basis sentence reads naturally', () => {
  assert.equal(describeBasis({ savedItems: 0, interactions: 0, preferences: false }), '');
  assert.equal(describeBasis({ savedItems: 1, interactions: 0, preferences: false }), 'Based on 1 saved garment.');
  assert.equal(
    describeBasis({ savedItems: 2, interactions: 3, preferences: true }),
    'Based on 2 saved garments, garments you opened and your style preferences.',
  );
});
