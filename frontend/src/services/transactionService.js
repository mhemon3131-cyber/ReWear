// ReWear: Transactions Service — connects Checkout, SmartSwap, Rentals, Tracking & Disputes to NestJS backend
const API_ROOT = (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5001/api/v1';
const API_BASE = `${API_ROOT}/transactions`;

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.isServerError = true;
    throw err;
  }
  return data;
}

// ==============================
// 1. CHECKOUT & STRIPE PAYMENT
// ==============================

export async function createOrder(orderData) {
  return requestJson('/checkout/order', { method: 'POST', body: JSON.stringify(orderData) });
}

export async function processStripePayment(paymentData) {
  return requestJson('/checkout/stripe-pay', { method: 'POST', body: JSON.stringify(paymentData) });
}

export async function cancelOrder(orderId) {
  return requestJson(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' });
}

export async function getOrderHistory(buyerEmail) {
  try {
    const query = buyerEmail ? `?buyerEmail=${encodeURIComponent(buyerEmail)}` : '';
    return await requestJson(`/orders${query}`);
  } catch (err) {
    console.warn('Backend offline — returning null for order history:', err.message);
    return null;
  }
}

// ==============================
// 2. SMARTSWAP MATCHMAKER & ESCROW
// ==============================

export async function calculateSwapCompatibility(itemA, itemB) {
  try {
    return await requestJson('/swap-match/calculate', {
      method: 'POST',
      body: JSON.stringify({ itemA, itemB }),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    const delta = Math.abs((Number(itemA?.estimatedValueBDT) || 1500) - (Number(itemB?.estimatedValueBDT) || 1500));
    const sameCategory = (itemA?.category || '').toLowerCase() === (itemB?.category || '').toLowerCase();
    const sameSize = String(itemA?.size || '').toUpperCase() === String(itemB?.size || '').toUpperCase();
    const sameCondition = (itemA?.condition || '').toLowerCase() === (itemB?.condition || '').toLowerCase();
    const categoryScore = sameCategory ? 25 : 15;
    const sizeScore = sameSize ? 25 : 15;
    const valueScore = delta <= 150 ? 25 : delta <= 400 ? 20 : 12;
    const conditionScore = sameCondition ? 25 : 18;
    return {
      categoryScore,
      sizeScore,
      valueScore,
      conditionScore,
      totalScore: Math.min(100, categoryScore + sizeScore + valueScore + conditionScore),
      categoryNote: sameCategory ? `Direct match: ${itemA.category}.` : 'Complementary style pairing.',
      sizeNote: sameSize ? `Exact size match (${itemA.size}).` : `Size difference (${itemA.size} vs ${itemB.size}).`,
      valueNote: delta <= 150 ? `Fair 1:1 trade (delta: ৳${delta}).` : `Valuation gap of ৳${delta}.`,
      conditionNote: sameCondition ? `Matched condition: ${itemA.condition}.` : `${itemA.condition} vs ${itemB.condition}.`,
    };
  }
}

export async function requestAiSwapExplanation(itemA, itemB) {
  try {
    return await requestJson('/swap-match/ai-explanation', {
      method: 'POST',
      body: JSON.stringify({ itemA, itemB }),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    const compatibility = await calculateSwapCompatibility(itemA, itemB);
    const valDiff = Math.abs((Number(itemA?.estimatedValueBDT) || 1500) - (Number(itemB?.estimatedValueBDT) || 1500));
    return {
      compatibility,
      aiModel: 'local-fallback-engine',
      aiRationale: `AI Style & Trade Synergy (${compatibility.totalScore}% Match): ${itemA?.title} pairs well with ${itemB?.title}. ${compatibility.sizeNote} ${compatibility.valueNote} Swapping saves an estimated ${(2600 + compatibility.totalScore * 30).toLocaleString()}L of water.`,
      suggestedMessage: `Hi! I'd love to swap my ${itemA?.title} for your ${itemB?.title} (${compatibility.totalScore}% match on ReWear). ${
        valDiff > 150
          ? `Happy to add ${Math.round(valDiff / 40)} Swap Credits to balance it out!`
          : 'Looks like a very fair 1-to-1 exchange.'
      } Let's meet at the campus hub if you're interested!`,
    };
  }
}

export async function getSwapOffers() {
  try {
    return await requestJson('/swap-offers');
  } catch {
    return null;
  }
}

export async function createSwapOffer(offerData) {
  return requestJson('/swap-offers', { method: 'POST', body: JSON.stringify(offerData) });
}

export async function acceptSwapOffer(offerId) {
  return requestJson(`/swap-offers/${encodeURIComponent(offerId)}/accept`, { method: 'POST' });
}

export async function counterSwapOffer(offerId, payload) {
  return requestJson(`/swap-offers/${encodeURIComponent(offerId)}/counter`, { method: 'POST', body: JSON.stringify(payload) });
}

export async function completeSwapOffer(offerId) {
  return requestJson(`/swap-offers/${encodeURIComponent(offerId)}/complete`, { method: 'POST' });
}

export async function rejectSwapOffer(offerId) {
  return requestJson(`/swap-offers/${encodeURIComponent(offerId)}/reject`, { method: 'POST' });
}

// ==============================
// 3. RENTAL BOOKING & DEPOSITS
// ==============================

export async function getRentals(filters = {}) {
  const params = new URLSearchParams();
  if (filters.listingId) params.set('listingId', String(filters.listingId));
  if (filters.status) params.set('status', filters.status);
  if (filters.renterEmail) params.set('renterEmail', filters.renterEmail);
  const qs = params.toString() ? `?${params.toString()}` : '';
  try {
    return await requestJson(`/rentals${qs}`);
  } catch {
    return null;
  }
}

export async function checkRentalAvailability({ listingId, startDate, endDate, dailyRate, securityDeposit }) {
  const params = new URLSearchParams({
    listingId: String(listingId),
    startDate,
    endDate,
  });
  if (dailyRate) params.set('dailyRate', String(dailyRate));
  if (securityDeposit !== undefined) params.set('securityDeposit', String(securityDeposit));
  try {
    return await requestJson(`/rentals/availability?${params.toString()}`);
  } catch (err) {
    if (err.isServerError) throw err;
    return null; // Caller runs local overlap calculator
  }
}

export async function createRentalBooking(payload) {
  return requestJson('/rentals', { method: 'POST', body: JSON.stringify(payload) });
}

export async function activateRentalBooking(id) {
  return requestJson(`/rentals/${encodeURIComponent(id)}/activate`, { method: 'POST' });
}

export async function confirmRentalReturn(id, payload) {
  return requestJson(`/rentals/${encodeURIComponent(id)}/return`, { method: 'POST', body: JSON.stringify(payload) });
}

export async function cancelRentalBooking(id) {
  return requestJson(`/rentals/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
}

// ==============================
// 4. DELIVERY, PICKUP & RETURN TRACKING
// ==============================

export async function getShipments() {
  try {
    return await requestJson('/shipments');
  } catch {
    return null;
  }
}

export async function lookupShipment(trackingOrId) {
  try {
    return await requestJson(`/shipments/${encodeURIComponent(trackingOrId)}`);
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function createShipment(payload) {
  return requestJson('/shipments', { method: 'POST', body: JSON.stringify(payload) });
}

export async function stepShipmentStatus(id) {
  return requestJson(`/shipments/${encodeURIComponent(id)}/step`, { method: 'POST' });
}

export async function confirmShipmentDelivery(id) {
  return requestJson(`/shipments/${encodeURIComponent(id)}/confirm-delivery`, { method: 'POST' });
}

export async function initiateRentalReturnShipment(id) {
  return requestJson(`/shipments/${encodeURIComponent(id)}/initiate-return`, { method: 'POST' });
}

export async function getShipmentNotifications() {
  try {
    return await requestJson('/shipments/notifications/all');
  } catch {
    return null;
  }
}

export async function markShipmentNotificationRead(id) {
  return requestJson(`/shipments/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}

// ==============================
// 5. TRANSACTION PROTECTION & DISPUTES
// ==============================

export async function getDisputes(status) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  try {
    return await requestJson(`/disputes${qs}`);
  } catch {
    return null;
  }
}

export async function createDispute(payload) {
  return requestJson('/disputes', { method: 'POST', body: JSON.stringify(payload) });
}

export async function submitDisputeEvidence(id, payload) {
  return requestJson(`/disputes/${encodeURIComponent(id)}/evidence`, { method: 'POST', body: JSON.stringify(payload) });
}

export async function markDisputeUnderReview(id, adminNotes) {
  return requestJson(`/disputes/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify({ adminNotes }) });
}

export async function resolveDispute(id, payload) {
  return requestJson(`/disputes/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: JSON.stringify(payload) });
}
