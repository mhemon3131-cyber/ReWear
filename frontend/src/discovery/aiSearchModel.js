// Member 2 - Feature 7: AI search helpers for the browser (no React, so they can be tested).
// The understanding and ranking happen on the server; these only check input and
// translate the answer for the page.
import { EMPTY_FILTERS } from './marketplaceFilters.js';

export const MAX_QUERY_LENGTH = 200;

/** '' when the text can be searched, otherwise the reason it cannot. */
export function checkQuery(text) {
  const q = (text || '').trim();
  if (q.length > MAX_QUERY_LENGTH) return `Describe what you want in ${MAX_QUERY_LENGTH} characters or fewer.`;
  return '';
}

/**
 * The marketplace filter panel's state (Feature 6) from an AI answer's `filters`, so the
 * shopper can refine the search by hand. Colours and style words have no filter, so they
 * are not carried over.
 */
export function aiFiltersToPanel(filters) {
  const f = filters || {};
  const text = (n) => (typeof n === 'number' && Number.isFinite(n) ? String(n) : '');
  const modes = Array.isArray(f.modes) ? f.modes : [];
  return {
    filters: {
      ...EMPTY_FILTERS,
      categories: Array.isArray(f.categories) ? [...f.categories] : [],
      sizes: Array.isArray(f.sizes) ? [...f.sizes] : [],
      conditions: Array.isArray(f.conditions) ? [...f.conditions] : [],
      minPrice: text(f.minPrice),
      maxPrice: text(f.maxPrice),
      minRentalPerDay: text(f.minRentalPerDay),
      maxRentalPerDay: text(f.maxRentalPerDay),
      minSwapCredits: text(f.minSwapCredits),
      maxSwapCredits: text(f.maxSwapCredits),
    },
    // The panel has one mode switch; several modes means "all".
    mode: modes.length === 1 ? modes[0] : 'all',
  };
}

/** True when the answer holds something the marketplace filters can show. */
export function hasPanelFilters(filters) {
  const { filters: f, mode } = aiFiltersToPanel(filters);
  return mode !== 'all' || f.categories.length > 0 || f.sizes.length > 0 || f.conditions.length > 0 ||
    ['minPrice', 'maxPrice', 'minRentalPerDay', 'maxRentalPerDay', 'minSwapCredits', 'maxSwapCredits'].some((k) => f[k] !== '');
}

/** One line saying who understood the request. */
export function describeSource(data) {
  if (!data) return '';
  if (data.interpretedBy === 'gemini') return data.usedPhoto ? 'Photo and words read by Google Gemini' : 'Understood by Google Gemini';
  return data.usedPhoto ? 'Matched by ReWear (photo colours)' : 'Understood by ReWear’s built-in search';
}
