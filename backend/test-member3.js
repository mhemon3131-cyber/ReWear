// Integration test suite for all 5 Transactions, Swapping, Rentals, Tracking & Disputes features
// Run after `npm run build`: node test-member3.js
const assert = require('assert');
const path = require('path');

const dist = path.join(__dirname, 'dist', 'modules', 'transactions', 'services');
const { CheckoutService } = require(path.join(dist, 'checkout.service.js'));
const { SwapMatchmakerService } = require(path.join(dist, 'swap-matchmaker.service.js'));
const { RentalService } = require(path.join(dist, 'rental.service.js'));
const { TrackingService } = require(path.join(dist, 'tracking.service.js'));
const { DisputeService } = require(path.join(dist, 'dispute.service.js'));

async function runTests() {
  let passed = 0;
  const check = async (name, fn) => {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  };

  console.log('\n=== Feature 11: Unified Checkout & Stripe Payment ===');
  const checkout = new CheckoutService();
  let createdOrder;
  await check('Create order computes delivery fee and sustainable discount', async () => {
    createdOrder = await checkout.createOrder({
      itemId: 'item_99',
      itemTitle: 'Vintage Denim Jacket',
      itemPrice: 2000,
      buyerName: 'Test Student',
      buyerEmail: 'test@bracu.ac.bd',
      deliveryAddress: {
        fullName: 'Test Student',
        phone: '01700000000',
        campus: 'BRACU',
        hallOrBuilding: 'Building 2',
      },
      deliveryOption: 'STANDARD_DELIVERY',
      paymentMethod: 'STRIPE_CARD',
    });
    assert.strictEqual(createdOrder.deliveryFee, 60);
    assert.strictEqual(createdOrder.discount, 50);
    assert.strictEqual(createdOrder.totalAmount, 2010);
  });

  await check('Process Stripe payment generates payment intent and records payment', async () => {
    const res = await checkout.processStripePayment({
      orderId: createdOrder.id,
      amount: createdOrder.totalAmount,
      currency: 'BDT',
      cardBrand: 'Visa',
      cardNumberLast4: '4242',
    });
    assert.strictEqual(res.success, true);
    assert.ok(res.payment.stripePaymentIntentId.startsWith('pi_stripe_'));
    const payments = await checkout.getAllPayments();
    assert.strictEqual(payments.length, 1);
  });

  await check('Cancel order within 2h grace window refunds payment', async () => {
    const res = await checkout.cancelOrder(createdOrder.id);
    assert.strictEqual(res.order.orderStatus, 'CANCELLED');
    assert.strictEqual(res.order.paymentStatus, 'REFUNDED');
  });

  await check('Paying for a cancelled order is rejected', async () => {
    await assert.rejects(
      () =>
        checkout.processStripePayment({
          orderId: createdOrder.id,
          amount: 100,
          cardBrand: 'Visa',
          cardNumberLast4: '4242',
        }),
      /cancelled/i,
    );
  });

  console.log('\n=== Feature 12: AI Swap Matchmaker & Escrow ===');
  const swap = new SwapMatchmakerService();
  const itemA = {
    id: 'swap_a_unique',
    title: 'Olive Cargo Jacket',
    category: 'Outerwear',
    brand: 'Zara',
    size: 'M',
    condition: 'Like New',
    estimatedValueBDT: 1800,
    image: 'https://example.com/a.jpg',
  };
  const itemB = {
    id: 'swap_b_unique',
    title: 'Black Denim Jacket',
    category: 'Outerwear',
    brand: 'Uniqlo',
    size: 'M',
    condition: 'Like New',
    estimatedValueBDT: 1850,
    image: 'https://example.com/b.jpg',
  };

  await check('Compatibility scoring awards 100 for exact match', async () => {
    const score = swap.calculateCompatibility(itemA, itemB);
    assert.strictEqual(score.totalScore, 100);
  });

  await check('AI explanation falls back reliably without API key', async () => {
    const score = swap.calculateCompatibility(itemA, itemB);
    const ai = await swap.generateAiExplanation(itemA, itemB, score);
    assert.ok(ai.aiRationale.length > 20);
    assert.ok(ai.suggestedMessage.length > 20);
  });

  let offer;
  await check('Create, counter, accept (escrow lock), and reject conflicting double-swap', async () => {
    offer = await swap.createSwapOffer({ initiatorItem: itemA, receiverItem: itemB, creditAdjustment: 5 });
    assert.strictEqual(offer.status, 'PROPOSED');

    const countered = await swap.counterSwapOffer(offer.id, {
      counterCashAdjustmentBDT: 50,
      counterCreditAdjustment: 10,
      counterMessage: 'Adding 50 BDT + 10 credits',
    });
    assert.strictEqual(countered.offer.status, 'COUNTERED');

    const accepted = await swap.acceptSwapOffer(offer.id);
    assert.strictEqual(accepted.offer.status, 'ESCROW_LOCKED');
    assert.strictEqual(accepted.offer.isEscrowProtected, true);

    await assert.rejects(
      () => swap.createSwapOffer({ initiatorItem: itemA, receiverItem: { ...itemB, id: 'swap_c' } }),
      /escrow/i,
    );
  });

  await check('Complete swap releases escrow lock', async () => {
    const completed = await swap.completeSwapOffer(offer.id);
    assert.strictEqual(completed.offer.status, 'COMPLETED');
    assert.strictEqual(completed.offer.isEscrowProtected, false);
  });

  console.log('\n=== Feature 13: Rental Booking & Deposit Management ===');
  const rental = new RentalService();
  let booking;
  await check('Check availability and compute fee + deposit + late-fee rule', async () => {
    const avail = await rental.checkAvailability('item_r1', '2027-01-10', '2027-01-12', 300, 700);
    assert.strictEqual(avail.available, true);
    assert.strictEqual(avail.totalDays, 3);
    assert.strictEqual(avail.estimatedRentalFee, 900);
    assert.strictEqual(avail.depositRequired, 700);
    assert.strictEqual(avail.lateFeePerDay, 150);
  });

  await check('Create booking and prevent overlapping bookings', async () => {
    booking = await rental.createBooking({
      listingId: 'item_r1',
      listingTitle: 'Emerald Velvet Blazer',
      renterName: 'Nadia Islam',
      renterEmail: 'nadia@nsu.edu',
      startDate: '2027-01-10',
      endDate: '2027-01-12',
      dailyRate: 300,
      securityDeposit: 700,
    });
    assert.strictEqual(booking.status, 'CONFIRMED');
    await assert.rejects(
      () => rental.createBooking({
          listingId: 'item_r1',
          listingTitle: 'Emerald Velvet Blazer',
          renterName: 'Other User',
          renterEmail: 'other@du.ac.bd',
          startDate: '2027-01-12',
          endDate: '2027-01-15',
          dailyRate: 300,
          securityDeposit: 700,
      }),
      /already booked/i,
    );
  });

  await check('Late return deducts late fees and damage from deposit accurately', async () => {
    await rental.activateBooking(booking.id);
    const returned = await rental.confirmReturn(booking.id, {
      actualReturnDate: '2027-01-14', // 2 days late -> 2 * 150 = 300
      inspectionCondition: 'MINOR_WEAR',
      damageDeduction: 100,
    });
    assert.strictEqual(returned.status, 'COMPLETED');
    assert.strictEqual(returned.lateDays, 2);
    assert.strictEqual(returned.lateFeeAmount, 300);
    assert.strictEqual(returned.damageDeduction, 100);
    assert.strictEqual(returned.depositRefundedAmount, 300); // 700 - 300 - 100
    assert.strictEqual(returned.depositStatus, 'PARTIALLY_DEDUCTED');
  });

  console.log('\n=== Feature 14: Delivery, Pickup & Return Tracking ===');
  const tracking = new TrackingService();
  let ship;
  await check('Create simulated rental shipment, step milestones, confirm delivery, initiate return', async () => {
    ship = await tracking.createShipment({
      referenceType: 'RENTAL',
      referenceId: booking.bookingNumber,
      itemTitle: 'Emerald Velvet Blazer',
      type: 'RENTAL_DELIVERY',
      senderName: 'Owner',
      senderLocation: 'DU Hub',
      recipientName: 'Nadia Islam',
      recipientLocation: 'NSU Hub',
    });
    assert.strictEqual(ship.isSimulated, true);
    assert.strictEqual(ship.status, 'PICKUP_REQUESTED');

    const stepped = await tracking.stepNextStatus(ship.id);
    assert.strictEqual(stepped.status, 'PICKED_UP');

    const confirmed = await tracking.confirmDelivery(ship.id);
    assert.strictEqual(confirmed.deliveryConfirmedByRecipient, true);
    assert.strictEqual(confirmed.status, 'DELIVERED');

    const retLeg = await tracking.initiateRentalReturn(ship.id);
    assert.strictEqual(retLeg.type, 'RENTAL_RETURN');
    assert.strictEqual(retLeg.status, 'RETURN_REQUESTED');
    assert.ok((await tracking.getNotifications()).length >= 3);
  });

  console.log('\n=== Feature 15: Transaction Protection & Dispute Resolution ===');
  const disputes = new DisputeService();
  let dispute;
  await check('Open dispute, attach evidence from both parties, reject excessive refund, resolve', async () => {
    dispute = await disputes.createDispute({
      referenceType: 'ORDER',
      referenceId: 'ORD-2026-7777',
      itemTitle: 'Wool Sweater',
      transactionAmountBDT: 1200,
      category: 'CONDITION_MISMATCH',
      title: 'Small stain on sleeve',
      description: 'Undisclosed ink spot found on sleeve cuff.',
      reportedByName: 'Buyer A',
      reportedByEmail: 'buyer@bracu.ac.bd',
      againstPartyName: 'Seller B',
    });
    assert.strictEqual(dispute.status, 'OPEN');

    await disputes.submitEvidence(dispute.id, {
      submittedByName: 'Buyer A',
      submittedByRole: 'BUYER',
      description: 'Photo attached of cuff stain.',
    });
    await disputes.submitEvidence(dispute.id, {
      submittedByName: 'Seller B',
      submittedByRole: 'SELLER',
      description: 'Pre-dispatch photo.',
    });
    assert.strictEqual(dispute.evidence.length, 2);

    await assert.rejects(
      () => disputes.resolveDispute(dispute.id, {
          remedyType: 'PARTIAL_REFUND',
          refundAmountBDT: 5000,
          resolutionSummary: 'Invalid over-refund',
      }),
      /cannot exceed/i,
    );

    const resolved = await disputes.resolveDispute(dispute.id, {
      remedyType: 'PARTIAL_REFUND',
      refundAmountBDT: 300,
      resolutionSummary: 'Partial refund granted for dry cleaning.',
    });
    assert.strictEqual(resolved.status, 'RESOLVED_PARTIAL_REFUND');
    assert.strictEqual(resolved.refundAmountBDT, 300);
  });

  console.log(`\nALL ${passed} TRANSACTION MODULE TESTS PASSED!\n`);
}

runTests().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
