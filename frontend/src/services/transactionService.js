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
  try {
    return await requestJson('/checkout/order', {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    console.warn('Backend offline — using local order generation:', err.message);
    const deliveryFee = orderData.deliveryOption === 'CAMPUS_PICKUP' ? 0 : 60;
    const discount = 50;
    return {
      id: `ord_${Date.now()}`,
      orderNumber: `ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      ...orderData,
      deliveryFee,
      discount,
      totalAmount: Math.max(0, Number(orderData.itemPrice || 0) + deliveryFee - discount),
      orderStatus: 'CONFIRMED',
      paymentStatus: orderData.paymentMethod === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PAID',
      cancellationAllowedUntil: new Date(Date.now() + 1000 * 60 * 60 * 2).toISOString(),
      createdAt: new Date().toISOString(),
      _offline: true,
    };
  }
}

export async function processStripePayment(paymentData) {
  try {
    return await requestJson('/checkout/stripe-pay', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    console.warn('Backend offline — Stripe payment simulated locally:', err.message);
    return {
      success: true,
      payment: {
        id: `pay_${Date.now()}`,
        status: 'SUCCEEDED',
        stripePaymentIntentId: `pi_stripe_${Date.now()}_local`,
        stripeCardLast4: paymentData.cardNumberLast4 || '4242',
      },
      _offline: true,
    };
  }
}

export async function cancelOrder(orderId) {
  try {
    return await requestJson(`/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
    });
  } catch (err) {
    if (err.isServerError) throw err;
    console.warn('Backend offline — cancellation applied locally:', err.message);
    return { success: true, message: 'Order cancelled and refund initiated locally.', _offline: true };
  }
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
  try {
    return await requestJson('/swap-offers', {
      method: 'POST',
      body: JSON.stringify(offerData),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return {
      id: `swp_${Date.now()}`,
      offerNumber: `SWP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      ...offerData,
      status: 'PROPOSED',
      isEscrowProtected: false,
      createdAt: new Date().toISOString(),
      _offline: true,
    };
  }
}

export async function acceptSwapOffer(offerId) {
  try {
    return await requestJson(`/swap-offers/${encodeURIComponent(offerId)}/accept`, {
      method: 'POST',
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return { success: true, message: 'Items locked in Escrow locally.', _offline: true };
  }
}

export async function counterSwapOffer(offerId, payload) {
  try {
    return await requestJson(`/swap-offers/${encodeURIComponent(offerId)}/counter`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return { success: true, _offline: true };
  }
}

export async function completeSwapOffer(offerId) {
  try {
    return await requestJson(`/swap-offers/${encodeURIComponent(offerId)}/complete`, {
      method: 'POST',
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return { success: true, message: 'Swap completed locally.', _offline: true };
  }
}

export async function rejectSwapOffer(offerId) {
  try {
    return await requestJson(`/swap-offers/${encodeURIComponent(offerId)}/reject`, {
      method: 'POST',
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return { success: true, _offline: true };
  }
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
  try {
    return await requestJson('/rentals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function activateRentalBooking(id) {
  try {
    return await requestJson(`/rentals/${encodeURIComponent(id)}/activate`, { method: 'POST' });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function confirmRentalReturn(id, payload) {
  try {
    return await requestJson(`/rentals/${encodeURIComponent(id)}/return`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function cancelRentalBooking(id) {
  try {
    return await requestJson(`/rentals/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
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
  try {
    return await requestJson('/shipments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function stepShipmentStatus(id) {
  try {
    return await requestJson(`/shipments/${encodeURIComponent(id)}/step`, { method: 'POST' });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function confirmShipmentDelivery(id) {
  try {
    return await requestJson(`/shipments/${encodeURIComponent(id)}/confirm-delivery`, { method: 'POST' });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function initiateRentalReturnShipment(id) {
  try {
    return await requestJson(`/shipments/${encodeURIComponent(id)}/initiate-return`, { method: 'POST' });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function getShipmentNotifications() {
  try {
    return await requestJson('/shipments/notifications/all');
  } catch {
    return null;
  }
}

export async function markShipmentNotificationRead(id) {
  try {
    return await requestJson(`/shipments/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
  } catch {
    return null;
  }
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
  try {
    return await requestJson('/disputes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function submitDisputeEvidence(id, payload) {
  try {
    return await requestJson(`/disputes/${encodeURIComponent(id)}/evidence`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function markDisputeUnderReview(id, adminNotes) {
  try {
    return await requestJson(`/disputes/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ adminNotes }),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}

export async function resolveDispute(id, payload) {
  try {
    return await requestJson(`/disputes/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err.isServerError) throw err;
    return null;
  }
}
