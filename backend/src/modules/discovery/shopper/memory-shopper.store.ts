// Member 2 - Features 8 and 9: DEMO ONLY storage. Data lives in this Node process and
// disappears when the backend restarts.
import { randomUUID } from 'node:crypto';
import { FeedPreferences, InteractionRecord, InteractionType } from '../entities/feed.entity';
import { AlertSettings, WishlistAlertRecord, WishlistCheck, WishlistItemRecord } from '../entities/wishlist.entity';
import { StorageMode } from '../lookbooks/lookbook.repository';
import { MAX_ALERTS, ShopperStore } from './shopper.store';

interface ShopperData {
  wishlist: Map<string, WishlistItemRecord>;
  alerts: WishlistAlertRecord[]; // newest first
  preferences: FeedPreferences | null;
  interactions: Map<string, InteractionRecord>;
  hidden: Set<string>;
}

export class MemoryShopperStore implements ShopperStore {
  readonly mode: StorageMode = 'memory-demo';
  readonly persistent = false;
  private readonly shoppers = new Map<string, ShopperData>();
  private lastCheck: Promise<unknown> = Promise.resolve();

  private of(ownerId: string): ShopperData {
    let data = this.shoppers.get(ownerId);
    if (!data) {
      data = { wishlist: new Map(), alerts: [], preferences: null, interactions: new Map(), hidden: new Set() };
      this.shoppers.set(ownerId, data);
    }
    return data;
  }

  async ensureReady(): Promise<void> {}
  async close() {}

  async listWishlist(ownerId: string) {
    // Map keeps insertion order, so reversing gives newest first.
    return structuredClone([...this.of(ownerId).wishlist.values()].reverse());
  }

  async getWishlistItem(ownerId: string, listingId: string) {
    return structuredClone(this.of(ownerId).wishlist.get(listingId) ?? null);
  }

  async addWishlistItem(item: WishlistItemRecord) {
    const { wishlist } = this.of(item.ownerId);
    if (!wishlist.has(item.listingId)) wishlist.set(item.listingId, structuredClone(item));
  }

  async updateAlertSettings(ownerId: string, listingId: string, settings: AlertSettings) {
    const item = this.of(ownerId).wishlist.get(listingId);
    if (!item) return false;
    item.settings = structuredClone(settings);
    return true;
  }

  async removeWishlistItem(ownerId: string, listingId: string) {
    const data = this.of(ownerId);
    data.alerts = data.alerts.filter((a) => a.listingId !== listingId);
    return data.wishlist.delete(listingId);
  }

  async checkWishlist(ownerId: string, decide: (items: WishlistItemRecord[]) => Promise<WishlistCheck[]>) {
    const run = async () => {
      const checks = await decide(await this.listWishlist(ownerId));
      const data = this.of(ownerId);
      for (const check of checks) {
        const item = data.wishlist.get(check.listingId);
        if (!item) continue; // removed while the check was running
        item.lastSeen = structuredClone(check.lastSeen);
        for (const alert of check.alerts) {
          data.alerts.unshift({
            id: randomUUID(), ownerId, listingId: check.listingId, ...structuredClone(alert), createdAt: new Date(), readAt: null,
          });
        }
      }
      data.alerts.length = Math.min(data.alerts.length, MAX_ALERTS);
    };
    // Checks run one after another, so none works from items another check is updating.
    const current = this.lastCheck.then(run);
    this.lastCheck = current.catch(() => undefined);
    return current;
  }

  async listAlerts(ownerId: string) {
    return structuredClone(this.of(ownerId).alerts);
  }

  async markAlertsRead(ownerId: string, ids?: string[]) {
    for (const alert of this.of(ownerId).alerts) {
      if (!alert.readAt && (!ids || ids.includes(alert.id))) alert.readAt = new Date();
    }
  }

  async getPreferences(ownerId: string) {
    return structuredClone(this.of(ownerId).preferences);
  }

  async savePreferences(ownerId: string, preferences: FeedPreferences) {
    this.of(ownerId).preferences = structuredClone(preferences);
  }

  async recordInteraction(ownerId: string, listingId: string, type: InteractionType) {
    const { interactions } = this.of(ownerId);
    const key = `${type}:${listingId}`;
    const count = (interactions.get(key)?.count ?? 0) + 1;
    interactions.set(key, { listingId, type, count, lastAt: new Date() });
  }

  async listInteractions(ownerId: string) {
    return structuredClone([...this.of(ownerId).interactions.values()]);
  }

  async listHidden(ownerId: string) {
    return [...this.of(ownerId).hidden];
  }

  async hideListing(ownerId: string, listingId: string) {
    this.of(ownerId).hidden.add(listingId);
  }

  async unhideListing(ownerId: string, listingId?: string) {
    const { hidden } = this.of(ownerId);
    if (listingId === undefined) hidden.clear();
    else hidden.delete(listingId);
  }
}
