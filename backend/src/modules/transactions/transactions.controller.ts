import { Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { CheckoutService } from './services/checkout.service';
import { SwapMatchmakerService } from './services/swap-matchmaker.service';
import { RentalService } from './services/rental.service';
import { TrackingService } from './services/tracking.service';
import { DisputeService } from './services/dispute.service';
import { TransactionsService } from './transactions.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { ProcessStripePaymentDto } from './dto/stripe-payment.dto';
import { CreateSwapOfferDto, CounterSwapOfferDto } from './dto/swap-offer.dto';
import { ConfirmRentalReturnDto, CreateRentalBookingDto } from './dto/rental-booking.dto';
import { AdvanceShipmentStatusDto, CreateShipmentDto } from './dto/shipment.dto';
import { CreateDisputeDto, ResolveDisputeDto, SubmitEvidenceDto } from './dto/dispute.dto';

@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly checkoutService: CheckoutService,
    private readonly swapMatchmakerService: SwapMatchmakerService,
    private readonly rentalService: RentalService,
    private readonly trackingService: TrackingService,
    private readonly disputeService: DisputeService,
    private readonly transactionsService: TransactionsService,
  ) {}

  // ==========================================
  // UNIFIED CHECKOUT & STRIPE PAYMENT
  // ==========================================

  @Post('checkout/order')
  async createOrder(@Body() dto: CreateOrderDto) {
    return this.checkoutService.createOrder(dto);
  }

  @Post('checkout/stripe-pay')
  @HttpCode(HttpStatus.OK)
  async processStripePayment(@Body() dto: ProcessStripePaymentDto) {
    return this.checkoutService.processStripePayment(dto);
  }

  @Get('payments')
  async getAllPayments() {
    return this.checkoutService.getAllPayments();
  }

  @Get('orders')
  async getOrderHistory(@Query('buyerEmail') buyerEmail?: string) {
    return this.checkoutService.getOrderHistory(buyerEmail);
  }

  @Get('orders/:id')
  async getOrderById(@Param('id') id: string) {
    return this.checkoutService.getOrderById(id);
  }

  @Post('orders/:id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelOrder(@Param('id') id: string) {
    return this.checkoutService.cancelOrder(id);
  }

  // ==========================================
  // AI SWAP MATCHMAKER & ESCROW
  // ==========================================

  @Post('swap-match/calculate')
  @HttpCode(HttpStatus.OK)
  async calculateCompatibility(@Body() body: { itemA: any; itemB: any }) {
    return this.swapMatchmakerService.calculateCompatibility(body.itemA, body.itemB);
  }

  @Post('swap-match/ai-explanation')
  @HttpCode(HttpStatus.OK)
  async generateAiExplanation(@Body() body: { itemA: any; itemB: any }) {
    const compatibility = this.swapMatchmakerService.calculateCompatibility(body.itemA, body.itemB);
    return this.swapMatchmakerService.generateAiExplanation(body.itemA, body.itemB, compatibility);
  }

  @Get('swap-offers')
  async getSwapOffers() {
    return this.swapMatchmakerService.getAllOffers();
  }

  @Post('swap-offers')
  async createSwapOffer(@Body() dto: CreateSwapOfferDto) {
    return this.swapMatchmakerService.createSwapOffer(dto);
  }

  @Post('swap-offers/:id/accept')
  @HttpCode(HttpStatus.OK)
  async acceptSwapOffer(@Param('id') id: string) {
    return this.swapMatchmakerService.acceptSwapOffer(id);
  }

  @Post('swap-offers/:id/counter')
  @HttpCode(HttpStatus.OK)
  async counterSwapOffer(@Param('id') id: string, @Body() dto: CounterSwapOfferDto) {
    return this.swapMatchmakerService.counterSwapOffer(id, dto);
  }

  @Post('swap-offers/:id/complete')
  @HttpCode(HttpStatus.OK)
  async completeSwapOffer(@Param('id') id: string) {
    return this.swapMatchmakerService.completeSwapOffer(id);
  }

  @Post('swap-offers/:id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectSwapOffer(@Param('id') id: string) {
    return this.swapMatchmakerService.rejectSwapOffer(id);
  }

  // ==========================================
  // RENTAL BOOKING & DEPOSIT MANAGEMENT
  // ==========================================

  @Get('rentals/availability')
  async checkRentalAvailability(
    @Query('listingId') listingId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('dailyRate') dailyRate?: string,
    @Query('securityDeposit') securityDeposit?: string,
  ) {
    return this.rentalService.checkAvailability(
      listingId,
      startDate,
      endDate,
      dailyRate ? Number(dailyRate) : undefined,
      securityDeposit ? Number(securityDeposit) : undefined,
    );
  }

  @Get('rentals/calendar/:listingId')
  async getRentalBlockedRanges(@Param('listingId') listingId: string) {
    return this.rentalService.getBlockedRanges(listingId);
  }

  @Get('rentals')
  async getRentals(
    @Query('listingId') listingId?: string,
    @Query('status') status?: string,
    @Query('renterEmail') renterEmail?: string,
  ) {
    return this.rentalService.getBookings({ listingId, status, renterEmail });
  }

  @Get('rentals/:id')
  async getRentalById(@Param('id') id: string) {
    return this.rentalService.getBookingById(id);
  }

  @Post('rentals')
  async createRentalBooking(@Body() dto: CreateRentalBookingDto) {
    return this.rentalService.createBooking(dto);
  }

  @Post('rentals/:id/activate')
  @HttpCode(HttpStatus.OK)
  async activateRental(@Param('id') id: string) {
    return this.rentalService.activateBooking(id);
  }

  @Post('rentals/:id/return')
  @HttpCode(HttpStatus.OK)
  async confirmRentalReturn(@Param('id') id: string, @Body() dto: ConfirmRentalReturnDto) {
    return this.rentalService.confirmReturn(id, dto);
  }

  @Post('rentals/:id/cancel')
  @HttpCode(HttpStatus.OK)
  async cancelRental(@Param('id') id: string) {
    return this.rentalService.cancelBooking(id);
  }

  // ==========================================
  // DELIVERY, PICKUP & RETURN TRACKING
  // ==========================================

  @Get('shipments')
  async getShipments() {
    return this.trackingService.getAllShipments();
  }

  @Get('shipments/notifications/all')
  async getShipmentNotifications() {
    return this.trackingService.getNotifications();
  }

  @Post('shipments/notifications/:id/read')
  @HttpCode(HttpStatus.OK)
  async markShipmentNotificationRead(@Param('id') id: string) {
    return this.trackingService.markNotificationRead(id);
  }

  @Get('shipments/:key')
  async getShipment(@Param('key') key: string) {
    return this.trackingService.getShipmentByIdOrTracking(key);
  }

  @Post('shipments')
  async createShipment(@Body() dto: CreateShipmentDto) {
    return this.trackingService.createShipment(dto);
  }

  @Post('shipments/:id/status')
  @HttpCode(HttpStatus.OK)
  async advanceShipmentStatus(@Param('id') id: string, @Body() dto: AdvanceShipmentStatusDto) {
    return this.trackingService.advanceStatus(id, dto);
  }

  @Post('shipments/:id/step')
  @HttpCode(HttpStatus.OK)
  async stepShipmentStatus(@Param('id') id: string) {
    return this.trackingService.stepNextStatus(id);
  }

  @Post('shipments/:id/confirm-delivery')
  @HttpCode(HttpStatus.OK)
  async confirmDelivery(@Param('id') id: string) {
    return this.trackingService.confirmDelivery(id);
  }

  @Post('shipments/:id/initiate-return')
  async initiateRentalReturn(@Param('id') id: string) {
    return this.trackingService.initiateRentalReturn(id);
  }

  // ==========================================
  // TRANSACTION PROTECTION & DISPUTE RESOLUTION
  // ==========================================

  @Get('disputes')
  async getDisputes(@Query('status') status?: string) {
    return this.disputeService.getAllDisputes(status);
  }

  @Get('disputes/:id')
  async getDisputeById(@Param('id') id: string) {
    return this.disputeService.getDisputeById(id);
  }

  @Post('disputes')
  async createDispute(@Body() dto: CreateDisputeDto) {
    return this.disputeService.createDispute(dto);
  }

  @Post('disputes/:id/evidence')
  async submitDisputeEvidence(@Param('id') id: string, @Body() dto: SubmitEvidenceDto) {
    return this.disputeService.submitEvidence(id, dto);
  }

  @Post('disputes/:id/review')
  @HttpCode(HttpStatus.OK)
  async markDisputeUnderReview(@Param('id') id: string, @Body() body: { adminNotes?: string }) {
    return this.disputeService.markUnderReview(id, body?.adminNotes);
  }

  @Post('disputes/:id/resolve')
  @HttpCode(HttpStatus.OK)
  async resolveDispute(@Param('id') id: string, @Body() dto: ResolveDisputeDto) {
    return this.disputeService.resolveDispute(id, dto);
  }
}
