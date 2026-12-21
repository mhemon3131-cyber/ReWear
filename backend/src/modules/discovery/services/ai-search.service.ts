// Member 2 - Feature 7: AI Visual & Natural-Language Search (service).
//
// Flow for one search:
//   1. Read the catalogue (Member 1's listings, read-only) and note its categories and sizes.
//   2. Understand the request: Gemini when a key is set, otherwise (or if Gemini fails)
//      the built-in parser plus colour analysis of the photo. Both give a StyleIntent.
//   3. Rank the visible garments against it (style-matcher.ts) and explain each match.
import { BadRequestException, Injectable } from '@nestjs/common';
import { AiSearchDto, MAX_IMAGE_BYTES, AI_IMAGE_TYPES, MAX_SAMPLE_PIXELS } from '../dto/ai-search.dto';
import { MarketplaceSearchService, MARKETPLACE_VISIBLE_STATUSES } from './marketplace-search.service';
import { AiUnavailableError, GeminiStyleClient, PhotoInput } from '../ai-search/gemini-style.client';
import { MAX_QUERY_LENGTH, parseQueryLocally } from '../ai-search/local-query-parser';
import { analysePhotoColours, PhotoColourResult } from '../ai-search/photo-colours';
import { rankListings } from '../ai-search/style-matcher';
import {
  StyleIntent,
  Vocabulary,
  describeIntent,
  emptyIntent,
  hasAnyCriteria,
  mergeIntents,
  toMarketplaceFilters,
} from '../ai-search/style-intent';

const DEFAULT_RESULTS = 12;
const CACHE_SIZE = 200;
const CACHE_MS = 10 * 60_000;

const uniqueSorted = (values: unknown[]) =>
  Array.from(new Set(values.filter((v): v is string => typeof v === 'string' && v.trim() !== ''))).sort((a, b) => a.localeCompare(b));

/** The first bytes of each allowed image type, so only real images are sent to Gemini. */
function looksLikeImage(mimeType: string, bytes: Buffer) {
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === 'image/webp') return bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}

@Injectable()
export class AiSearchService {
  // Same request + same catalogue = same answer, so Gemini is not asked twice (saves free-tier quota).
  private readonly cache = new Map<string, { intent: StyleIntent; model: string; at: number }>();

  constructor(
    private readonly marketplace: MarketplaceSearchService,
    private readonly gemini: GeminiStyleClient,
  ) {}

  status() {
    return {
      ai: this.gemini.describe(),
      limits: {
        maxQueryLength: MAX_QUERY_LENGTH,
        maxImageBytes: MAX_IMAGE_BYTES,
        imageTypes: AI_IMAGE_TYPES,
        maxSamplePixels: MAX_SAMPLE_PIXELS,
      },
    };
  }

  async search(dto: AiSearchDto) {
    const query = dto.query ?? '';
    const photo = this.checkPhoto(dto);
    const colourSample = this.checkSample(dto);
    if (!query && !photo && !colourSample) throw new BadRequestException('Describe what you are looking for, or add a photo.');
    const usedPhoto = Boolean(photo || colourSample);

    const all = await this.marketplace.getAllListingsReadOnly();
    const visible = all.filter((l) => MARKETPLACE_VISIBLE_STATUSES.includes(l.status));
    const vocab: Vocabulary = { categories: uniqueSorted(visible.map((l) => l.category)), sizes: uniqueSorted(visible.map((l) => l.size)) };
    const measured: PhotoColourResult | null = colourSample ? analysePhotoColours(colourSample.samples, colourSample.width) : null;
    const measuredColours = measured?.colours.map((c) => c.name) ?? [];

    const notices: string[] = [];
    let intent: StyleIntent | null = null;
    let interpretedBy: 'gemini' | 'built-in' = 'built-in';
    let model: string | null = null;

    if (this.gemini.enabled) {
      try {
        const answer = photo ? await this.gemini.interpret(query, vocab, photo) : await this.interpretTextWithCache(query, vocab);
        intent = answer.intent;
        model = answer.model;
        interpretedBy = 'gemini';
        // Gemini saw no colour, or only the colour grid was sent: use the measured colours.
        if (!intent.colours.length && measuredColours.length) intent = { ...intent, colours: measuredColours };
      } catch (error) {
        if (!(error instanceof AiUnavailableError)) throw error;
        notices.push(
          `Gemini could not be used because ${error.reason}, so ReWear's built-in search answered` +
            (usedPhoto ? ' and matched your photo by colour only.' : '.'),
        );
      }
    }

    if (!intent) {
      const fromText = query ? parseQueryLocally(query, vocab) : emptyIntent();
      intent = mergeIntents(fromText, { ...emptyIntent(), colours: measuredColours });
      if (usedPhoto && !this.gemini.enabled) notices.push('AI photo recognition is off, so your photo was matched by its colours only.');
    }
    if (usedPhoto && interpretedBy === 'built-in' && !measuredColours.length) {
      notices.push('No clear garment colour was found in the photo.');
    }

    const limit = dto.limit ?? DEFAULT_RESULTS;
    const base = {
      query,
      usedPhoto,
      interpretedBy,
      model,
      intent,
      understood: describeIntent(intent),
      photoColours: measured?.colours ?? [],
      filters: toMarketplaceFilters(intent),
      catalog: { knownIds: all.map((l) => l.id) },
    };

    if (!hasAnyCriteria(intent)) {
      return {
        ...base,
        notices,
        results: [],
        total: 0,
        suggestions: ['ReWear did not recognise any clothing words. Try something like "black oversized jacket under ৳2000".'],
      };
    }

    const ranked = rankListings(visible, intent, limit);
    if (ranked.garmentRelaxed) {
      const named = intent.garments.length ? intent.garments.join(' or ') : intent.categories.join(' or ');
      notices.push(`There is no ${named} right now, so the closest other garments are shown.`);
    }
    return { ...base, notices, results: ranked.results, total: ranked.total, suggestions: ranked.suggestions };
  }

  private async interpretTextWithCache(query: string, vocab: Vocabulary) {
    const key = JSON.stringify([query.toLowerCase(), vocab]);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit;
    const answer = await this.gemini.interpret(query, vocab);
    this.cache.delete(key);
    this.cache.set(key, { ...answer, at: Date.now() });
    // Drop the oldest entry (Maps keep insertion order).
    if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
    return answer;
  }

  private checkPhoto(dto: AiSearchDto): PhotoInput | null {
    if (!dto.imageType || dto.imageData === undefined) return null;
    const bytes = Buffer.from(dto.imageData, 'base64');
    if (bytes.length === 0) throw new BadRequestException('The photo is empty.');
    if (bytes.length > MAX_IMAGE_BYTES) throw new BadRequestException('The photo must be 2 MB or smaller.');
    if (!looksLikeImage(dto.imageType, bytes)) throw new BadRequestException('The file is not a valid JPEG, PNG or WebP photo.');
    return { mimeType: dto.imageType, data: dto.imageData };
  }

  private checkSample(dto: AiSearchDto): { samples: number[]; width: number } | null {
    if (!dto.colorSample) return null;
    const width = dto.sampleWidth!;
    const pixels = dto.colorSample.length / 3;
    if (!Number.isInteger(pixels) || pixels % width !== 0 || pixels / width < 4) {
      throw new BadRequestException('The photo colour grid is incomplete.');
    }
    return { samples: dto.colorSample, width };
  }
}
