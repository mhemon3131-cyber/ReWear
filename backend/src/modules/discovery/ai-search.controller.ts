// Member 2 - Feature 7: AI Visual & Natural-Language Search (controller).
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AiSearchService } from './services/ai-search.service';
import { AiSearchDto } from './dto/ai-search.dto';

@Controller('discovery/ai-search')
export class AiSearchController {
  constructor(private readonly aiSearch: AiSearchService) {}

  /** Whether Gemini is on, and the limits for queries and photos. */
  @Get('status')
  status() {
    return this.aiSearch.status();
  }

  /** Search by description, photo, or both. Nothing is stored, so this answers 200, not 201. */
  @Post()
  @HttpCode(HttpStatus.OK)
  search(@Body() dto: AiSearchDto) {
    return this.aiSearch.search(dto);
  }
}
