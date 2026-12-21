// Member 2 - Feature 7: AI Visual & Natural-Language Search.
// The words ReWear understands, and the colour maths used to compare colours.
// Both the Gemini path and the built-in parser map everything onto this vocabulary,
// so the matcher only ever sees values it knows how to compare.

export interface GarmentConcept {
  key: string;
  /** Words a shopper might type. Singular, except words that only exist in the plural. */
  words: string[];
  /** A catalogue category belongs to this concept when its name contains one of these. */
  categoryHints: string[];
}

export const GARMENT_CONCEPTS: GarmentConcept[] = [
  {
    key: 'outerwear',
    words: ['jacket', 'coat', 'blazer', 'parka', 'overcoat', 'windbreaker', 'bomber', 'puffer', 'trench', 'shawl', 'poncho', 'cape', 'shacket', 'outerwear'],
    categoryHints: ['outerwear', 'jacket', 'coat'],
  },
  {
    key: 'knitwear',
    words: ['sweater', 'jumper', 'pullover', 'cardigan', 'turtleneck', 'knitwear', 'sweatshirt', 'hoodie'],
    categoryHints: ['knit', 'sweater'],
  },
  { key: 'denim', words: ['jeans', 'denim'], categoryHints: ['denim', 'jean'] },
  {
    key: 'bottoms',
    words: ['pants', 'trousers', 'chinos', 'cargos', 'joggers', 'shorts', 'slacks', 'leggings', 'palazzo', 'bottoms'],
    categoryHints: ['pant', 'trouser', 'bottom', 'short'],
  },
  {
    key: 'tops',
    words: ['shirt', 'tshirt', 'tee', 'top', 'blouse', 'polo', 'tunic', 'tank', 'camisole'],
    categoryHints: ['top', 'shirt', 'tee', 'blouse'],
  },
  { key: 'vests', words: ['vest', 'waistcoat'], categoryHints: ['vest'] },
  {
    key: 'ethnic',
    words: ['saree', 'sari', 'panjabi', 'punjabi', 'kurta', 'kurti', 'salwar', 'kameez', 'lehenga', 'sherwani', 'dupatta', 'fatua'],
    categoryHints: ['ethnic', 'fusion', 'traditional', 'saree', 'panjabi'],
  },
  { key: 'dresses', words: ['dress', 'gown', 'frock', 'maxi', 'jumpsuit'], categoryHints: ['dress', 'gown'] },
  { key: 'skirts', words: ['skirt'], categoryHints: ['skirt'] },
  { key: 'footwear', words: ['shoe', 'shoes', 'sneaker', 'sneakers', 'sandal', 'sandals', 'boot', 'boots', 'heels'], categoryHints: ['shoe', 'footwear', 'sneaker'] },
  { key: 'accessories', words: ['scarf', 'bag', 'tote', 'hat', 'cap', 'belt'], categoryHints: ['accessor', 'bag', 'scarf'] },
];

const GARMENT_WORD_TO_CONCEPT = new Map<string, GarmentConcept>();
for (const concept of GARMENT_CONCEPTS) for (const w of concept.words) GARMENT_WORD_TO_CONCEPT.set(w, concept);

export const garmentConceptOf = (word: string) => GARMENT_WORD_TO_CONCEPT.get(word);
export const isGarmentWord = (word: string) => GARMENT_WORD_TO_CONCEPT.has(word);

/** Catalogue categories that belong to the same concept as a garment word. */
export function categoriesForGarment(word: string, catalogCategories: string[]): string[] {
  const concept = garmentConceptOf(word);
  if (!concept) return [];
  return catalogCategories.filter((c) => {
    const name = c.toLowerCase();
    return concept.categoryHints.some((h) => name.includes(h)) || concept.words.some((w) => name.includes(w));
  });
}

// ---- Colours ----
// The first block is ReWear's own palette (the colour names sellers pick); the rest are
// everyday colour words. Values are sRGB hex.
export const COLOUR_HEX: Record<string, string> = {
  'deep plum': '#542747',
  'burnt orange': '#A94F2C',
  'soft tangerine': '#E58B51',
  'tangerine accent': '#E58B51',
  'peach blush': '#E9C7B7',
  'warm cream': '#FFF5EB',
  espresso: '#38302F',
  'olive green': '#708238',
  'indigo navy': '#26315A',
  black: '#111111',
  white: '#F7F7F7',
  'off white': '#F2EEE3',
  grey: '#8A8A8A',
  charcoal: '#36454F',
  silver: '#C0C0C0',
  red: '#C0392B',
  maroon: '#7B1E1E',
  burgundy: '#800020',
  pink: '#E89AB0',
  rose: '#C9737F',
  peach: '#F3B49F',
  coral: '#F08070',
  orange: '#E67E22',
  rust: '#A94F2C',
  tangerine: '#E58B51',
  mustard: '#D4A017',
  yellow: '#F1C40F',
  gold: '#C9A227',
  beige: '#D8C3A5',
  cream: '#F5EBDC',
  ivory: '#FFFFF0',
  khaki: '#BDB76B',
  tan: '#C19A6B',
  camel: '#C19A6B',
  brown: '#6F4E37',
  chocolate: '#4E2E1F',
  olive: '#708238',
  green: '#2E8B57',
  mint: '#98E2C6',
  teal: '#008080',
  turquoise: '#40E0D0',
  blue: '#2E64BF',
  'sky blue': '#87CEEB',
  navy: '#1F2A44',
  indigo: '#2E3A6E',
  purple: '#7D3C98',
  plum: '#542747',
  lavender: '#B57EDC',
  lilac: '#C8A2C8',
  magenta: '#C2185B',
};

/** Other spellings of the colour words above. */
export const COLOUR_ALIASES: Record<string, string> = {
  gray: 'grey',
  'navy blue': 'navy',
  'off-white': 'off white',
  offwhite: 'off white',
  wine: 'burgundy',
  violet: 'purple',
  aubergine: 'plum',
  'light blue': 'sky blue',
  'baby blue': 'sky blue',
};

/** Colours a photo is reduced to by the built-in analyser (broad families only). */
export const PHOTO_COLOURS = [
  'black', 'white', 'grey', 'red', 'maroon', 'pink', 'peach', 'orange', 'mustard', 'beige',
  'cream', 'brown', 'olive', 'green', 'teal', 'blue', 'navy', 'purple', 'plum',
];

export const ALL_COLOUR_NAMES = Object.keys(COLOUR_HEX);

export function canonicalColour(name: string): string | null {
  const n = name.toLowerCase().trim().replace(/\s+/g, ' ');
  if (COLOUR_HEX[n]) return n;
  if (COLOUR_ALIASES[n]) return COLOUR_ALIASES[n];
  return null;
}

/** Colour of a seller-entered name such as "Deep Plum" or "Tangerine Accent". */
export function resolveColourName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  const exact = canonicalColour(name);
  if (exact) return exact;
  // Fall back to the last colour word inside the name ("Washed Indigo" -> indigo).
  const words = name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    const two = i > 0 ? canonicalColour(`${words[i - 1]} ${words[i]}`) : null;
    if (two) return two;
    const one = canonicalColour(words[i]);
    if (one) return one;
  }
  return null;
}

// ---- Colour maths: sRGB -> CIELAB, compared with the CIE76 distance ----
export type Lab = [number, number, number];
export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgbToLab([r, g, b]: Rgb): Lab {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  // D65 white point
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export const deltaE = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const LAB_CACHE = new Map<string, Lab>();
export function labOf(colourName: string): Lab {
  let lab = LAB_CACHE.get(colourName);
  if (!lab) {
    lab = rgbToLab(hexToRgb(COLOUR_HEX[colourName]));
    LAB_CACHE.set(colourName, lab);
  }
  return lab;
}

/**
 * 1 for the same colour, falling to 0 at a distance of 50 (clearly different colours).
 * Example: black vs espresso ≈ 0.7, black vs deep plum ≈ 0.4, black vs cream = 0.
 */
export const colourSimilarity = (a: Lab, b: Lab) => Math.max(0, 1 - deltaE(a, b) / 50);

export function nearestColour(lab: Lab, names: string[] = PHOTO_COLOURS): string {
  let best = names[0];
  let bestDistance = Infinity;
  for (const name of names) {
    const d = deltaE(lab, labOf(name));
    if (d < bestDistance) {
      bestDistance = d;
      best = name;
    }
  }
  return best;
}

// ---- Style words: words in the same group count as related ----
export const STYLE_SYNONYMS: string[][] = [
  ['oversized', 'oversize', 'baggy', 'loose', 'boxy', 'relaxed'],
  ['vintage', 'retro', '90s', 'y2k', 'classic', 'heritage'],
  ['warm', 'winter', 'cozy', 'cosy', 'wool', 'woollen', 'woolen', 'knit', 'knitted', 'fleece', 'thermal'],
  ['summer', 'light', 'lightweight', 'breathable', 'linen', 'airy'],
  ['formal', 'office', 'tailored', 'smart', 'structured'],
  ['casual', 'everyday', 'relaxed'],
  ['traditional', 'ethnic', 'desi', 'cultural', 'heritage', 'handloom', 'jamdani'],
  ['embroidered', 'embroidery', 'handcrafted', 'handmade', 'artisan', 'artisanal', 'motif'],
  ['festive', 'party', 'wedding', 'eid', 'celebration'],
  ['sustainable', 'eco', 'organic', 'recycled', 'circular', 'conscious'],
  ['slim', 'fitted', 'skinny'],
  ['cropped', 'crop'],
  ['striped', 'stripe', 'stripes'],
  ['floral', 'flower', 'flowers'],
  ['checked', 'check', 'checks', 'plaid', 'checkered', 'tartan'],
  ['corduroy', 'cord', 'ribbed'],
  ['cargo', 'utility', 'pocket', 'pockets'],
];

const SYNONYMS = new Map<string, Set<string>>();
for (const group of STYLE_SYNONYMS) {
  for (const w of group) {
    const set = SYNONYMS.get(w) ?? new Set<string>();
    for (const other of group) if (other !== w) set.add(other);
    SYNONYMS.set(w, set);
  }
}
export const synonymsOf = (word: string): Set<string> => SYNONYMS.get(word) ?? new Set();

// ---- Word handling ----
const PLURAL_ONLY = new Set(['jeans', 'pants', 'trousers', 'shorts', 'chinos', 'leggings', 'joggers', 'slacks', 'cargos', 'bottoms', 'shoes', 'sneakers', 'sandals', 'boots', 'heels', 'glasses', 'dress', 'press', 'canvas', 'chess']);

/** Lower-case singular form used for every comparison ("Jackets" -> "jacket"). */
export function normalizeWord(raw: string): string {
  let w = raw.toLowerCase().replace(/['’]s$/, '').replace(/[^a-z0-9]/g, '');
  if (w.length <= 3 || PLURAL_ONLY.has(w)) return w;
  if (w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (/(sses|ches|shes|xes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  return w;
}

export const tokenize = (text: string) =>
  text
    .split(/[^A-Za-z0-9'’]+/)
    .map(normalizeWord)
    .filter(Boolean);
