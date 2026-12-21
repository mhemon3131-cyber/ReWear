import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';
import { FeedQueryDto, RecordInteractionDto, SavePreferencesDto } from './dto/feed.dto';
import { USER_HEADER } from './lookbooks/lookbook-identity.service';
import { FeedService } from './services/feed.service';

// Member 2 - Feature 8: Personalized Fashion Discovery Feed.
@Controller('discovery/feed')
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  /** Works signed out too; the feed is then ranked by popularity and freshness. */
  @Get()
  getFeed(@Headers(USER_HEADER) user: string | undefined, @Query() query: FeedQueryDto) {
    return this.feed.getFeed(user, query.limit);
  }

  @Put('preferences')
  savePreferences(@Headers(USER_HEADER) user: string | undefined, @Body() dto: SavePreferencesDto) {
    return this.feed.savePreferences(user, dto);
  }

  /** The shopper opened checkout, a swap or the outfit builder for a listing. */
  @Post('interactions')
  @HttpCode(HttpStatus.NO_CONTENT)
  recordInteraction(@Headers(USER_HEADER) user: string | undefined, @Body() dto: RecordInteractionDto) {
    return this.feed.recordInteraction(user, dto.listingId, dto.type);
  }

  /** "Not interested": keep a listing out of this shopper's feed. */
  @Put('hidden/:listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  hide(@Headers(USER_HEADER) user: string | undefined, @Param('listingId') listingId: string) {
    return this.feed.hide(user, listingId);
  }

  @Delete('hidden/:listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  unhide(@Headers(USER_HEADER) user: string | undefined, @Param('listingId') listingId: string) {
    return this.feed.unhide(user, listingId);
  }

  @Delete('hidden')
  @HttpCode(HttpStatus.NO_CONTENT)
  unhideAll(@Headers(USER_HEADER) user: string | undefined) {
    return this.feed.unhide(user);
  }
}
