import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsNumber, IsObject, IsOptional, IsUUID, Max, Min, ValidateNested } from 'class-validator';
import { PRICE_MODES, PriceMode } from '../entities/wishlist.entity';
import { MAX_AMOUNT } from './search-listings.dto';

// Member 2 - Feature 9.

export class PriceTargetDto {
  @IsIn(PRICE_MODES as unknown as string[])
  mode: PriceMode;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Target price must be a number.' })
  @Min(1, { message: 'Target price must be at least 1.' })
  @Max(MAX_AMOUNT, { message: `Target price must be at most ${MAX_AMOUNT}.` })
  amount: number;
}

/** Only the fields that are sent are changed. `target: null` removes the target price. */
export class UpdateAlertSettingsDto {
  @IsOptional()
  @IsBoolean()
  notifyPriceDrop?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyAvailability?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PriceTargetDto)
  target?: PriceTargetDto | null;
}

/** Omit `ids` to mark every alert as read. */
export class MarkAlertsReadDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids?: string[];
}
