// Member 2 - Feature 8: how the personalized feed is ranked. Pure functions, written for this
// project (no recommendation package), so the result can be calculated by hand.
//
// 1. Signals    What the shopper saved, opened at checkout, offered to swap or put in an outfit.
//               Each has a weight that halves every 30 days, so recent taste counts more.
// 2. Profile    The signals are added up per category, size, brand and colour (0 to 1).
// 3. Score      Each listing gets a weighted average of the parts below. A part we know
//               nothing about is left out instead of counting as zero, so a new shopper is
//               ranked by popularity and freshness only.
// 4. Order      Best score first, with a small penalty for repeating a category, and garments
//               that are already in the wishlist last.
import { ListingEntity } from '../../listings/entities/listing.entity';
import { FeedPreferences, InteractionType } from '../entities/feed.entity';
import { formatPrice, pricesOf } from '../wishlist/wishlist-rules';

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_LIFE_DAYS = 30;

const SIGNAL_WEIGHTS: Record<'saved' | InteractionType, number> = { saved: 5, checkout: 4, swap: 4, outfit: 3 };

/** Adds up to 100. */
const PART_WEIGHTS = { category: 35, size: 20, price: 15, brand: 10, color: 5, mode: 5, popularity: 5, freshness: 5 };
type Part = keyof typeof PART_WEIGHTS;

const REPEAT_PENALTY = 0.1;
const MAX_REASONS = 3;

export interface TasteSignal {
  listing: ListingEntity;
  weight: number;
}

export interface TasteProfile {
  preferences: FeedPreferences;
  category: Map<string, number>;
  size: Map<string, number>;
  brand: Map<string, number>;
  color: Map<string, number>;
  /** Weighted average sale price of the garments the shopper showed interest in. */
  typicalPrice: number | null;
}

export interface RankedListing {
  listing: ListingEntity;
  score: number; // 0 to 1
  reasons: string[];
}

const key = (s: string) => (s || '').trim().toLowerCase();
const ageInDays = (date: Date, now: Date) => Math.max(0, (now.getTime() - new Date(date).getTime()) / DAY_MS);
const halvedEvery30Days = (date: Date, now: Date) => 0.5 ** (ageInDays(date, now) / HALF_LIFE_DAYS);

export function signalWeight(type: 'saved' | InteractionType, at: Date, now: Date, count = 1): number {
  return SIGNAL_WEIGHTS[type] * Math.min(count, 3) * halvedEvery30Days(at, now);
}

/** Total weight per value, scaled so that the strongest value is 1. */
function affinity(signals: TasteSignal[], valuesOf: (l: ListingEntity) => string[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { listing, weight } of signals) {
    for (const value of valuesOf(listing)) totals.set(key(value), (totals.get(key(value)) ?? 0) + weight);
  }
  const strongest = Math.max(0, ...totals.values());
  if (strongest > 0) for (const [value, total] of totals) totals.set(value, total / strongest);
  return totals;
}

export function buildTasteProfile(signals: TasteSignal[], preferences: FeedPreferences): TasteProfile {
  const priced = signals
    .map(({ listing, weight }) => ({ price: pricesOf(listing).buy, weight }))
    .filter((s) => s.price !== null && s.weight > 0);
  const totalWeight = priced.reduce((sum, s) => sum + s.weight, 0);
  return {
    preferences,
    category: affinity(signals, (l) => [l.category]),
    size: affinity(signals, (l) => [l.size]),
    brand: affinity(signals, (l) => [l.brand]),
    color: affinity(signals, (l) => l.color || []),
    typicalPrice: totalWeight > 0 ? priced.reduce((sum, s) => sum + s.price * s.weight, 0) / totalWeight : null,
  };
}

/**
 * How well a value fits: 1 if the shopper chose it, otherwise what we learned from behaviour.
 * Learned taste counts half once explicit choices exist. Null means "nothing known".
 */
function fit(value: string, chosen: string[], learned: Map<string, number>): number | null {
  if (!chosen.length && !learned.size) return null;
  if (chosen.some((c) => key(c) === key(value))) return 1;
  return (learned.get(key(value)) ?? 0) * (chosen.length ? 0.5 : 1);
}

function priceFit(price: number | null, profile: TasteProfile): number | null {
  if (price === null) return null;
  const budget = profile.preferences.maxPrice;
  if (budget !== null) return price <= budget ? 1 : Math.max(0, 1 - (price - budget) / budget);
  if (!profile.typicalPrice) return null;
  return Math.max(0, 1 - Math.abs(price - profile.typicalPrice) / profile.typicalPrice);
}

const engagement = (l: ListingEntity) =>
  (l.analytics?.views ?? 0) + 5 * (l.analytics?.wishlistSaves ?? 0) + 5 * (l.analytics?.inquiries ?? 0);

export function scoreListing(listing: ListingEntity, profile: TasteProfile, highestEngagement: number, now: Date): RankedListing {
  const { preferences } = profile;
  const price = pricesOf(listing).buy;
  const isFreeSize = key(listing.size) === 'free size';
  const sizeFit = fit(listing.size, preferences.sizes, profile.size);
  const colors = (listing.color || []).map((c) => profile.color.get(key(c)) ?? 0);

  const parts: Record<Part, number | null> = {
    category: fit(listing.category, preferences.categories, profile.category),
    size: sizeFit !== null && isFreeSize ? 1 : sizeFit,
    price: priceFit(price, profile),
    brand: fit(listing.brand, [], profile.brand),
    color: profile.color.size ? Math.max(0, ...colors) : null,
    mode: preferences.modes.length ? Number(listing.modes.some((m) => preferences.modes.includes(m))) : null,
    popularity: highestEngagement > 0 ? engagement(listing) / highestEngagement : 0,
    freshness: halvedEvery30Days(listing.createdAt, now),
  };

  let points = 0;
  let possible = 0;
  for (const part of Object.keys(PART_WEIGHTS) as Part[]) {
    if (parts[part] === null) continue;
    points += PART_WEIGHTS[part] * parts[part];
    possible += PART_WEIGHTS[part];
  }

  const chosen = (list: string[], value: string) => list.some((v) => key(v) === key(value));
  const reasons: string[] = [];
  if (chosen(preferences.categories, listing.category)) reasons.push(`You chose ${listing.category}`);
  else if (parts.category >= 0.5) reasons.push(`You like ${listing.category}`);
  if (parts.size !== null && isFreeSize) reasons.push('Free size');
  else if (chosen(preferences.sizes, listing.size) || parts.size >= 0.5) reasons.push(`Your size (${listing.size})`);
  if (preferences.maxPrice !== null && price !== null && price <= preferences.maxPrice) {
    reasons.push(`Within your ${formatPrice('buy', preferences.maxPrice)} budget`);
  }
  if (parts.brand >= 0.5) reasons.push(`You like ${listing.brand}`);
  if (ageInDays(listing.createdAt, now) <= 7) reasons.push('New this week');
  if (parts.popularity >= 0.75) reasons.push('Popular on campus');

  return { listing, score: points / possible, reasons: reasons.slice(0, MAX_REASONS) };
}

/** Pick the best remaining listing each time; one whose category was just shown loses a little. */
function pickVaried(sorted: RankedListing[], limit: number): RankedListing[] {
  const remaining = [...sorted];
  const picked: RankedListing[] = [];
  while (remaining.length && picked.length < limit) {
    const recent = picked.slice(-3).map((p) => p.listing.category);
    const value = (r: RankedListing) => r.score - REPEAT_PENALTY * recent.filter((c) => c === r.listing.category).length;
    let best = 0;
    for (let i = 1; i < remaining.length; i++) if (value(remaining[i]) > value(remaining[best])) best = i;
    picked.push(...remaining.splice(best, 1));
  }
  return picked;
}

export function rankListings(
  listings: ListingEntity[],
  profile: TasteProfile,
  options: { savedIds: Set<string>; limit: number; now: Date },
): RankedListing[] {
  const highestEngagement = Math.max(0, ...listings.map(engagement));
  const sorted = listings
    .map((l) => scoreListing(l, profile, highestEngagement, options.now))
    .sort((a, b) => b.score - a.score || a.listing.id.localeCompare(b.listing.id));
  const isSaved = (r: RankedListing) => options.savedIds.has(r.listing.id);
  const fresh = pickVaried(sorted.filter((r) => !isSaved(r)), options.limit);
  return [...fresh, ...pickVaried(sorted.filter(isSaved), options.limit - fresh.length)];
}
