// Member 2 - Features 8 and 9: small display and validation helpers for the feed and wishlist.
// The alert and ranking rules themselves live on the backend.

export const PRICE_MODES = ['buy', 'rent', 'swap'];
export const MODE_LABELS = { buy: 'Buy', rent: 'Rent', swap: 'Swap' };

/** Each mode keeps its own unit: BDT, BDT per day, or credits. */
export function formatPrice(mode, amount) {
  const n = Number(amount).toLocaleString('en-US');
  if (mode === 'swap') return `${n} credits`;
  return mode === 'rent' ? `৳${n}/day` : `৳${n}`;
}

/** [{ mode, amount }] for every way a garment is offered. Accepts a backend listing or a card. */
export function offeredPrices(garment) {
  const amounts = { buy: garment.salePrice, rent: garment.rentalPricePerDay, swap: garment.swapCredits };
  return PRICE_MODES.filter((mode) => garment.modes?.includes(mode) && typeof amounts[mode] === 'number').map((mode) => ({
    mode,
    amount: amounts[mode],
  }));
}

/**
 * Check a typed amount (budget, target price or new price) before it is sent.
 * @returns {{ amount?: number, error?: string }}
 */
export function parseAmount(text, label = 'Price') {
  const amount = Number(String(text).trim());
  if (String(text).trim() === '' || !Number.isFinite(amount)) return { error: `${label} must be a number.` };
  if (amount < 1) return { error: `${label} must be at least 1.` };
  if (amount > 10_000_000) return { error: `${label} must be at most 10,000,000.` };
  return { amount: Math.round(amount * 100) / 100 };
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Based on 2 saved garments and your style preferences." */
export function describeBasis({ savedItems, interactions, preferences }) {
  const sources = [
    savedItems > 0 && plural(savedItems, 'saved garment'),
    interactions > 0 && 'garments you opened',
    preferences && 'your style preferences',
  ].filter(Boolean);
  if (!sources.length) return '';
  const last = sources.pop();
  return `Based on ${sources.length ? `${sources.join(', ')} and ${last}` : last}.`;
}
