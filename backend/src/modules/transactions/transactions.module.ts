import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Member4Module } from '../member4/member4.module';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { CheckoutService } from './services/checkout.service';
import { SwapMatchmakerService } from './services/swap-matchmaker.service';
import { RentalService } from './services/rental.service';
import { TrackingService } from './services/tracking.service';
import { DisputeService } from './services/dispute.service';

@Module({
  imports: [ConfigModule, Member4Module],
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
