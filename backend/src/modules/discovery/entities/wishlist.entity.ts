// Member 2 - Feature 9: Smart Wishlist & Price/Availability Alerts (domain model).
import { Availability } from './availability';
import { GarmentSnapshot } from './outfit-lookbook.entity';

/** Each mode has its own unit: buy = BDT, rent = BDT/day, swap = credits. They are never mixed. */
export const PRICE_MODES = ['buy', 'rent', 'swap'] as const;
export type PriceMode = (typeof PRICE_MODES)[number];
export type Prices = Record<PriceMode, number | null>;

export interface PriceTarget {
  mode: PriceMode;
  amount: number;
}

export interface AlertSettings {
  notifyPriceDrop: boolean;
  notifyAvailability: boolean;
  target: PriceTarget | null;
}

/** State of the listing the last time it was checked. Alerts are the difference from this. */
export interface LastSeen {
  availability: Availability;
  prices: Prices;
}

export interface WishlistItemRecord {
  ownerId: string;
  listingId: string;
  /** Garment details when it was saved: the base for "price since you saved it". */
  snapshot: GarmentSnapshot;
  lastSeen: LastSeen;
  settings: AlertSettings;
  createdAt: Date;
}

export const ALERT_TYPES = [
  'PRICE_DROP',
  'TARGET_REACHED',
  'BACK_AVAILABLE',
  'RESERVED',
  'UNAVAILABLE',
  'REMOVED',
] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export interface AlertDetails {
  garmentTitle: string;
  mode?: PriceMode;
  from?: number | null;
  to?: number;
  target?: number;
  listingStatus?: string;
}

export interface WishlistAlertRecord {
  id: string;
  ownerId: string;
  listingId: string;
  type: AlertType;
  details: AlertDetails;
  createdAt: Date;
  readAt: Date | null;
}

/** Result of checking one wishlist item against the live listing. */
export interface WishlistCheck {
  listingId: string;
  lastSeen: LastSeen;
  alerts: Array<{ type: AlertType; details: AlertDetails }>;
}
