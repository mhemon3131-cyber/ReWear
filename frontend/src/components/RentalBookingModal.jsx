import React, { useEffect, useState } from 'react';
import {
  X,
  Calendar,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  Truck,
  Ban,
  Undo2,
  Info,
} from 'lucide-react';
import {
  activateRentalBooking,
  cancelRentalBooking,
  checkRentalAvailability,
  confirmRentalReturn,
  createRentalBooking,
  getRentals,
} from '../services/transactionService';

const DAY_MS = 1000 * 60 * 60 * 24;

function toDateInput(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

function addDays(base, days) {
  const d = new Date(base.getTime() + days * DAY_MS);
  return d;
}

function rangesOverlap(startA, endA, startB, endB) {
  return startA <= endB && endA >= startB;
}

function parsePrice(val, fallback = 250) {
  const num = parseInt(String(val ?? '').replace(/[^\d]/g, ''), 10);
  return num > 0 ? num : fallback;
}

export default function RentalBookingModal({
  isOpen,
  onClose,
  item,
  currentUser,
  onScheduleReturn,
  onReportDispute,
}) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [activeTab, setActiveTab] = useState('book'); // 'book' | 'manage'
  const [startDate, setStartDate] = useState(toDateInput(addDays(today, 8)));
  const [endDate, setEndDate] = useState(toDateInput(addDays(today, 10)));
  const [deliveryOption, setDeliveryOption] = useState('CAMPUS_PICKUP');
  const [campusLocation, setCampusLocation] = useState('BRAC University, Building 2 Gate');
  const [statusBanner, setStatusBanner] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Return & Inspection inline drawer state
  const [returningBookingId, setReturningBookingId] = useState(null);
  const [actualReturnDate, setActualReturnDate] = useState(toDateInput(today));
  const [inspectionCondition, setInspectionCondition] = useState('GOOD');
  const [damageDeduction, setDamageDeduction] = useState(0);
  const [inspectionNotes, setInspectionNotes] = useState('');

  // Local fallback ledger mirrored to backend schema
  const [bookings, setBookings] = useState(() => [
    {
      id: 'rnt_seed_01',
      bookingNumber: 'RNT-2026-4102',
      listingId: '1',
      listingTitle: 'Vintage Corduroy Oversized Jacket',
      listingBrand: 'Zara Eco-Line',
      renterName: 'Mehedi Hasan',
      renterEmail: 'mhemon3131@gmail.com',
      ownerName: 'Zerin Tasnim',
      startDate: toDateInput(addDays(today, 3)),
      endDate: toDateInput(addDays(today, 6)),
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
    },
    {
      id: 'rnt_seed_02',
      bookingNumber: 'RNT-2026-3988',
      listingId: '3',
      listingTitle: 'Minimalist Oversized Wool Blazer',
      listingBrand: 'H&M Conscious',
      renterName: 'Sadia Rahman',
      renterEmail: 'sadia.r@du.ac.bd',
      ownerName: 'Tanjim Ahmed',
      startDate: toDateInput(addDays(today, -6)),
      endDate: toDateInput(addDays(today, -2)),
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
    },
  ]);

  const [availability, setAvailability] = useState(null);

  const normalizeBooking = (b) => ({
    ...b,
    listingId: String(b.listingId),
    startDate: String(b.startDate).slice(0, 10),
    endDate: String(b.endDate).slice(0, 10),
    returnedAt: b.returnedAt ? String(b.returnedAt).slice(0, 10) : null,
  });

  useEffect(() => {
    if (!isOpen) return;
    setStatusBanner(null);
    setReturningBookingId(null);
    getRentals().then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setBookings(data.map(normalizeBooking));
      }
    });
  }, [isOpen]);

  const targetItem = {
    id: String(item?.id || '1'),
    title: item?.title || 'Vintage Corduroy Oversized Jacket',
    brand: item?.brand || 'Zara Eco-Line',
    image:
      item?.image ||
      'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400',
    dailyRate: parsePrice(item?.rentPrice, 250),
    seller: item?.seller || 'Zerin Tasnim',
  };

  const securityDeposit = Math.max(500, targetItem.dailyRate * 2);
  const lateFeePerDay = Math.max(100, Math.round(targetItem.dailyRate * 0.5));

  // Re-evaluate availability whenever dates or bookings change
  useEffect(() => {
    if (!isOpen) return;
    if (!startDate || !endDate) return;

    const s = new Date(`${startDate}T00:00:00.000Z`);
    const e = new Date(`${endDate}T00:00:00.000Z`);
    if (e < s) {
      setAvailability({
        valid: false,
        available: false,
        error: 'Return date must be on or after the start date.',
      });
      return;
    }

    const totalDays = Math.round((e - s) / DAY_MS) + 1;
    const localConflicts = bookings.filter(
      (b) =>
        b.listingId === targetItem.id &&
        b.status !== 'CANCELLED' &&
        b.status !== 'COMPLETED' &&
        rangesOverlap(startDate, endDate, b.startDate, b.endDate),
    );

    const localEstimate = {
      valid: totalDays <= 30,
      available: totalDays <= 30 && localConflicts.length === 0,
      error: totalDays > 30 ? 'Maximum single rental duration is 30 days.' : null,
      conflicts: localConflicts,
      totalDays,
      dailyRate: targetItem.dailyRate,
      estimatedRentalFee: totalDays * targetItem.dailyRate,
      depositRequired: securityDeposit,
      lateFeePerDay,
      totalDueNow: totalDays * targetItem.dailyRate + securityDeposit,
    };

    setAvailability(localEstimate);

    checkRentalAvailability({
      listingId: targetItem.id,
      startDate,
      endDate,
      dailyRate: targetItem.dailyRate,
      securityDeposit,
    })
      .then((res) => {
        if (res && typeof res.available === 'boolean') {
          setAvailability({ valid: true, ...res });
        }
      })
      .catch((err) => {
        setAvailability({ valid: false, available: false, error: err.message });
      });
  }, [isOpen, startDate, endDate, targetItem.id, targetItem.dailyRate, securityDeposit, lateFeePerDay, bookings]);

  if (!isOpen) return null;

  const blockedForItem = bookings.filter(
    (b) => b.listingId === targetItem.id && b.status !== 'CANCELLED' && b.status !== 'COMPLETED',
  );

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!availability?.available) {
      setStatusBanner({
        type: 'error',
        text: availability?.error || 'Selected dates overlap an existing booking. Please pick open dates.',
      });
      return;
    }

    setIsSubmitting(true);
    setStatusBanner(null);
    const payload = {
      listingId: targetItem.id,
      listingTitle: targetItem.title,
      listingBrand: targetItem.brand,
      listingImage: targetItem.image,
      ownerName: targetItem.seller,
      renterName: currentUser?.name || 'Mehedi Hasan',
      renterEmail: currentUser?.email || 'mhemon3131@gmail.com',
      startDate,
      endDate,
      dailyRate: targetItem.dailyRate,
      securityDeposit,
      deliveryOption,
      campusLocation,
    };

    try {
      const serverBooking = await createRentalBooking(payload);
      const saved = serverBooking
        ? normalizeBooking(serverBooking)
        : normalizeBooking({
            id: `rnt_${Date.now()}`,
            bookingNumber: `RNT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
            ...payload,
            totalDays: availability.totalDays,
            totalRentalFee: availability.estimatedRentalFee,
            lateFeePerDay,
            lateDays: 0,
            lateFeeAmount: 0,
            damageDeduction: 0,
            depositStatus: 'HELD',
            depositRefundedAmount: 0,
            status: 'CONFIRMED',
          });
      setBookings((prev) => [saved, ...prev]);
      setActiveTab('manage');
      setStatusBanner({
        type: 'success',
        text: `Booking ${saved.bookingNumber} confirmed! ৳${saved.securityDeposit} security deposit is held safely until return.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not confirm booking.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivate = async (bookingId) => {
    setStatusBanner(null);
    try {
      const updated = await activateRentalBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? (updated ? normalizeBooking(updated) : { ...b, status: 'ACTIVE_RENTAL' }) : b,
        ),
      );
      setStatusBanner({ type: 'success', text: 'Rental marked as active (handed over to renter).' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleCancel = async (bookingId) => {
    setStatusBanner(null);
    try {
      const updated = await cancelRentalBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? updated
              ? normalizeBooking(updated)
              : { ...b, status: 'CANCELLED', depositStatus: 'REFUNDED', depositRefundedAmount: b.securityDeposit }
            : b,
        ),
      );
      setStatusBanner({ type: 'success', text: 'Booking cancelled and full deposit refunded.' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  const handleConfirmReturn = async (booking) => {
    setStatusBanner(null);
    const endDt = new Date(`${booking.endDate}T00:00:00.000Z`);
    const retDt = new Date(`${actualReturnDate}T00:00:00.000Z`);
    const lateDays = Math.max(0, Math.floor((retDt - endDt) / DAY_MS));
    const lateFeeAmount = lateDays * (booking.lateFeePerDay || 100);
    const dmg = Math.max(0, Number(damageDeduction || 0));
    const refund = Math.max(0, booking.securityDeposit - lateFeeAmount - dmg);
    const depositStatus =
      lateFeeAmount + dmg >= booking.securityDeposit && booking.securityDeposit > 0
        ? 'FORFEITED'
        : lateFeeAmount + dmg > 0
        ? 'PARTIALLY_DEDUCTED'
        : 'REFUNDED';

    try {
      const updated = await confirmRentalReturn(booking.id, {
        actualReturnDate,
        inspectionCondition,
        damageDeduction: dmg,
        inspectionNotes,
      });
      setBookings((prev) =>
        prev.map((b) =>
          b.id === booking.id
            ? updated
              ? normalizeBooking(updated)
              : {
                  ...b,
                  status: 'COMPLETED',
                  returnedAt: actualReturnDate,
                  lateDays,
                  lateFeeAmount,
                  damageDeduction: dmg,
                  depositRefundedAmount: refund,
                  depositStatus,
                  inspectionCondition,
                  inspectionNotes,
                }
            : b,
        ),
      );
      setReturningBookingId(null);
      setDamageDeduction(0);
      setInspectionNotes('');
      setStatusBanner({
        type: 'success',
        text: `Return confirmed for ${booking.bookingNumber}. Late fee: ৳${lateFeeAmount}. Deposit refunded: ৳${refund}.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn overflow-y-auto">
      <div className="bg-[#FFF5EB] w-full max-w-4xl rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-[#E9C7B7] relative my-8 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-[#E9C7B7]/60 text-[#542747] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#E9C7B7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#542747] flex items-center justify-center text-[#FFF5EB] shadow-sm">
              <Calendar className="w-5 h-5 text-[#E58B51]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Occasion Rentals & Deposit Vault</div>
              <h2 className="text-xl sm:text-2xl font-black text-[#542747]">Rental Booking & Returns</h2>
            </div>
          </div>

          <div className="flex rounded-xl bg-[#E9C7B7]/50 p-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('book')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'book' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
              }`}
            >
              Book Dates
            </button>
            <button
              onClick={() => setActiveTab('manage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'manage' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
              }`}
            >
              <span>My Rentals</span>
              <span className="w-4 h-4 rounded-full bg-[#A94F2C] text-white text-[10px] flex items-center justify-center font-bold">
                {bookings.filter((b) => b.status !== 'CANCELLED' && b.status !== 'COMPLETED').length}
              </span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusBanner && (
          <div
            className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusBanner.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {statusBanner.text}
            </span>
            <button type="button" onClick={() => setStatusBanner(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: BOOK RENTAL */}
        {activeTab === 'book' && (
          <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-7 space-y-5">
              {/* Garment Card */}
              <div className="bg-white p-4 rounded-2xl border border-[#E9C7B7] flex items-center gap-4">
                <img
                  src={targetItem.image}
                  alt={targetItem.title}
                  className="w-16 h-16 rounded-xl object-cover border border-[#E9C7B7]"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-[#A94F2C]">{targetItem.brand}</div>
                  <div className="font-bold text-sm text-[#542747] truncate">{targetItem.title}</div>
                  <div className="text-[11px] text-[#38302F]/70">
                    ৳{targetItem.dailyRate}/day • Deposit: ৳{securityDeposit} • Late fee: ৳{lateFeePerDay}/day
                  </div>
                </div>
              </div>

              {/* Date Picker */}
              <div className="bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3">
                <div className="text-xs font-bold text-[#542747] uppercase tracking-wider">Select Rental Window</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#542747] mb-1">Start Date</label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] text-xs bg-[#FFF5EB] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#542747] mb-1">Return Date</label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] text-xs bg-[#FFF5EB] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                    />
                  </div>
                </div>

                {/* Live Availability Feedback */}
                {availability && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold flex items-start gap-2 ${
                      availability.available
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border border-red-200 text-red-800'
                    }`}
                  >
                    {availability.available ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    ) : (
                      <Ban className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    )}
                    <div>
                      {availability.available ? (
                        <span>
                          Available for {availability.totalDays} day(s)! No overlapping bookings detected.
                        </span>
                      ) : (
                        <span>
                          {availability.error ||
                            `Dates unavailable — overlaps with booking ${availability.conflicts?.[0]?.bookingNumber} (${availability.conflicts?.[0]?.startDate} to ${availability.conflicts?.[0]?.endDate}).`}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Blocked Calendar Dates */}
                {blockedForItem.length > 0 && (
                  <div className="pt-2 border-t border-[#E9C7B7]/60">
                    <div className="text-[10px] font-bold uppercase text-[#38302F]/60 mb-1.5">
                      Reserved / Blocked Dates on Calendar
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {blockedForItem.map((b) => (
                        <span
                          key={b.id}
                          className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200"
                        >
                          {b.startDate} → {b.endDate} ({b.bookingNumber})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Handover Details */}
              <div className="bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3">
                <div className="text-xs font-bold text-[#542747] uppercase tracking-wider">Pickup / Delivery</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('CAMPUS_PICKUP')}
                    className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                      deliveryOption === 'CAMPUS_PICKUP'
                        ? 'border-[#542747] bg-[#542747] text-white'
                        : 'border-[#E9C7B7] bg-[#FFF5EB] text-[#542747]'
                    }`}
                  >
                    Campus Hub Pickup (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryOption('STANDARD_DELIVERY')}
                    className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                      deliveryOption === 'STANDARD_DELIVERY'
                        ? 'border-[#542747] bg-[#542747] text-white'
                        : 'border-[#E9C7B7] bg-[#FFF5EB] text-[#542747]'
                    }`}
                  >
                    Campus Courier (+৳60)
                  </button>
                </div>
                <input
                  type="text"
                  value={campusLocation}
                  onChange={(e) => setCampusLocation(e.target.value)}
                  placeholder="Campus hall / hub location"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9C7B7] text-xs bg-[#FFF5EB]"
                />
              </div>
            </div>

            {/* Right Column: Price & Deposit Breakdown */}
            <div className="md:col-span-5 space-y-4">
              <div className="bg-white p-5 rounded-2xl border-2 border-[#E9C7B7] space-y-3 text-xs">
                <h3 className="font-black text-sm text-[#542747] uppercase tracking-wider">Deposit & Fee Breakdown</h3>

                <div className="space-y-2 border-y border-[#E9C7B7] py-3">
                  <div className="flex justify-between">
                    <span className="text-[#38302F]/70">
                      Rental ({availability?.totalDays || 0} days × ৳{targetItem.dailyRate})
                    </span>
                    <span className="font-bold text-[#542747]">৳{availability?.estimatedRentalFee || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#38302F]/70">Refundable Security Deposit</span>
                    <span className="font-bold text-[#542747]">৳{securityDeposit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#38302F]/70">Handover Fee</span>
                    <span className="font-bold text-emerald-700">
                      {deliveryOption === 'CAMPUS_PICKUP' ? 'Free' : '৳60'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-base font-black text-[#542747]">
                  <span>Total Due Now</span>
                  <span className="text-[#A94F2C]">
                    ৳{((availability?.totalDueNow || 0) + (deliveryOption === 'STANDARD_DELIVERY' ? 60 : 0)).toLocaleString()}
                  </span>
                </div>

                <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7] text-[11px] text-[#38302F]/80 space-y-1">
                  <div className="font-bold text-[#542747] flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-[#A94F2C]" />
                    <span>Late-Return & Deposit Policy</span>
                  </div>
                  <p>
                    Security deposit of <strong>৳{securityDeposit}</strong> is held in escrow and refunded after return inspection.
                    Late returns incur <strong>৳{lateFeePerDay}/day</strong>, deducted automatically from the deposit.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={!availability?.available || isSubmitting}
                  className="w-full py-3 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isSubmitting ? 'Confirming Booking...' : 'Confirm Rental Booking'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: MANAGE RENTALS & RETURN INSPECTION */}
        {activeTab === 'manage' && (
          <div className="space-y-4">
            {bookings.map((b) => {
              const estLateDays =
                returningBookingId === b.id
                  ? Math.max(
                      0,
                      Math.floor(
                        (new Date(`${actualReturnDate}T00:00:00.000Z`) -
                          new Date(`${b.endDate}T00:00:00.000Z`)) /
                          DAY_MS,
                      ),
                    )
                  : 0;
              const estLateFee = estLateDays * (b.lateFeePerDay || 100);
              const estRefund = Math.max(0, b.securityDeposit - estLateFee - Math.max(0, Number(damageDeduction || 0)));

              return (
                <div key={b.id} className="bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E9C7B7]">
                    <div>
                      <span className="font-mono font-bold text-[#542747]">{b.bookingNumber}</span>
                      <span className="text-[#38302F]/60 ml-2">
                        {b.startDate} → {b.endDate} ({b.totalDays} days)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          b.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'LATE_RETURN'
                            ? 'bg-red-100 text-red-800'
                            : b.status === 'CANCELLED'
                            ? 'bg-gray-200 text-gray-700'
                            : b.status === 'ACTIVE_RENTAL'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {b.status.replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF5EB] border border-[#E9C7B7] text-[#542747] text-[10px] font-bold">
                        Deposit: {b.depositStatus}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-[#542747]">{b.listingTitle}</div>
                      <div className="text-[11px] text-[#38302F]/70">
                        Renter: <strong>{b.renterName}</strong> • Owner: <strong>{b.ownerName}</strong>
                      </div>
                      <div className="text-[11px] text-[#38302F]/60">{b.campusLocation}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-sm text-[#A94F2C]">Fee: ৳{b.totalRentalFee}</div>
                      <div className="text-[11px] text-[#542747]">Deposit Held: ৳{b.securityDeposit}</div>
                      {b.status === 'COMPLETED' && (
                        <div className="text-[11px] font-bold text-emerald-700">
                          Refunded: ৳{b.depositRefundedAmount} {b.lateFeeAmount > 0 ? `(Late Fee: -৳${b.lateFeeAmount})` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {b.inspectionNotes && (
                    <div className="bg-[#FFF5EB] p-2.5 rounded-xl border border-[#E9C7B7] text-[11px] text-[#38302F]/80">
                      <strong>Return Inspection ({b.inspectionCondition || 'GOOD'}):</strong> {b.inspectionNotes}
                    </div>
                  )}

                  {/* Actions */}
                  {b.status !== 'COMPLETED' && b.status !== 'CANCELLED' && (
                    <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#E9C7B7]/60">
                      {b.status === 'CONFIRMED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCancel(b.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 font-bold"
                          >
                            Cancel & Refund Deposit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleActivate(b.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#542747] text-white hover:bg-[#A94F2C] font-bold"
                          >
                            Start Rental Handover
                          </button>
                        </>
                      )}

                      {onScheduleReturn && (
                        <button
                          type="button"
                          onClick={() =>
                            onScheduleReturn({
                              referenceType: 'RENTAL',
                              referenceId: b.bookingNumber,
                              itemTitle: b.listingTitle,
                              type: 'RENTAL_RETURN',
                              senderName: b.renterName,
                              senderLocation: b.campusLocation,
                              recipientName: b.ownerName,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB] font-bold flex items-center gap-1"
                        >
                          <Truck className="w-3.5 h-3.5 text-[#A94F2C]" />
                          <span>Return Courier</span>
                        </button>
                      )}

                      {onReportDispute && (
                        <button
                          type="button"
                          onClick={() =>
                            onReportDispute({
                              referenceType: 'RENTAL',
                              referenceId: b.bookingNumber,
                              itemTitle: b.listingTitle,
                              transactionAmountBDT: b.totalRentalFee + b.securityDeposit,
                              againstPartyName: b.renterName,
                              category: b.status === 'LATE_RETURN' ? 'RENTAL_NON_RETURN' : 'ITEM_DAMAGE',
                            })
                          }
                          className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 font-bold"
                        >
                          Report Issue
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setReturningBookingId(returningBookingId === b.id ? null : b.id);
                          setActualReturnDate(toDateInput(today));
                          setDamageDeduction(0);
                          setInspectionNotes('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Confirm Return</span>
                      </button>
                    </div>
                  )}

                  {/* Inline Return Confirmation & Late-Fee Calculator */}
                  {returningBookingId === b.id && (
                    <div className="bg-[#FFF5EB] p-4 rounded-xl border border-[#E58B51]/60 space-y-3 mt-2">
                      <div className="font-bold text-[#542747] flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#A94F2C]" />
                        <span>Return Inspection & Late-Fee Settlement</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-[#542747] mb-1">Actual Return Date</label>
                          <input
                            type="date"
                            value={actualReturnDate}
                            onChange={(e) => setActualReturnDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[#542747] mb-1">Condition on Return</label>
                          <select
                            value={inspectionCondition}
                            onChange={(e) => setInspectionCondition(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          >
                            <option value="EXCELLENT">Excellent (Clean)</option>
                            <option value="GOOD">Good (Normal Wear)</option>
                            <option value="MINOR_WEAR">Minor Wear</option>
                            <option value="DAMAGED">Damaged</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[#542747] mb-1">Damage Deduction (৳)</label>
                          <input
                            type="number"
                            min="0"
                            max={b.securityDeposit}
                            value={damageDeduction}
                            onChange={(e) => setDamageDeduction(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        placeholder="Inspection notes (e.g., returned clean with hanger)"
                        value={inspectionNotes}
                        onChange={(e) => setInspectionNotes(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-lg border border-[#E9C7B7]">
                        <div className="text-[11px]">
                          Late days: <strong>{estLateDays}</strong> • Late fee:{' '}
                          <strong className="text-red-700">৳{estLateFee}</strong> • Deposit Refund:{' '}
                          <strong className="text-emerald-700">৳{estRefund}</strong>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setReturningBookingId(null)}
                            className="px-3 py-1 rounded-lg border border-[#E9C7B7] text-[#542747] font-bold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmReturn(b)}
                            className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                          >
                            Finalize Return & Refund
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
