// Member 2 - Feature 7: AI Visual & Natural-Language Search request.
// Send a description, a photo, or both. The browser shrinks photos before sending them.
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBase64,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { MAX_QUERY_LENGTH } from '../ai-search/local-query-parser';

export const AI_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BASE64 = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
export const MAX_SAMPLE_PIXELS = 32 * 32;
export const MAX_RESULTS = 24;

export class AiSearchDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(MAX_QUERY_LENGTH, { message: `Describe what you want in ${MAX_QUERY_LENGTH} characters or fewer.` })
  query?: string;

  /** The photo, sent only when Gemini is on; with Gemini off it never leaves the browser. */
  @ValidateIf((o) => o.imageType !== undefined || o.imageData !== undefined)
  @IsIn(AI_IMAGE_TYPES as unknown as string[], { message: 'The photo must be a JPEG, PNG or WebP image.' })
  imageType?: string;

  /** The photo's bytes in base64. */
  @ValidateIf((o) => o.imageType !== undefined || o.imageData !== undefined)
  @IsString({ message: 'The photo data is not valid.' })
  @MaxLength(MAX_IMAGE_BASE64, { message: 'The photo must be 2 MB or smaller.' })
  @IsBase64(undefined, { message: 'The photo data is not valid.' })
  imageData?: string;

  /** The photo shrunk to a small grid: R, G, B for each pixel, row by row. */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(16 * 3)
  @ArrayMaxSize(MAX_SAMPLE_PIXELS * 3)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(255, { each: true })
  colorSample?: number[];

  /** Width of that grid in pixels. Required with colorSample. */
  @ValidateIf((o) => o.colorSample !== undefined || o.sampleWidth !== undefined)
  @IsInt()
  @Min(4)
  @Max(32)
  sampleWidth?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_RESULTS)
  limit?: number;
}
