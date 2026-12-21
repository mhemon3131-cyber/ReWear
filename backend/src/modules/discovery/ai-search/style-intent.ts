// Member 2 - Feature 7: the "style intent" model.
// Whatever understood the request (Gemini or the built-in parser), the result is a
// StyleIntent. Gemini's answer is untrusted: sanitizeIntent() keeps only values from
// ReWear's own vocabulary and catalogue before anything is matched.
import { ListingCondition, ListingMode } from '../../listings/entities/listing.entity';
import { MAX_AMOUNT } from '../dto/search-listings.dto';
import { canonicalColour, categoriesForGarment, isGarmentWord, normalizeWord, resolveColourName } from './style-vocabulary';

export const INTENT_CONDITIONS: ListingCondition[] = ['Brand New w/ Tags', 'Like New', 'Good', 'Fair'];
export const INTENT_MODES: ListingMode[] = ['buy', 'swap', 'rent'];
export const INTENT_GENDERS = ['Men', 'Women'] as const;
export type IntentGender = (typeof INTENT_GENDERS)[number];

export const PRICE_FIELDS = ['minPrice', 'maxPrice', 'minRentalPerDay', 'maxRentalPerDay', 'minSwapCredits', 'maxSwapCredits'] as const;
export type PriceField = (typeof PRICE_FIELDS)[number];

export interface StyleIntent {
  // Soft: these rank results.
  garments: string[]; // garment words the shopper used, e.g. ['jacket']
  categories: string[]; // catalogue categories, e.g. ['Outerwear']
  colours: string[]; // vocabulary colour names, e.g. ['black']
  keywords: string[]; // other style words, e.g. ['oversized', 'vintage']
  // Hard: a garment that breaks one of these is never shown.
  sizes: string[];
  conditions: ListingCondition[];
  modes: ListingMode[];
  gender: IntentGender | null;
  minPrice: number | null;
  maxPrice: number | null;
  minRentalPerDay: number | null;
  maxRentalPerDay: number | null;
  minSwapCredits: number | null;
  maxSwapCredits: number | null;
  /** "cheap", "affordable": among equally good matches, cheaper first. */
  preferLowPrice: boolean;
}

export const emptyIntent = (): StyleIntent => ({
  garments: [],
  categories: [],
  colours: [],
  keywords: [],
  sizes: [],
  conditions: [],
  modes: [],
  gender: null,
  minPrice: null,
  maxPrice: null,
  minRentalPerDay: null,
  maxRentalPerDay: null,
  minSwapCredits: null,
  maxSwapCredits: null,
  preferLowPrice: false,
});

/** What the catalogue currently contains; AI answers are checked against it. */
export interface Vocabulary {
  categories: string[];
  sizes: string[];
}

export const MAX_KEYWORDS = 6;
const unique = <T>(values: T[]) => Array.from(new Set(values));
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function amount(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) return null;
  return Math.round(n * 100) / 100;
}

/** Match a label case-insensitively against a list, returning the list's spelling. */
const pick = (label: string, options: readonly string[]) => options.find((o) => o.toLowerCase() === label.trim().toLowerCase());

/**
 * Turn an untrusted object (Gemini's JSON) into a valid StyleIntent. Anything outside the
 * vocabulary or catalogue is dropped, numbers are range-checked, and min/max pairs that
 * contradict each other are discarded.
 */
export function sanitizeIntent(raw: unknown, vocab: Vocabulary): StyleIntent {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const intent = emptyIntent();

  intent.garments = unique(strings(r.garments).map(normalizeWord).filter(isGarmentWord)).slice(0, 4);
  const categories = strings(r.categories).map((c) => pick(c, vocab.categories)).filter((c): c is string => !!c);
  // A garment word implies its categories even when the AI forgot to list them.
  const implied = intent.garments.flatMap((g) => categoriesForGarment(g, vocab.categories));
  intent.categories = unique([...categories, ...implied]);

  intent.colours = unique(
    strings(r.colours ?? r.colors)
      .map((c) => canonicalColour(c) ?? resolveColourName(c))
      .filter((c): c is string => !!c),
  ).slice(0, 4);

  intent.keywords = unique(
    strings(r.keywords)
      .flatMap((k) => k.split(/[^A-Za-z0-9]+/))
      .map(normalizeWord)
      .filter((k) => /^[a-z0-9]{3,24}$/.test(k) && !isGarmentWord(k) && !canonicalColour(k)),
  ).slice(0, MAX_KEYWORDS);

  intent.sizes = unique(strings(r.sizes).map((s) => pick(s, vocab.sizes) ?? s.trim()).filter((s) => /^[A-Za-z0-9 ]{1,12}$/.test(s))).slice(0, 4);
  intent.conditions = unique(strings(r.conditions).map((c) => pick(c, INTENT_CONDITIONS)).filter((c): c is ListingCondition => !!c));
  intent.modes = unique(strings(r.modes).map((m) => pick(m, INTENT_MODES)).filter((m): m is ListingMode => !!m));
  intent.gender = typeof r.gender === 'string' ? ((pick(r.gender, INTENT_GENDERS) as IntentGender) ?? null) : null;

  for (const field of PRICE_FIELDS) intent[field] = amount(r[field]);
  for (const [min, max] of [['minPrice', 'maxPrice'], ['minRentalPerDay', 'maxRentalPerDay'], ['minSwapCredits', 'maxSwapCredits']] as const) {
    if (intent[min] !== null && intent[max] !== null && intent[min]! > intent[max]!) {
      intent[min] = null;
      intent[max] = null;
    }
  }
  intent.preferLowPrice = r.preferLowPrice === true;
  return intent;
}

/**
 * Combine what was read from the text with what was seen in the photo. The shopper's words
 * win: "this in black" keeps the photo's garment but uses black. Limits (price, size,
 * condition, mode) can only come from the text.
 */
export function mergeIntents(text: StyleIntent, photo: StyleIntent): StyleIntent {
  return {
    ...text,
    garments: text.garments.length ? text.garments : photo.garments,
    categories: text.categories.length ? text.categories : photo.categories,
    colours: text.colours.length ? text.colours : photo.colours,
    keywords: unique([...text.keywords, ...photo.keywords]).slice(0, MAX_KEYWORDS),
  };
}

export const hasAnyCriteria = (i: StyleIntent) =>
  i.garments.length + i.categories.length + i.colours.length + i.keywords.length + i.sizes.length + i.conditions.length + i.modes.length > 0 ||
  i.gender !== null ||
  i.preferLowPrice ||
  PRICE_FIELDS.some((f) => i[f] !== null);

const taka = (n: number) => `৳${n.toLocaleString('en-US')}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const range = (min: number | null, max: number | null, fmt: (n: number) => string) =>
  min !== null && max !== null ? `${fmt(min)}–${fmt(max)}` : max !== null ? `under ${fmt(max)}` : `over ${fmt(min!)}`;

export interface IntentChip {
  kind: 'garment' | 'colour' | 'style' | 'size' | 'condition' | 'mode' | 'gender' | 'price';
  label: string;
}

/** Short labels that show the shopper what was understood. */
export function describeIntent(i: StyleIntent): IntentChip[] {
  const chips: IntentChip[] = [];
  const garments = i.garments.length ? i.garments.map(capital) : i.categories;
  for (const g of garments) chips.push({ kind: 'garment', label: g });
  for (const c of i.colours) chips.push({ kind: 'colour', label: capital(c) });
  for (const k of i.keywords) chips.push({ kind: 'style', label: capital(k) });
  if (i.gender) chips.push({ kind: 'gender', label: i.gender === 'Men' ? "Men's or unisex" : "Women's or unisex" });
  for (const s of i.sizes) chips.push({ kind: 'size', label: /size/i.test(s) ? s : `Size ${s}` });
  if (i.conditions.length) chips.push({ kind: 'condition', label: i.conditions.length === 1 ? i.conditions[0] : `${i.conditions[i.conditions.length - 1]} or better` });
  for (const m of i.modes) chips.push({ kind: 'mode', label: { buy: 'To buy', swap: 'To swap', rent: 'To rent' }[m] });
  if (i.minPrice !== null || i.maxPrice !== null) chips.push({ kind: 'price', label: capital(range(i.minPrice, i.maxPrice, taka)) });
  if (i.minRentalPerDay !== null || i.maxRentalPerDay !== null) chips.push({ kind: 'price', label: `Rent ${range(i.minRentalPerDay, i.maxRentalPerDay, (n) => `${taka(n)}/day`)}` });
  if (i.minSwapCredits !== null || i.maxSwapCredits !== null) chips.push({ kind: 'price', label: capital(range(i.minSwapCredits, i.maxSwapCredits, (n) => `${n} credits`)) });
  if (i.preferLowPrice) chips.push({ kind: 'price', label: 'Cheapest first' });
  return chips;
}

/** The parts of the intent that Feature 6's marketplace filters can express. */
export function toMarketplaceFilters(i: StyleIntent) {
  return {
    categories: i.categories,
    sizes: i.sizes,
    conditions: i.conditions,
    modes: i.modes,
    minPrice: i.minPrice,
    maxPrice: i.maxPrice,
    minRentalPerDay: i.minRentalPerDay,
    maxRentalPerDay: i.maxRentalPerDay,
    minSwapCredits: i.minSwapCredits,
    maxSwapCredits: i.maxSwapCredits,
  };
}
