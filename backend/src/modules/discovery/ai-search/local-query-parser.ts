// Member 2 - Feature 7: the built-in natural-language parser.
// Used whenever Gemini is not configured or does not answer, so search always works.
// It reads a request such as "black oversized jacket under ৳2,000" in fixed steps:
// limits first (condition, size, gender, mode, price), then colours, then garment and style words.
import { ListingCondition, ListingMode } from '../../listings/entities/listing.entity';
import { IntentGender, StyleIntent, Vocabulary, emptyIntent, MAX_KEYWORDS } from './style-intent';
import {
  COLOUR_ALIASES,
  COLOUR_HEX,
  canonicalColour,
  categoriesForGarment,
  isGarmentWord,
  tokenize,
} from './style-vocabulary';

export const MAX_QUERY_LENGTH = 200;

const STOP_WORDS = new Set(
  (
    'a an the i im me my mine we us our you your u it its this that these those is are was be am ' +
    'want wanna need needs looking look find show search get give got buy buying ' +
    'something some any anything thing things stuff item items piece pieces clothes clothing cloth outfit outfits wear wearing worn ' +
    'for with in on of to and or but at by from as about around near like similar same kind type sort ' +
    'please pls plz can could would should will do does have has had any some very really just also too ' +
    'nice cool cute pretty beautiful stylish best good great lovely awesome perfect new old ' +
    'dark deep pale bright pastel colour color coloured colored shade tone ' +
    'size sized price priced cost costs budget taka tk bdt rs credit credits day daily per ' +
    'campus university uni student students class classes college daily wear one ones please thanks thank ' +
    'what which who where when how why there here then than more less most least much many all everything hello hey hi'
  ).split(/\s+/),
);

const CHEAP_WORDS = /\b(?:cheap|cheaper|cheapest|affordable|budget[- ]friendly|low[- ]cost|inexpensive|bargain)\b/g;

const CONDITION_RULES: Array<[RegExp, ListingCondition[]]> = [
  [/\b(?:brand[- ]new|new with tags|nwt|with tags|tags attached|unworn|never worn)\b/g, ['Brand New w/ Tags']],
  [/\b(?:like[- ]new|mint|barely worn|almost new|excellent condition)\b/g, ['Brand New w/ Tags', 'Like New']],
  [/\b(?:good condition|gently used|decent condition)\b/g, ['Brand New w/ Tags', 'Like New', 'Good']],
];

const SIZE_WORDS: Record<string, string> = {
  xxs: 'XXS', xs: 'XS', s: 'S', m: 'M', l: 'L', xl: 'XL', xxl: 'XXL', xxxl: 'XXXL',
  small: 'S', medium: 'M', large: 'L', 'extra small': 'XS', 'extra large': 'XL',
};
const SIZE_LETTER = '(xxs|xs|s|m|l|xl|xxl|xxxl)';
const SIZE_RULES: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [/\b(?:free ?size|one ?size)\b/g, () => 'Free Size'],
  [new RegExp(`\\b(?:size|sz)\\s*${SIZE_LETTER}\\b`, 'g'), (m) => SIZE_WORDS[m[1]]],
  [new RegExp(`\\b${SIZE_LETTER}\\s*size\\b`, 'g'), (m) => SIZE_WORDS[m[1]]],
  [/\b(?:size|sz|waist)\s*(\d{2})\b/g, (m) => m[1]],
  [/\b(\d{2})\s*(?:inch(?:es)?\s*)?waist\b/g, (m) => m[1]],
  [/\b(extra small|extra large)\b/g, (m) => SIZE_WORDS[m[1]]],
  [/\b(small|medium|large)\b/g, (m) => SIZE_WORDS[m[1]]],
  [/\b(xxs|xs|xl|xxl|xxxl)\b/g, (m) => SIZE_WORDS[m[1]]],
];

const GENDER_RULES: Array<[RegExp, IntentGender]> = [
  [/\b(?:women|womens|women's|woman|female|ladies|lady|girls?|for her)\b/g, 'Women'],
  [/\b(?:men|mens|men's|man|male|guys?|boys?|gents|for him)\b/g, 'Men'],
];

const MODE_RULES: Array<[RegExp, ListingMode]> = [
  [/\b(?:rent|rental|renting|rented|borrow|borrowing|hire)\b/g, 'rent'],
  [/\b(?:swap|swapping|swaps|trade|trading|exchange|barter)\b/g, 'swap'],
  [/\b(?:to buy|for sale|purchase|own)\b/g, 'buy'],
];

// Amounts: "2000", "2,000", "2k", "2.5k", "৳2000", "tk 2000", "2000 taka", "2000/-".
// (?![a-z]) so "2000tk" is money but the "rs" in "trousers" is not; (k)\b so the k of
// "2000 kurta" is not read as thousands.
const CUR = String.raw`(?:৳|(?:tk|bdt|taka|rs)(?![a-z])\.?)`;
const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s?(k)\b)?`;
const AMT = String.raw`${CUR}?\s*${NUM}\s*(?:${CUR}|/-)?`;
const UNIT = String.raw`(\s*(?:/\s*day|per\s+day|a\s+day|each\s+day|daily|/\s*night|per\s+night)|\s*(?:swap\s+)?credits?)?`;
const MAX_WORDS = String.raw`(?:under|below|less than|lower than|cheaper than|max(?:imum)?|up ?to|upto|within|at most|no more than|not more than|budget(?:\s+(?:of|is))?|<=?)`;
const MIN_WORDS = String.raw`(?:over|above|more than|at least|min(?:imum)?|starting (?:at|from)|>=?)`;
const PRICE_RULES: Array<{ re: RegExp; kind: 'range' | 'max' | 'min' | 'bare' }> = [
  { re: new RegExp(`\\bbetween\\s+${AMT}\\s+and\\s+${AMT}${UNIT}`, 'g'), kind: 'range' },
  { re: new RegExp(`(?:\\bfrom\\s+)?${AMT}\\s*(?:-|–|to)\\s*${AMT}${UNIT}`, 'g'), kind: 'range' },
  { re: new RegExp(`${MAX_WORDS}\\s*${AMT}${UNIT}`, 'g'), kind: 'max' },
  { re: new RegExp(`${MIN_WORDS}\\s*${AMT}${UNIT}`, 'g'), kind: 'min' },
  // A lone amount only counts when it is clearly money: "৳1500", "1500tk", "2k".
  { re: new RegExp(`(?:${CUR}\\s*${NUM}|${NUM}\\s*(?:${CUR}|/-)|\\b(\\d+(?:\\.\\d+)?)\\s?(k)\\b)${UNIT}`, 'g'), kind: 'bare' },
];

const toAmount = (digits: string | undefined, k: string | undefined) => {
  if (!digits) return null;
  const n = Number(digits.replace(/,/g, '')) * (k ? 1000 : 1);
  return Number.isFinite(n) ? n : null;
};

/** Which price an amount limits: purchase, daily rent, or swap credits. */
function priceUnit(unit: string | undefined, modes: ListingMode[]): 'buy' | 'rent' | 'swap' {
  if (unit && /day|daily|night/.test(unit)) return 'rent';
  if (unit && /credit/.test(unit)) return 'swap';
  if (modes.length === 1 && modes[0] !== 'buy') return modes[0];
  return 'buy';
}

const PRICE_KEYS = {
  buy: ['minPrice', 'maxPrice'],
  rent: ['minRentalPerDay', 'maxRentalPerDay'],
  swap: ['minSwapCredits', 'maxSwapCredits'],
} as const;

// Two-word colour names are matched before single words ("navy blue" is navy, not blue).
const COLOUR_PHRASES = [...Object.keys(COLOUR_HEX), ...Object.keys(COLOUR_ALIASES)].sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
const COLOUR_RE = new RegExp(`\\b(?:${COLOUR_PHRASES.map(escape).join('|')})\\b`, 'g');

/** Run a global regex over `text`, blanking each match so later steps do not read it again. */
function consume(text: string, re: RegExp, onMatch: (m: RegExpExecArray) => void): string {
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    onMatch(m);
    out += text.slice(last, m.index) + ' ';
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  return out + text.slice(last);
}

const unique = <T>(values: T[]) => Array.from(new Set(values));

export function parseQueryLocally(query: string, vocab: Vocabulary): StyleIntent {
  const intent = emptyIntent();
  let text = ` ${query.slice(0, MAX_QUERY_LENGTH).toLowerCase().normalize('NFKC').replace(/\s+/g, ' ')} `;

  for (const [re, conditions] of CONDITION_RULES) {
    text = consume(text, re, () => {
      // Several phrases: keep the strictest one.
      if (!intent.conditions.length || conditions.length < intent.conditions.length) intent.conditions = conditions;
    });
  }

  const sizes: string[] = [];
  for (const [re, label] of SIZE_RULES) text = consume(text, re, (m) => sizes.push(label(m)));
  // Use the catalogue's own spelling when it has the size ("free size" -> "Free Size").
  intent.sizes = unique(sizes.map((s) => vocab.sizes.find((v) => v.toLowerCase() === s.toLowerCase()) ?? s));

  const genders = new Set<IntentGender>();
  for (const [re, gender] of GENDER_RULES) text = consume(text, re, () => genders.add(gender));
  intent.gender = genders.size === 1 ? [...genders][0] : null;

  const modes = new Set<ListingMode>();
  for (const [re, mode] of MODE_RULES) text = consume(text, re, () => modes.add(mode));
  intent.modes = [...modes];

  for (const { re, kind } of PRICE_RULES) {
    text = consume(text, re, (m) => {
      const groups = m.slice(1);
      const unit = groups[groups.length - 1];
      const [minKey, maxKey] = PRICE_KEYS[priceUnit(unit, intent.modes)];
      if (kind === 'range') {
        const a = toAmount(groups[0], groups[1]);
        const b = toAmount(groups[2], groups[3]);
        if (a === null || b === null) return;
        intent[minKey] = Math.min(a, b);
        intent[maxKey] = Math.max(a, b);
      } else if (kind === 'bare') {
        // Three alternatives, two groups each: use the one that matched.
        const at = [0, 2, 4].find((i) => groups[i] !== undefined) ?? 0;
        const value = toAmount(groups[at], groups[at + 1]);
        if (value !== null && intent[maxKey] === null) intent[maxKey] = value;
      } else {
        const value = toAmount(groups[0], groups[1]);
        if (value !== null) intent[kind === 'max' ? maxKey : minKey] = value;
      }
    });
  }
  text = consume(text, CHEAP_WORDS, () => (intent.preferLowPrice = true));

  // "not striped", "without a hood": the word after a negation is never used as a wish.
  text = consume(text, /\b(?:not|no|without|except|non)\s+(?:a\s+|an\s+)?[a-z]+/g, () => undefined);

  const colours: string[] = [];
  text = consume(text, COLOUR_RE, (m) => {
    const c = canonicalColour(m[0]);
    if (c) colours.push(c);
  });
  intent.colours = unique(colours).slice(0, 4);

  const garments: string[] = [];
  const keywords: string[] = [];
  for (const word of tokenize(text)) {
    if (isGarmentWord(word)) garments.push(word);
    else if (!STOP_WORDS.has(word) && word.length >= 3 && /[a-z]/.test(word)) keywords.push(word);
  }
  intent.garments = unique(garments).slice(0, 4);
  intent.keywords = unique(keywords).slice(0, MAX_KEYWORDS);

  const categories = intent.garments.flatMap((g) => categoriesForGarment(g, vocab.categories));
  // A word that names a catalogue category ("ethnic" -> "Ethnic & Fusion") selects it too.
  for (const category of vocab.categories) {
    const words = tokenize(category).filter((w) => w.length >= 4);
    if (intent.keywords.some((k) => words.includes(k))) categories.push(category);
  }
  intent.categories = unique(categories);
  return intent;
}
