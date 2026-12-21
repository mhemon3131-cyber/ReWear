import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { INTERACTION_TYPES, InteractionType } from '../entities/feed.entity';
import { MAX_AMOUNT, SEARCH_MODES } from './search-listings.dto';

// Member 2 - Feature 8.

const trimmedUnique = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? [...new Set(value.map((v) => (typeof v === 'string' ? v.trim() : v)))] : value;

export class FeedQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Full replacement: anything left out is cleared. */
export class SavePreferencesDto {
  @IsOptional()
  @Transform(trimmedUnique)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(60, { each: true })
  categories?: string[];

  @IsOptional()
  @Transform(trimmedUnique)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(20, { each: true })
  sizes?: string[];

  @IsOptional()
  @Transform(trimmedUnique)
  @IsArray()
  @IsIn(SEARCH_MODES as unknown as string[], { each: true })
  modes?: string[];

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Budget must be a number.' })
  @Min(1, { message: 'Budget must be at least 1.' })
  @Max(MAX_AMOUNT, { message: `Budget must be at most ${MAX_AMOUNT}.` })
  maxPrice?: number | null;
}

export class RecordInteractionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  listingId: string;

  @IsIn(INTERACTION_TYPES as unknown as string[])
  type: InteractionType;
}
