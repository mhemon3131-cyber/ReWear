// Member 2 - Features 8 and 9: storage contract for one shopper's wishlist, alerts and feed data.
import { FeedPreferences, InteractionRecord, InteractionType } from '../entities/feed.entity';
import { AlertSettings, WishlistAlertRecord, WishlistCheck, WishlistItemRecord } from '../entities/wishlist.entity';
import { StorageMode } from '../lookbooks/lookbook.repository';

export const SHOPPER_STORE = Symbol('SHOPPER_STORE');

/** Only the newest alerts are kept for each shopper. */
export const MAX_ALERTS = 100;

export interface ShopperStore {
  readonly mode: StorageMode;
  /** True only for storage that survives a backend restart. */
  readonly persistent: boolean;
  /** Throws 503 when the storage cannot be used. Services call this before anything else. */
  ensureReady(): Promise<void>;
  close(): Promise<void>;

  // Feature 9: wishlist
  listWishlist(ownerId: string): Promise<WishlistItemRecord[]>;
  getWishlistItem(ownerId: string, listingId: string): Promise<WishlistItemRecord | null>;
  /** Does nothing if the garment is already saved. */
  addWishlistItem(item: WishlistItemRecord): Promise<void>;
  updateAlertSettings(ownerId: string, listingId: string, settings: AlertSettings): Promise<boolean>;
  removeWishlistItem(ownerId: string, listingId: string): Promise<boolean>;
  /**
   * Run `decide` on the shopper's items and save its result as one exclusive step, so two
   * requests at the same time can never create the same alert twice.
   */
  checkWishlist(ownerId: string, decide: (items: WishlistItemRecord[]) => Promise<WishlistCheck[]>): Promise<void>;
  listAlerts(ownerId: string): Promise<WishlistAlertRecord[]>;
  /** Marks the given alerts as read, or all of them when `ids` is omitted. */
  markAlertsRead(ownerId: string, ids?: string[]): Promise<void>;

  // Feature 8: feed
  getPreferences(ownerId: string): Promise<FeedPreferences | null>;
  savePreferences(ownerId: string, preferences: FeedPreferences): Promise<void>;
  recordInteraction(ownerId: string, listingId: string, type: InteractionType): Promise<void>;
  listInteractions(ownerId: string): Promise<InteractionRecord[]>;
  listHidden(ownerId: string): Promise<string[]>;
  hideListing(ownerId: string, listingId: string): Promise<void>;
  /** Unhides one listing, or all of them when `listingId` is omitted. */
  unhideListing(ownerId: string, listingId?: string): Promise<void>;
}
