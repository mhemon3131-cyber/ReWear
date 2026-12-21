import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { RentalBookingEntity } from '../entities/rental-booking.entity';
import { CreateRentalBookingDto, ConfirmRentalReturnDto } from '../dto/rental-booking.dto';
import { PostgresStateStore } from '../../../database/postgres-state.store';

const DAY_MS = 1000 * 60 * 60 * 24;

function normalizeDate(dateStr: string): Date {
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid date format: "${dateStr}". Expected YYYY-MM-DD.`);
  }
  return parsed;
}

function addDaysISO(base: Date, days: number): string {
  const d = new Date(base.getTime() + days * DAY_MS);
  return d.toISOString().slice(0, 10);
}

@Injectable()
export class RentalService {
  private loaded = false;
  constructor(private readonly state?: PostgresStateStore) {}

  private bookings: RentalBookingEntity[] = (() => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return [
      {
        id: 'rnt_seed_01',
        bookingNumber: 'RNT-2026-4102',
        renterId: 'usr_mehedi',
        renterName: 'Mehedi Hasan',
        renterEmail: 'mhemon3131@gmail.com',
        ownerId: 'usr_zerin',
        ownerName: 'Zerin Tasnim',
        listingId: '1',
        listingTitle: 'Vintage Corduroy Oversized Jacket',
        listingBrand: 'Zara Eco-Line',
        listingImage:
          'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400',
        startDate: new Date(addDaysISO(today, 3) + 'T00:00:00.000Z'),
        endDate: new Date(addDaysISO(today, 6) + 'T00:00:00.000Z'),
        totalDays: 4,
        dailyRate: 250,
        totalRentalFee: 1000,
        securityDeposit: 600,
        lateFeePerDay: 125,
        lateDays: 0,
        lateFeeAmount: 0,
        damageDeduction: 0,
        depositStatus: 'HELD',
        depositRefundedAmount: 0,
        deliveryOption: 'CAMPUS_PICKUP',
        campusLocation: 'BRAC University, Building 2 Gate',
        status: 'CONFIRMED',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6),
        updatedAt: new Date(),
      },
      {
        id: 'rnt_seed_02',
        bookingNumber: 'RNT-2026-3988',
        renterId: 'usr_sadia',
        renterName: 'Sadia Rahman',
        renterEmail: 'sadia.r@du.ac.bd',
        ownerId: 'usr_tanjim',
        ownerName: 'Tanjim Ahmed',
        listingId: '3',
        listingTitle: 'Minimalist Oversized Wool Blazer',
        listingBrand: 'H&M Conscious',
        listingImage:
          'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&q=80&w=400',
        startDate: new Date(addDaysISO(today, -6) + 'T00:00:00.000Z'),
        endDate: new Date(addDaysISO(today, -2) + 'T00:00:00.000Z'),
        totalDays: 5,
        dailyRate: 300,
        totalRentalFee: 1500,
        securityDeposit: 800,
        lateFeePerDay: 150,
        lateDays: 2,
        lateFeeAmount: 300,
        damageDeduction: 0,
        depositStatus: 'HELD',
        depositRefundedAmount: 0,
        deliveryOption: 'STANDARD_DELIVERY',
        campusLocation: 'Dhaka University, TSC Hub',
        status: 'LATE_RETURN',
        createdAt: new Date(Date.now() - DAY_MS * 8),
        updatedAt: new Date(),
      },
    ];
  })();

  private async ensureLoaded() {
    if (this.loaded) return;
    if (!this.state) { this.loaded = true; return; }
    this.bookings = await this.state.load('rentals', this.bookings);
    this.loaded = true;
  }
  private async persist() { if (this.state) await this.state.save('rentals', this.bookings); }

  private isBlockingStatus(status: RentalBookingEntity['status']): boolean {
    return status !== 'CANCELLED' && status !== 'COMPLETED';
  }

  private rangesOverlap(startA: Date, endA: Date, startB: Date, endB: Date): boolean {
    return startA.getTime() <= endB.getTime() && endA.getTime() >= startB.getTime();
  }

  private calculateDaysInclusive(start: Date, end: Date): number {
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('Return date cannot be earlier than start date.');
    }
    const diff = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
    if (diff > 30) {
      throw new BadRequestException('Maximum single rental duration is 30 days.');
    }
    return diff;
  }

  private computeLateFee(endDate: Date, returnDate: Date, lateFeePerDay: number) {
    const endMidnight = new Date(endDate.toISOString().slice(0, 10) + 'T00:00:00.000Z');
    const retMidnight = new Date(returnDate.toISOString().slice(0, 10) + 'T00:00:00.000Z');
    const lateDays = Math.max(0, Math.floor((retMidnight.getTime() - endMidnight.getTime()) / DAY_MS));
    return {
      lateDays,
      lateFeeAmount: lateDays * lateFeePerDay,
    };
  }

  // 1. Check availability & calculate rental price + deposit + late fee rule
  async checkAvailability(
    listingId: string,
    startDateStr: string,
    endDateStr: string,
    dailyRateInput?: number,
    securityDepositInput?: number,
  ) {
    await this.ensureLoaded();
    const start = normalizeDate(startDateStr);
    const end = normalizeDate(endDateStr);
    const totalDays = this.calculateDaysInclusive(start, end);

    const conflictingBookings = this.bookings.filter(
      (b) =>
        String(b.listingId) === String(listingId) &&
        this.isBlockingStatus(b.status) &&
        this.rangesOverlap(start, end, b.startDate, b.endDate),
    );

    const dailyRate = dailyRateInput && dailyRateInput > 0 ? dailyRateInput : 250;
    const securityDeposit =
      securityDepositInput !== undefined && securityDepositInput >= 0
        ? securityDepositInput
        : Math.max(500, dailyRate * 2);
    const lateFeePerDay = Math.max(100, Math.round(dailyRate * 0.5));
    const estimatedRentalFee = totalDays * dailyRate;

    return {
      listingId: String(listingId),
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      totalDays,
      available: conflictingBookings.length === 0,
      conflicts: conflictingBookings.map((c) => ({
        bookingNumber: c.bookingNumber,
        startDate: c.startDate.toISOString().slice(0, 10),
        endDate: c.endDate.toISOString().slice(0, 10),
        status: c.status,
      })),
      dailyRate,
      estimatedRentalFee,
      depositRequired: securityDeposit,
      lateFeePerDay,
      totalDueNow: estimatedRentalFee + securityDeposit,
      lateFeePolicy: `৳${lateFeePerDay}/day after the scheduled return date, deducted automatically from the security deposit.`,
    };
  }

  // 2. Get blocked calendar ranges for a listing
  async getBlockedRanges(listingId: string) {
    await this.ensureLoaded();
    return this.bookings
      .filter((b) => String(b.listingId) === String(listingId) && this.isBlockingStatus(b.status))
      .map((b) => ({
        id: b.id,
        bookingNumber: b.bookingNumber,
        startDate: b.startDate.toISOString().slice(0, 10),
        endDate: b.endDate.toISOString().slice(0, 10),
        status: b.status,
      }));
  }

  // 3. Create & confirm booking (transactional overlap prevention)
  async createBooking(dto: CreateRentalBookingDto): Promise<RentalBookingEntity> {
    await this.ensureLoaded();
    const start = normalizeDate(dto.startDate);
    const end = normalizeDate(dto.endDate);
    const totalDays = this.calculateDaysInclusive(start, end);

    const hasOverlap = this.bookings.some(
      (b) =>
        String(b.listingId) === String(dto.listingId) &&
        this.isBlockingStatus(b.status) &&
        this.rangesOverlap(start, end, b.startDate, b.endDate),
    );

    if (hasOverlap) {
      throw new ConflictException(
        `This garment is already booked during ${dto.startDate} to ${dto.endDate}. Please choose non-overlapping dates.`,
      );
    }

    const dailyRate = Number(dto.dailyRate);
    const securityDeposit =
      dto.securityDeposit !== undefined ? Number(dto.securityDeposit) : Math.max(500, dailyRate * 2);
    const lateFeePerDay = Math.max(100, Math.round(dailyRate * 0.5));
    const totalRentalFee = totalDays * dailyRate;
    const bookingNumber = `RNT-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const booking: RentalBookingEntity = {
      id: `rnt_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      bookingNumber,
      renterId: 'usr_' + dto.renterEmail.split('@')[0],
      renterName: dto.renterName,
      renterEmail: dto.renterEmail,
      ownerId: dto.ownerId || 'usr_seller_01',
      ownerName: dto.ownerName || 'Campus Wardrobe',
      listingId: String(dto.listingId),
      listingTitle: dto.listingTitle,
      listingBrand: dto.listingBrand || 'ReWear Verified',
      listingImage: dto.listingImage,
      startDate: start,
      endDate: end,
      totalDays,
      dailyRate,
      totalRentalFee,
      securityDeposit,
      lateFeePerDay,
      lateDays: 0,
      lateFeeAmount: 0,
      damageDeduction: 0,
      depositStatus: 'HELD',
      depositRefundedAmount: 0,
      deliveryOption: dto.deliveryOption || 'CAMPUS_PICKUP',
      campusLocation: dto.campusLocation || 'BRAC University Campus Hub',
      status: 'CONFIRMED',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.bookings.unshift(booking);
    await this.persist();
    return booking;
  }

  // 4. Get all bookings (optional filter by listingId / status / renterEmail)
  async getBookings(filters?: { listingId?: string; status?: string; renterEmail?: string }): Promise<RentalBookingEntity[]> {
    await this.ensureLoaded();
    return this.bookings.filter((b) => {
      if (filters?.listingId && String(b.listingId) !== String(filters.listingId)) return false;
      if (filters?.status && b.status !== filters.status) return false;
      if (filters?.renterEmail && b.renterEmail !== filters.renterEmail) return false;
      return true;
    });
  }

  async getBookingById(id: string): Promise<RentalBookingEntity> {
    await this.ensureLoaded();
    const found = this.bookings.find((b) => b.id === id || b.bookingNumber === id);
    if (!found) throw new NotFoundException(`Rental booking ${id} not found.`);
    return found;
  }

  // 5. Mark rental active (handed over to renter)
  async activateBooking(id: string): Promise<RentalBookingEntity> {
    const booking = await this.getBookingById(id);
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Only CONFIRMED bookings can be activated (current: ${booking.status}).`);
    }
    booking.status = 'ACTIVE_RENTAL';
    booking.updatedAt = new Date();
    await this.persist();
    return booking;
  }

  // 6. Confirm return, calculate late fees, inspect condition, refund/deduct deposit
  async confirmReturn(id: string, dto: ConfirmRentalReturnDto): Promise<RentalBookingEntity> {
    const booking = await this.getBookingById(id);
    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      throw new BadRequestException(`Cannot confirm return for a ${booking.status} booking.`);
    }

    const returnDate = dto.actualReturnDate ? normalizeDate(dto.actualReturnDate) : new Date();
    const lateFeePerDay = booking.lateFeePerDay ?? Math.max(100, Math.round(booking.dailyRate * 0.5));
    const { lateDays, lateFeeAmount } = this.computeLateFee(booking.endDate, returnDate, lateFeePerDay);
    const damageDeduction = Math.max(0, Number(dto.damageDeduction || 0));

    const totalDeduction = lateFeeAmount + damageDeduction;
    const depositRefundedAmount = Math.max(0, booking.securityDeposit - totalDeduction);

    let depositStatus: RentalBookingEntity['depositStatus'] = 'REFUNDED';
    if (totalDeduction >= booking.securityDeposit && booking.securityDeposit > 0) {
      depositStatus = 'FORFEITED';
    } else if (totalDeduction > 0) {
      depositStatus = 'PARTIALLY_DEDUCTED';
    }

    booking.returnedAt = returnDate;
    booking.lateDays = lateDays;
    booking.lateFeeAmount = lateFeeAmount;
    booking.damageDeduction = damageDeduction;
    booking.depositRefundedAmount = depositRefundedAmount;
    booking.depositStatus = depositStatus;
    booking.inspectionCondition = dto.inspectionCondition || 'GOOD';
    booking.inspectionNotes =
      dto.inspectionNotes ||
      (lateDays > 0
        ? `Returned ${lateDays} day(s) late. Late fee of ৳${lateFeeAmount} deducted from deposit.`
        : 'Returned on time in good condition. Full deposit released.');
    booking.status = 'COMPLETED';
    booking.updatedAt = new Date();
    await this.persist();

    return booking;
  }

  // 7. Cancel booking before activation
  async cancelBooking(id: string): Promise<RentalBookingEntity> {
    const booking = await this.getBookingById(id);
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Only unstarted CONFIRMED bookings can be cancelled (current: ${booking.status}).`);
    }
    booking.status = 'CANCELLED';
    booking.depositStatus = 'REFUNDED';
    booking.depositRefundedAmount = booking.securityDeposit;
    booking.updatedAt = new Date();
    await this.persist();
    return booking;
  }
}
