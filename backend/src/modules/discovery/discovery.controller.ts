import { Controller, Get, Post, Put, Delete, Query, Body, Param, ParseUUIDPipe, Headers } from '@nestjs/common';
import { MarketplaceSearchService } from './services/marketplace-search.service';
import { LookbookService } from './services/lookbook.service';
import { SearchListingsDto } from './dto/search-listings.dto';
import { SaveLookbookDto } from './dto/save-lookbook.dto';
import { USER_HEADER } from './lookbooks/lookbook-identity.service';

@Controller('discovery')
export class DiscoveryController {
  constructor(
    private readonly marketplaceSearchService: MarketplaceSearchService,
    private readonly lookbookService: LookbookService,
  ) {}

  // Member 2 - Feature 6: Advanced Multi-Filter Marketplace Search
  @Get('search')
  async marketplaceSearch(@Query() dto: SearchListingsDto) {
    return this.marketplaceSearchService.search(dto);
  }

  // Member 2 - Feature 10: Outfit Builder & Digital Lookbook
  @Get('lookbooks/status')
  async lookbookStatus(@Headers(USER_HEADER) user?: string) {
    return this.lookbookService.status(user);
  }

  @Get('lookbooks')
  async listLookbooks(@Headers(USER_HEADER) user?: string) {
    return this.lookbookService.list(user);
  }

  @Get('lookbooks/:id')
  async getLookbook(@Headers(USER_HEADER) user: string | undefined, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.lookbookService.get(user, id);
  }

  @Post('lookbooks')
  async createLookbook(@Headers(USER_HEADER) user: string | undefined, @Body() dto: SaveLookbookDto) {
    return this.lookbookService.create(user, dto);
  }

  @Put('lookbooks/:id')
  async updateLookbook(
    @Headers(USER_HEADER) user: string | undefined,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SaveLookbookDto,
  ) {
    return this.lookbookService.update(user, id, dto);
  }

  @Delete('lookbooks/:id')
  async deleteLookbook(@Headers(USER_HEADER) user: string | undefined, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.lookbookService.remove(user, id);
  }
}
