import { Module } from '@nestjs/common';
import { DiscoveryController } from './discovery.controller';
import { WishlistController } from './wishlist.controller';
import { FeedController } from './feed.controller';
import { AiSearchController } from './ai-search.controller';
import { ListingsModule } from '../listings/listings.module';
import { MarketplaceSearchService } from './services/marketplace-search.service';
import { LookbookService } from './services/lookbook.service';
import { WishlistService } from './services/wishlist.service';
import { FeedService } from './services/feed.service';
import { AiSearchService } from './services/ai-search.service';
import { GeminiStyleClient } from './ai-search/gemini-style.client';
import { LookbookIdentityService } from './lookbooks/lookbook-identity.service';
import { LOOKBOOK_REPOSITORY, createLookbookRepository } from './lookbooks/lookbook.repository';
import { SHOPPER_STORE } from './shopper/shopper.store';
import { createShopperStore } from './shopper/shopper-store.factory';

@Module({
  // ListingsModule exports the single shared ListingsService instance, so search sees
  // listings created through POST /listings (Seller Studio) immediately.
  imports: [ListingsModule],
  controllers: [DiscoveryController, WishlistController, FeedController, AiSearchController],
  providers: [
    MarketplaceSearchService,
    LookbookIdentityService,
    LookbookService,
    WishlistService,
    FeedService,
    AiSearchService,
    GeminiStyleClient,
    { provide: LOOKBOOK_REPOSITORY, useFactory: () => createLookbookRepository(process.env) },
    { provide: SHOPPER_STORE, useFactory: () => createShopperStore(process.env) },
  ],
})
export class DiscoveryModule {}
