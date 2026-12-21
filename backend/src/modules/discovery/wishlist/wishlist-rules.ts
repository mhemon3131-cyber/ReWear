// Member 2 - Feature 9: the alert rules. Pure functions (no database, no clock) so every
// rule can be tested and explained on its own.
import { ListingEntity } from '../../listings/entities/listing.entity';
import { Availability, availabilityOf } from '../entities/availability';
import {
  AlertDetails,
  AlertType,
  PRICE_MODES,
  PriceMode,
  Prices,
  WishlistAlertRecord,
  WishlistCheck,
  WishlistItemRecord,
} from '../entities/wishlist.entity';

type Priced = Pick<ListingEntity, 'salePrice' | 'rentalPricePerDay' | 'swapCredits'> & { modes: string[] };

const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : null);

/** Price per mode; null when the listing is not offered in that mode. */
export function pricesOf(listing: Priced): Prices {
  const offered = (mode: PriceMode, value: unknown) => (listing.modes?.includes(mode) ? num(value) : null);
  return {
    buy: offered('buy', listing.salePrice),
    rent: offered('rent', listing.rentalPricePerDay),
    swap: offered('swap', listing.swapCredits),
  };
}

function availabilityAlert(before: Availability, now: Availability): AlertType | null {
  if (before === now) return null;
  if (now === 'available') return 'BACK_AVAILABLE';
  if (now === 'reserved') return before === 'available' ? 'RESERVED' : null;
  // Already gone (e.g. sold, then deleted by the seller): do not report it twice.
  if (before === 'unavailable' || before === 'missing') return null;
  return now === 'missing' ? 'REMOVED' : 'UNAVAILABLE';
}

/**
 * Compare a wishlist item with the live listing.
 *
 * - Availability: an alert when the garment is reserved, sold/paused, removed or back.
 * - Price: only while the garment is available. If it is cheaper when it comes back, the drop
 *   is reported then, because the remembered price does not move while it is unavailable.
 * - A drop that reaches the target gives one TARGET_REACHED alert, not a second PRICE_DROP.
 *
 * Returns null when nothing changed.
 */
export function checkWishlistItem(item: WishlistItemRecord, listing: ListingEntity | undefined): WishlistCheck | null {
  const { lastSeen, settings } = item;
  const availability = availabilityOf(listing);
  const garmentTitle = listing?.title ?? item.snapshot.title;
  const alerts: WishlistCheck['alerts'] = [];

  if (settings.notifyAvailability) {
    const type = availabilityAlert(lastSeen.availability, availability);
    if (type) alerts.push({ type, details: { garmentTitle, listingStatus: listing?.status } });
  }

  let prices = lastSeen.prices;
  if (availability === 'available') {
    prices = pricesOf(listing);
    for (const mode of PRICE_MODES) {
      const before = lastSeen.prices[mode];
      const now = prices[mode];
      if (now === null) continue;
      const target = settings.target?.mode === mode ? settings.target.amount : null;
      const wasAtTarget = before !== null && target !== null && before <= target;
      if (target !== null && now <= target && !wasAtTarget) {
        alerts.push({ type: 'TARGET_REACHED', details: { garmentTitle, mode, from: before, to: now, target } });
      } else if (settings.notifyPriceDrop && before !== null && now < before) {
        alerts.push({ type: 'PRICE_DROP', details: { garmentTitle, mode, from: before, to: now } });
      }
    }
  }

  const unchanged =
    availability === lastSeen.availability && PRICE_MODES.every((mode) => prices[mode] === lastSeen.prices[mode]);
  if (unchanged && !alerts.length) return null;
  return { listingId: item.listingId, lastSeen: { availability, prices }, alerts };
}

export function formatPrice(mode: PriceMode, amount: number): string {
  const n = amount.toLocaleString('en-US');
  if (mode === 'swap') return `${n} credits`;
  return mode === 'rent' ? `৳${n}/day` : `৳${n}`;
}

export const percentChange = (from: number, to: number) => (from > 0 ? Math.round(((to - from) / from) * 100) : 0);

const UNAVAILABLE_TEXT: Record<string, string> = {
  SOLD: 'It has been sold.',
  RENTED: 'It is currently rented out.',
  DRAFT: 'The seller has paused this listing.',
  ARCHIVED: 'The seller has archived this listing.',
};

/** Text shown to the shopper for one alert. */
export function describeAlert(alert: Pick<WishlistAlertRecord, 'type' | 'details'>): { heading: string; message: string } {
  const d: AlertDetails = alert.details;
  switch (alert.type) {
    case 'PRICE_DROP':
      return {
        heading: 'Price drop',
        message: `Now ${formatPrice(d.mode, d.to)}, was ${formatPrice(d.mode, d.from)} (${percentChange(d.from, d.to)}%).`,
      };
    case 'TARGET_REACHED':
      return {
        heading: 'Target price reached',
        message: `Now ${formatPrice(d.mode, d.to)}. Your target was ${formatPrice(d.mode, d.target)}.`,
      };
    case 'BACK_AVAILABLE':
      return { heading: 'Available again', message: 'This garment is available again.' };
    case 'RESERVED':
      return { heading: 'Reserved', message: 'Another shopper has reserved it. We will tell you if it becomes available.' };
    case 'UNAVAILABLE':
      return { heading: 'No longer available', message: UNAVAILABLE_TEXT[d.listingStatus] ?? 'It is no longer available.' };
    case 'REMOVED':
      return { heading: 'Listing removed', message: 'The seller has removed this listing.' };
  }
}
