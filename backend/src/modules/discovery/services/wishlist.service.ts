import { BadRequestException, Inject, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { ListingEntity } from '../../listings/entities/listing.entity';
import { UpdateAlertSettingsDto } from '../dto/wishlist.dto';
import { availabilityOf } from '../entities/availability';
import { AlertSettings, PRICE_MODES, WishlistItemRecord } from '../entities/wishlist.entity';
import { LookbookIdentityService } from '../lookbooks/lookbook-identity.service';
import { SHOPPER_STORE, ShopperStore } from '../shopper/shopper.store';
import { checkWishlistItem, describeAlert, formatPrice, percentChange, pricesOf } from '../wishlist/wishlist-rules';
import { snapshotOf } from './lookbook.service';
import { MARKETPLACE_VISIBLE_STATUSES, MarketplaceSearchService } from './marketplace-search.service';

// Member 2 - Feature 9: Smart Wishlist & Price/Availability Alerts.
//
// Every request first compares the saved garments with the live listings and stores an alert
// for each change (rules in wishlist-rules.ts). The browser repeats the request regularly, so
// alerts appear while the page is open and changes made meanwhile are reported on return.

export const MAX_WISHLIST_ITEMS = 200;

/** Listings in these states are private to the seller; buyers keep seeing the saved details. */
const PRIVATE_STATUSES = ['DRAFT', 'ARCHIVED'];

@Injectable()
export class WishlistService implements OnModuleDestroy {
  constructor(
    @Inject(SHOPPER_STORE) private readonly store: ShopperStore,
    private readonly identity: LookbookIdentityService,
    private readonly search: MarketplaceSearchService,
  ) {}

  async onModuleDestroy() {
    await this.store.close();
  }

  async overview(user: string | undefined) {
    return this.buildOverview(await this.open(user));
  }

  /** Saving the same garment twice is harmless: the first save and its settings are kept. */
  async add(user: string | undefined, listingId: string) {
    const owner = await this.open(user);
    if (!(await this.store.getWishlistItem(owner, listingId))) {
      const listing = (await this.liveListings()).get(listingId);
      if (!listing || PRIVATE_STATUSES.includes(listing.status)) throw new NotFoundException('This listing is not on the marketplace.');
      if (!MARKETPLACE_VISIBLE_STATUSES.includes(listing.status)) {
        throw new BadRequestException(`"${listing.title}" is no longer available, so it cannot be saved.`);
      }
      if ((await this.store.listWishlist(owner)).length >= MAX_WISHLIST_ITEMS) {
        throw new BadRequestException(`A wishlist can hold at most ${MAX_WISHLIST_ITEMS} garments.`);
      }
      await this.store.addWishlistItem({
        ownerId: owner,
        listingId,
        snapshot: snapshotOf(listing),
        lastSeen: { availability: availabilityOf(listing), prices: pricesOf(listing) },
        settings: { notifyPriceDrop: true, notifyAvailability: true, target: null },
        createdAt: new Date(),
      });
    }
    return this.buildOverview(owner);
  }

  /** Removing a garment that is not saved is harmless. */
  async remove(user: string | undefined, listingId: string) {
    const owner = await this.open(user);
    await this.store.removeWishlistItem(owner, listingId);
    return this.buildOverview(owner);
  }

  async updateSettings(user: string | undefined, listingId: string, dto: UpdateAlertSettingsDto) {
    const owner = await this.open(user);
    const item = await this.store.getWishlistItem(owner, listingId);
    if (!item) throw new NotFoundException('This garment is not in your wishlist.');

    const settings: AlertSettings = {
      notifyPriceDrop: dto.notifyPriceDrop ?? item.settings.notifyPriceDrop,
      notifyAvailability: dto.notifyAvailability ?? item.settings.notifyAvailability,
      target: dto.target === undefined ? item.settings.target : dto.target && { mode: dto.target.mode, amount: dto.target.amount },
    };
    if (dto.target) this.assertTargetMakesSense(settings.target, (await this.liveListings()).get(listingId));

    if (!(await this.store.updateAlertSettings(owner, listingId, settings))) {
      throw new NotFoundException('This garment is not in your wishlist.');
    }
    return this.buildOverview(owner);
  }

  async markAlertsRead(user: string | undefined, ids?: string[]) {
    const owner = await this.open(user);
    await this.store.markAlertsRead(owner, ids);
    return this.buildOverview(owner);
  }

  // -------------------------------------------------------------------------

  /** Every operation starts here: who is asking, and can their data be stored? */
  private async open(user: string | undefined): Promise<string> {
    const owner = this.identity.resolveUser(user);
    await this.store.ensureReady();
    return owner;
  }

  private async liveListings() {
    const all = await this.search.getAllListingsReadOnly();
    return new Map(all.map((l) => [l.id, l]));
  }

  private assertTargetMakesSense(target: AlertSettings['target'], listing: ListingEntity | undefined) {
    if (!listing || !MARKETPLACE_VISIBLE_STATUSES.includes(listing.status)) {
      throw new BadRequestException('This garment is no longer listed, so a target price cannot be set.');
    }
    const current = pricesOf(listing)[target.mode];
    if (current === null) throw new BadRequestException('This garment is not offered in that way.');
    if (target.amount >= current) {
      throw new BadRequestException(`Your target must be lower than the current price (${formatPrice(target.mode, current)}).`);
    }
  }

  private async buildOverview(owner: string) {
    await this.store.checkWishlist(owner, async (items) => {
      const live = await this.liveListings();
      return items.map((item) => checkWishlistItem(item, live.get(item.listingId))).filter((check) => check !== null);
    });
    const [items, alerts, live] = await Promise.all([this.store.listWishlist(owner), this.store.listAlerts(owner), this.liveListings()]);
    return {
      storage: { mode: this.store.mode, persistent: this.store.persistent },
      items: items.map((item) => this.presentItem(item, live.get(item.listingId))),
      alerts: alerts.map((a) => ({
        id: a.id,
        listingId: a.listingId,
        type: a.type,
        garmentTitle: a.details.garmentTitle,
        ...describeAlert(a),
        createdAt: a.createdAt,
        read: a.readAt !== null,
      })),
      unreadCount: alerts.filter((a) => a.readAt === null).length,
    };
  }

  private presentItem(item: WishlistItemRecord, listing: ListingEntity | undefined) {
    const isPublic = listing && !PRIVATE_STATUSES.includes(listing.status);
    const onMarketplace = listing && MARKETPLACE_VISIBLE_STATUSES.includes(listing.status);
    const savedPrices = pricesOf(item.snapshot);
    const currentPrices = onMarketplace ? pricesOf(listing) : null;
    const priceChanges = PRICE_MODES.flatMap((mode) => {
      const from = savedPrices[mode];
      const to = currentPrices?.[mode] ?? null;
      return from === null || to === null || from === to ? [] : [{ mode, from, to, percent: percentChange(from, to) }];
    });
    return {
      listingId: item.listingId,
      savedAt: item.createdAt,
      availability: availabilityOf(listing),
      garment: isPublic ? snapshotOf(listing) : item.snapshot,
      /** Full listing for the buy/swap actions; null once it has left the marketplace. */
      listing: onMarketplace ? listing : null,
      currentPrices,
      priceChanges,
      settings: item.settings,
    };
  }
}
