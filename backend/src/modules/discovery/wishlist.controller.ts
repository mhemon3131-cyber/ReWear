import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Patch, Post, Put } from '@nestjs/common';
import { MarkAlertsReadDto, UpdateAlertSettingsDto } from './dto/wishlist.dto';
import { USER_HEADER } from './lookbooks/lookbook-identity.service';
import { WishlistService } from './services/wishlist.service';

// Member 2 - Feature 9: Smart Wishlist & Price/Availability Alerts.
// Every route answers with the shopper's current wishlist, alerts and unread count.
@Controller('discovery/wishlist')
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  getWishlist(@Headers(USER_HEADER) user: string | undefined) {
    return this.wishlist.overview(user);
  }

  @Post('alerts/read')
  @HttpCode(HttpStatus.OK)
  markAlertsRead(@Headers(USER_HEADER) user: string | undefined, @Body() dto: MarkAlertsReadDto) {
    return this.wishlist.markAlertsRead(user, dto.ids);
  }

  @Put(':listingId')
  addToWishlist(@Headers(USER_HEADER) user: string | undefined, @Param('listingId') listingId: string) {
    return this.wishlist.add(user, listingId);
  }

  @Patch(':listingId')
  updateAlertSettings(
    @Headers(USER_HEADER) user: string | undefined,
    @Param('listingId') listingId: string,
    @Body() dto: UpdateAlertSettingsDto,
  ) {
    return this.wishlist.updateSettings(user, listingId, dto);
  }

  @Delete(':listingId')
  removeFromWishlist(@Headers(USER_HEADER) user: string | undefined, @Param('listingId') listingId: string) {
    return this.wishlist.remove(user, listingId);
  }
}
