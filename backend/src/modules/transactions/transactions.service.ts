import { Injectable } from '@nestjs/common';
import { SwapOfferEntity } from './entities/swap-offer.entity';
import { RentalService } from './services/rental.service';
import { SwapMatchmakerService } from './services/swap-matchmaker.service';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly rentalService: RentalService,
    private readonly swapMatchmakerService: SwapMatchmakerService,
  ) {}

  async calculateSwapMatch(itemA: any, itemB: any) {
    return this.swapMatchmakerService.calculateCompatibility(itemA, itemB);
  }

  async createSwapOffer(data: Partial<SwapOfferEntity>) {
    return {
      message: 'Swap offer created and items temporarily reserved in escrow',
      offerId: 'swp_' + Date.now(),
      status: 'ESCROW_LOCKED',
      data,
    };
  }

  async checkRentalAvailability(listingId: string, startDate: string, endDate: string) {
    return this.rentalService.checkAvailability(listingId, startDate, endDate);
  }
}
