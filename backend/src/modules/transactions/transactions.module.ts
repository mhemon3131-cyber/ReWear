import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { CheckoutService } from './services/checkout.service';
import { SwapMatchmakerService } from './services/swap-matchmaker.service';
import { RentalService } from './services/rental.service';
import { TrackingService } from './services/tracking.service';
import { DisputeService } from './services/dispute.service';

@Module({
  imports: [ConfigModule],
  controllers: [TransactionsController],
  providers: [
    TransactionsService,
    CheckoutService,
    SwapMatchmakerService,
    RentalService,
    TrackingService,
    DisputeService,
  ],
  exports: [
    TransactionsService,
    CheckoutService,
    SwapMatchmakerService,
    RentalService,
    TrackingService,
    DisputeService,
  ],
})
export class TransactionsModule {}
