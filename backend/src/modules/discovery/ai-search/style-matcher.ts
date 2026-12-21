// Member 2 - Feature 7: ranking garments against a StyleIntent.
// This is ReWear's own logic; the AI only turns words or a photo into a StyleIntent.
//
// 1. Limits: price, size, condition, mode and gender remove garments outright
//    (reusing Feature 6's matchesCriteria, so both searches apply the same rules).
// 2. Garment type: if the shopper named one and some garments are of that type,
//    only those are kept. Otherwise the closest garments are shown with a note.
// 3. Score: a weighted average of the parts the shopper mentioned
//    (type 35, colour 25, style words 30; a colour-only photo search uses colour alone).
// 4. Garments below 30%, or with no wish visibly matched, are left out; the rest are
//    sorted best first (cheapest first among equals when the shopper asked for cheap).
import { ListingEntity } from '../../listings/entities/listing.entity';
import { SearchCriteria, matchesCriteria } from '../services/marketplace-search.service';
import { StyleIntent } from './style-intent';
import {
  Lab,
  colourSimilarity,
  garmentConceptOf,
  labOf,
  resolveColourName,
  synonymsOf,
  tokenize,
} from './style-vocabulary';

export const WEIGHTS = { garment: 35, colour: 25, style: 30 } as const;
export const MIN_SCORE = 0.3;
const MAX_REASONS = 4;

export interface RankedListing {
  listing: ListingEntity;
  match: number; // 0..100
  reasons: string[];
}

export interface RankOutcome {
  results: RankedListing[];
  /** True when the named garment type was not found and other types are shown instead. */
  garmentRelaxed: boolean;
  /** When nothing matched: what to change to see results. */
  suggestions: string[];
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const taka = (n: number) => `৳${n.toLocaleString('en-US')}`;
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** The limits of an intent, in Feature 6's format. */
export function limitsOf(intent: StyleIntent): SearchCriteria {
  const c: SearchCriteria = {};
  if (intent.sizes.length) c.sizes = intent.sizes;
  if (intent.conditions.length) c.conditions = intent.conditions;
  if (intent.modes.length) c.modes = intent.modes;
  for (const key of ['minPrice', 'maxPrice', 'minRentalPerDay', 'maxRentalPerDay', 'minSwapCredits', 'maxSwapCredits'] as const) {
    if (intent[key] !== null) c[key] = intent[key]!;
  }
  return c;
}

const isFreeSize = (size: unknown) => typeof size === 'string' && /free|one size/i.test(size);

export function withinLimits(listing: ListingEntity, intent: StyleIntent): boolean {
  const limits = limitsOf(intent);
  // A free-size garment fits whatever size was asked for.
  if (limits.sizes && isFreeSize(listing.size)) delete limits.sizes;
  if (!matchesCriteria(listing, limits)) return false;
  if (intent.gender && listing.genderCategory && listing.genderCategory !== 'Unisex' && listing.genderCategory !== intent.gender) return false;
  return true;
}

function listingWords(l: ListingEntity): Set<string> {
  const text = [
    l.title, l.description, l.brand, l.category, l.pattern, l.fabricComposition, l.genderCategory,
    ...(l.color || []), ...(l.aiMetadata?.suggestedTags || []),
  ]
    .filter((v) => typeof v === 'string')
    .join(' ');
  return new Set(tokenize(text));
}

/** 1 if the title names the garment, 0.75 if only the category fits, else 0. */
function garmentScore(l: ListingEntity, intent: StyleIntent, titleWords: Set<string>): { score: number; reason: string | null } {
  for (const g of intent.garments) if (titleWords.has(g)) return { score: 1, reason: capital(g) };
  const category = (l.category || '').toLowerCase();
  if (intent.categories.some((c) => c.toLowerCase() === category)) return { score: 0.75, reason: l.category };
  // Same family of garment named differently ("coat" for a jacket).
  for (const g of intent.garments) {
    const concept = garmentConceptOf(g);
    if (concept && concept.words.some((w) => titleWords.has(w))) return { score: 0.75, reason: capital(concept.key) };
  }
  return { score: 0, reason: null };
}

function colourScore(l: ListingEntity, wanted: string[]): { score: number; reason: string | null } {
  const own: Array<{ name: string; lab: Lab }> = (l.color || [])
    .map((c) => resolveColourName(c))
    .filter((c): c is string => !!c)
    .map((name) => ({ name, lab: labOf(name) }));
  if (!own.length) return { score: 0, reason: null };
  let total = 0;
  let bestReason: { sim: number; text: string } | null = null;
  for (const w of wanted) {
    const target = labOf(w);
    let best = 0;
    for (const o of own) best = Math.max(best, colourSimilarity(target, o.lab));
    total += best;
    if (best >= 0.4 && (!bestReason || best > bestReason.sim)) {
      bestReason = { sim: best, text: best >= 0.85 ? capital(w) : `Close to ${w}` };
    }
  }
  return { score: total / wanted.length, reason: bestReason?.text ?? null };
}

/** Each style word: 1 if the garment mentions it, 0.7 for a related word ("boxy" for "oversized"). */
function styleScore(words: Set<string>, keywords: string[]): { score: number; reasons: string[] } {
  let total = 0;
  const reasons: string[] = [];
  for (const k of keywords) {
    if (words.has(k)) {
      total += 1;
      reasons.push(capital(k));
    } else if ([...synonymsOf(k)].some((s) => words.has(s))) {
      total += 0.7;
      reasons.push(`${capital(k)} style`);
    }
  }
  return { score: total / keywords.length, reasons };
}

function limitReasons(l: ListingEntity, intent: StyleIntent): string[] {
  const reasons: string[] = [];
  if (intent.sizes.length) reasons.push(isFreeSize(l.size) ? 'Free size' : `Size ${l.size}`);
  if (intent.maxPrice !== null && isNum(l.salePrice)) reasons.push(`${taka(l.salePrice)}, within budget`);
  if (intent.maxRentalPerDay !== null && isNum(l.rentalPricePerDay)) reasons.push(`${taka(l.rentalPricePerDay)}/day to rent`);
  if (intent.maxSwapCredits !== null && isNum(l.swapCredits)) reasons.push(`${l.swapCredits} swap credits`);
  return reasons;
}

export function scoreListing(l: ListingEntity, intent: StyleIntent): RankedListing & { garment: number; explained: boolean } {
  const titleWords = new Set(tokenize(l.title || ''));
  const parts: Array<[number, number]> = []; // [weight, score]
  const reasons: string[] = [];

  let garment = 0;
  if (intent.garments.length || intent.categories.length) {
    const g = garmentScore(l, intent, titleWords);
    garment = g.score;
    parts.push([WEIGHTS.garment, g.score]);
    if (g.reason) reasons.push(g.reason);
  }
  if (intent.colours.length) {
    const c = colourScore(l, intent.colours);
    parts.push([WEIGHTS.colour, c.score]);
    if (c.reason) reasons.push(c.reason);
  }
  if (intent.keywords.length) {
    const s = styleScore(listingWords(l), intent.keywords);
    parts.push([WEIGHTS.style, s.score]);
    reasons.push(...s.reasons);
  }

  const weight = parts.reduce((s, [w]) => s + w, 0);
  // At least one stated wish (type, colour or style) must visibly match.
  const explained = weight === 0 || reasons.length > 0;
  // Only limits were given ("anything under ৳1,000"): every garment within them fits fully.
  const score = weight ? parts.reduce((s, [w, v]) => s + w * v, 0) / weight : 1;
  return {
    listing: l,
    match: Math.round(score * 100),
    reasons: [...reasons, ...limitReasons(l, intent)].slice(0, MAX_REASONS),
    garment,
    explained,
  };
}

const lowestPrice = (l: ListingEntity) => [l.salePrice, l.rentalPricePerDay, l.swapCredits].find(isNum) ?? Infinity;
const createdAt = (l: ListingEntity) => new Date(l.createdAt as unknown as string).getTime() || 0;

const namesGarment = (intent: StyleIntent) => intent.garments.length > 0 || intent.categories.length > 0;
const garmentName = (intent: StyleIntent) => (intent.garments.length ? intent.garments : intent.categories).join(' or ');

/** Explain what to change when the limits leave nothing to show. */
function suggest(listings: ListingEntity[], intent: StyleIntent): string[] {
  // When a garment type was named, the hints are about that type ("the cheapest denim").
  const sameType = listings.filter((l) => scoreListing(l, intent).garment > 0);
  const candidates = namesGarment(intent) && sameType.length ? sameType : listings;
  const without = (patch: Partial<StyleIntent>) => candidates.filter((l) => withinLimits(l, { ...intent, ...patch }));
  const tips: string[] = [];
  if (namesGarment(intent) && !sameType.length) tips.push(`There is no ${garmentName(intent)} on ReWear right now.`);
  if (intent.maxPrice !== null) {
    const cheaper = without({ maxPrice: null, minPrice: null }).filter((l) => isNum(l.salePrice) && l.modes.includes('buy'));
    if (cheaper.length) {
      const lowest = Math.min(...cheaper.map((l) => l.salePrice!));
      tips.push(`Nothing is ${taka(intent.maxPrice)} or less. The lowest price for this search is ${taka(lowest)}.`);
    }
  }
  if (intent.maxRentalPerDay !== null) {
    const rentable = without({ maxRentalPerDay: null, minRentalPerDay: null }).filter((l) => isNum(l.rentalPricePerDay) && l.modes.includes('rent'));
    if (rentable.length) {
      const lowest = Math.min(...rentable.map((l) => l.rentalPricePerDay!));
      tips.push(`Nothing rents for ${taka(intent.maxRentalPerDay)}/day or less. The lowest daily rent for this search is ${taka(lowest)}.`);
    }
  }
  if (intent.sizes.length && without({ sizes: [] }).length) tips.push(`Nothing is in size ${intent.sizes.join(' or ')} right now. Try without the size.`);
  if (intent.conditions.length && without({ conditions: [] }).length) tips.push('Try allowing any condition.');
  if (intent.modes.length && without({ modes: [] }).length) tips.push(`Nothing fits to ${intent.modes.join(' or ')}. Try any way of getting it.`);
  if (intent.gender && without({ gender: null }).length) tips.push(`Nothing fits for ${intent.gender.toLowerCase()} right now.`);
  if (!tips.length) tips.push('Try fewer or simpler words, for example "denim jacket" or "red top under 1500".');
  return tips;
}

export function rankListings(listings: ListingEntity[], intent: StyleIntent, limit: number): RankOutcome & { total: number } {
  const allowed = listings.filter((l) => withinLimits(l, intent));
  let scored = allowed.map((l) => scoreListing(l, intent));

  let garmentRelaxed = false;
  if (namesGarment(intent)) {
    const sameType = scored.filter((s) => s.garment > 0);
    if (sameType.length) {
      scored = sameType;
    } else if (intent.colours.length || intent.keywords.length) {
      // None of that type: rank the others by colour and style alone, and say so.
      garmentRelaxed = true;
      scored = allowed.map((l) => scoreListing(l, { ...intent, garments: [], categories: [] }));
    }
  }
  const kept = scored.filter((s) => s.match >= MIN_SCORE * 100 && s.explained);

  kept.sort(
    (a, b) =>
      b.match - a.match ||
      (intent.preferLowPrice ? lowestPrice(a.listing) - lowestPrice(b.listing) : 0) ||
      createdAt(b.listing) - createdAt(a.listing) ||
      String(a.listing.id).localeCompare(String(b.listing.id)),
  );

  const results = kept.slice(0, limit).map(({ listing, match, reasons }) => ({ listing, match, reasons }));
  let suggestions: string[] = [];
  if (!kept.length) {
    if (!allowed.length || (namesGarment(intent) && !scored.some((s) => s.garment > 0))) suggestions = suggest(listings, intent);
    else suggestions = ['No garment is close enough to your description. Try different words.'];
  }
  return { results, total: kept.length, garmentRelaxed: garmentRelaxed && kept.length > 0, suggestions };
}
