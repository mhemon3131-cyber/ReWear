import { HttpException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { SavePreferencesDto } from '../dto/feed.dto';
import { EMPTY_PREFERENCES, FeedPreferences, InteractionRecord, InteractionType } from '../entities/feed.entity';
import { WishlistItemRecord } from '../entities/wishlist.entity';
import { buildTasteProfile, rankListings, signalWeight, TasteSignal } from '../feed/feed-ranking';
import { LookbookIdentityService } from '../lookbooks/lookbook-identity.service';
import { SHOPPER_STORE, ShopperStore } from '../shopper/shopper.store';
import { MARKETPLACE_VISIBLE_STATUSES, MarketplaceSearchService } from './marketplace-search.service';

// Member 2 - Feature 8: Personalized Fashion Discovery Feed.
// This service collects the shopper's data; the ranking itself is in feed/feed-ranking.ts.

const DEFAULT_LIMIT = 8;

interface ShopperTaste {
  owner: string | null;
  preferences: FeedPreferences;
  wishlist: WishlistItemRecord[];
  interactions: InteractionRecord[];
  hidden: string[];
  /** Why a signed-in shopper is seeing the general feed, if that is the case. */
  notice: string | null;
}

@Injectable()
export class FeedService {
  constructor(
    @Inject(SHOPPER_STORE) private readonly store: ShopperStore,
    private readonly identity: LookbookIdentityService,
    private readonly search: MarketplaceSearchService,
  ) {}

  /** Signed-out visitors get the same feed ranked by popularity and freshness only. */
  async getFeed(user: string | undefined, limit = DEFAULT_LIMIT) {
    const taste = await this.loadTaste(user);
    const all = await this.search.getAllListingsReadOnly();
    const byId = new Map(all.map((l) => [l.id, l]));
    const now = new Date();

    const signals: TasteSignal[] = [];
    for (const item of taste.wishlist) {
      const listing = byId.get(item.listingId);
      if (listing) signals.push({ listing, weight: signalWeight('saved', item.createdAt, now) });
    }
    for (const i of taste.interactions) {
      const listing = byId.get(i.listingId);
      if (listing) signals.push({ listing, weight: signalWeight(i.type, i.lastAt, now, i.count) });
    }

    // Only garments the shopper can act on now: available, not their own and not hidden by them.
    const hidden = new Set(taste.hidden);
    const onSale = all.filter((l) => l.status === 'ACTIVE' && (!taste.owner || l.sellerId?.toLowerCase() !== taste.owner));
    const candidates = onSale.filter((l) => !hidden.has(l.id));

    const savedIds = new Set(taste.wishlist.map((i) => i.listingId));
    const ranked = rankListings(candidates, buildTasteProfile(signals, taste.preferences), { savedIds, limit, now });

    const { categories, sizes, modes, maxPrice } = taste.preferences;
    const hasPreferences = categories.length + sizes.length + modes.length > 0 || maxPrice !== null;
    const personalized = signals.length > 0 || hasPreferences;
    const visible = all.filter((l) => MARKETPLACE_VISIBLE_STATUSES.includes(l.status));
    const distinct = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

    return {
      personalized,
      notice: taste.notice,
      basis: { savedItems: taste.wishlist.length, interactions: taste.interactions.length, preferences: hasPreferences },
      items: ranked.map(({ listing, score, reasons }) => ({
        listing,
        reasons,
        match: personalized ? Math.round(score * 100) : null,
      })),
      total: candidates.length,
      hiddenCount: onSale.length - candidates.length,
      preferences: taste.preferences,
      options: {
        categories: distinct([...visible.map((l) => l.category), ...categories]),
        sizes: distinct([...visible.map((l) => l.size), ...sizes]),
      },
    };
  }

  async savePreferences(user: string | undefined, dto: SavePreferencesDto) {
    const owner = await this.open(user);
    const preferences: FeedPreferences = {
      categories: dto.categories ?? [],
      sizes: dto.sizes ?? [],
      modes: dto.modes ?? [],
      maxPrice: dto.maxPrice ?? null,
    };
    await this.store.savePreferences(owner, preferences);
    return { preferences };
  }

  async recordInteraction(user: string | undefined, listingId: string, type: InteractionType) {
    const owner = await this.open(user);
    await this.assertListingExists(listingId);
    await this.store.recordInteraction(owner, listingId, type);
  }

  async hide(user: string | undefined, listingId: string) {
    const owner = await this.open(user);
    await this.assertListingExists(listingId);
    await this.store.hideListing(owner, listingId);
  }

  async unhide(user: string | undefined, listingId?: string) {
    const owner = await this.open(user);
    await this.store.unhideListing(owner, listingId);
  }

  // -------------------------------------------------------------------------

  private async open(user: string | undefined): Promise<string> {
    const owner = this.identity.resolveUser(user);
    await this.store.ensureReady();
    return owner;
  }

  private async assertListingExists(listingId: string) {
    const all = await this.search.getAllListingsReadOnly();
    if (!all.some((l) => l.id === listingId)) throw new NotFoundException('This listing is not on the server.');
  }

  /**
   * A browsing page should not break because personal data is unavailable, so a signed-in
   * shopper then gets the general feed together with a notice that says why.
   */
  private async loadTaste(user: string | undefined): Promise<ShopperTaste> {
    const anonymous: ShopperTaste = {
      owner: null, preferences: { ...EMPTY_PREFERENCES }, wishlist: [], interactions: [], hidden: [], notice: null,
    };
    if (!user) return anonymous;
    try {
      const owner = await this.open(user);
      const [preferences, wishlist, interactions, hidden] = await Promise.all([
        this.store.getPreferences(owner),
        this.store.listWishlist(owner),
        this.store.listInteractions(owner),
        this.store.listHidden(owner),
      ]);
      return { owner, preferences: preferences ?? { ...EMPTY_PREFERENCES }, wishlist, interactions, hidden, notice: null };
    } catch (err) {
      if (!(err instanceof HttpException)) throw err;
      return { ...anonymous, notice: err.message };
    }
  }
}
