// Member 2 - Feature 7: AI search helper tests.  Run: node --test src/discovery/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiFiltersToPanel, checkQuery, describeSource, hasPanelFilters } from './aiSearchModel.js';
import { checkImageFile, fitWithin, rgbFromRgba } from './imageQuery.js';
import { EMPTY_FILTERS } from './marketplaceFilters.js';

test('queries over 200 characters are refused before sending', () => {
  assert.equal(checkQuery('black jacket'), '');
  assert.equal(checkQuery(`  ${'x'.repeat(200)}  `), '');
  assert.match(checkQuery('x'.repeat(201)), /200 characters or fewer/);
});

test('AI filters become marketplace filter panel state', () => {
  const { filters, mode } = aiFiltersToPanel({
    categories: ['Outerwear'], sizes: ['M'], conditions: [], modes: ['rent'], minPrice: null, maxPrice: 2000, maxRentalPerDay: 300,
  });
  assert.deepEqual(filters, { ...EMPTY_FILTERS, categories: ['Outerwear'], sizes: ['M'], maxPrice: '2000', maxRentalPerDay: '300' });
  assert.equal(mode, 'rent');
  assert.equal(aiFiltersToPanel({ modes: ['rent', 'swap'] }).mode, 'all');
  assert.deepEqual(aiFiltersToPanel(undefined).filters, { ...EMPTY_FILTERS });
});

test('the "refine" button only appears when something carries over', () => {
  assert.equal(hasPanelFilters({ categories: [], sizes: [], conditions: [], modes: [], maxPrice: null }), false);
  assert.equal(hasPanelFilters({ maxPrice: 1500 }), true);
  assert.equal(hasPanelFilters({ modes: ['swap'] }), true);
});

test('the source line says who understood the search', () => {
  assert.equal(describeSource({ interpretedBy: 'gemini', usedPhoto: false }), 'Understood by Google Gemini');
  assert.equal(describeSource({ interpretedBy: 'built-in', usedPhoto: true }), 'Matched by ReWear (photo colours)');
  assert.equal(describeSource(null), '');
});

test('photo files are checked before they are opened', () => {
  assert.equal(checkImageFile({ type: 'image/png', size: 1000 }), '');
  assert.match(checkImageFile({ type: 'image/gif', size: 1000 }), /JPEG, PNG or WebP/);
  assert.match(checkImageFile({ type: 'image/jpeg', size: 0 }), /empty/);
  assert.match(checkImageFile({ type: 'image/jpeg', size: 11 * 1024 * 1024 }), /10 MB or less/);
  assert.match(checkImageFile(null), /Choose a photo/);
});

test('photos are shrunk, never enlarged, keeping their shape', () => {
  assert.deepEqual(fitWithin(4000, 3000, 640), { width: 640, height: 480 });
  assert.deepEqual(fitWithin(1000, 2000, 640), { width: 320, height: 640 });
  assert.deepEqual(fitWithin(300, 200, 640), { width: 300, height: 200 });
});

test('see-through pixels are read as white', () => {
  assert.deepEqual(rgbFromRgba([84, 39, 71, 255, 0, 0, 0, 0, 200, 100, 0, 128]), [84, 39, 71, 255, 255, 255, 227, 177, 127]);
});
