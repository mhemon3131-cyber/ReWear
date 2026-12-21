export type RentalStatus =
  | 'CONFIRMED'
  | 'ACTIVE_RENTAL'
  | 'LATE_RETURN'
  | 'RETURN_INSPECTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type DepositStatus =
  | 'HELD'
  | 'REFUNDED'
  | 'PARTIALLY_DEDUCTED'
  | 'FORFEITED';

export class RentalBookingEntity {
  id: string;
  bookingNumber?: string;
  renterId: string;
  renterName?: string;
  renterEmail?: string;
  ownerId?: string;
  ownerName?: string;
  listingId: string;
  listingTitle?: string;
  listingBrand?: string;
  listingImage?: string;
  startDate: Date;
  endDate: Date;
  totalDays?: number;
  securityDeposit: number;
  dailyRate: number;
  totalRentalFee: number;
  lateFeePerDay?: number;
  lateDays?: number;
  lateFeeAmount?: number;
  damageDeduction?: number;
  depositStatus?: DepositStatus;
  depositRefundedAmount?: number;
  deliveryOption?: 'CAMPUS_PICKUP' | 'STANDARD_DELIVERY';
  campusLocation?: string;
  status: RentalStatus;
  returnedAt?: Date;
  inspectionCondition?: 'EXCELLENT' | 'GOOD' | 'MINOR_WEAR' | 'DAMAGED';
  inspectionNotes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
