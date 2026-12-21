// Member 2 - Feature 8: Personalized Fashion Discovery Feed (domain model).

/** Style choices the shopper makes explicitly. Empty lists / null mean "no preference". */
export interface FeedPreferences {
  categories: string[];
  sizes: string[];
  modes: string[];
  maxPrice: number | null;
}

export const EMPTY_PREFERENCES: Readonly<FeedPreferences> = Object.freeze({
  categories: [],
  sizes: [],
  modes: [],
  maxPrice: null,
});

export const INTERACTION_TYPES = ['checkout', 'swap', 'outfit'] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

/** One row per shopper + listing + type; repeats raise `count` instead of adding rows. */
export interface InteractionRecord {
  listingId: string;
  type: InteractionType;
  count: number;
  lastAt: Date;
}
