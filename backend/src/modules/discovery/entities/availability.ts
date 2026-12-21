// Member 2: what a buyer can currently do with a listing (lookbooks and wishlist).
import { ListingEntity } from '../../listings/entities/listing.entity';

export type Availability = 'available' | 'reserved' | 'unavailable' | 'missing';

export function availabilityOf(listing: ListingEntity | undefined): Availability {
  if (!listing) return 'missing';
  if (listing.status === 'ACTIVE') return 'available';
  if (listing.status === 'RESERVED') return 'reserved';
  return 'unavailable';
}
