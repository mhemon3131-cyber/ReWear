import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateRentalBookingDto {
  @IsNotEmpty()
  @IsString()
  listingId: string;

  @IsNotEmpty()
  @IsString()
  listingTitle: string;

  @IsOptional()
  @IsString()
  listingBrand?: string;

  @IsOptional()
  @IsString()
  listingImage?: string;

  @IsOptional()
  @IsString()
  ownerId?: string;

  @IsOptional()
  @IsString()
  ownerName?: string;

  @IsNotEmpty()
  @IsString()
  renterName: string;

  @IsNotEmpty()
  @IsString()
  renterEmail: string;

  @IsNotEmpty()
  @IsString()
  startDate: string; // YYYY-MM-DD

  @IsNotEmpty()
  @IsString()
  endDate: string; // YYYY-MM-DD

  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  dailyRate: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  securityDeposit?: number;

  @IsOptional()
  @IsString()
  deliveryOption?: 'CAMPUS_PICKUP' | 'STANDARD_DELIVERY';

  @IsOptional()
  @IsString()
  campusLocation?: string;
}

export class ConfirmRentalReturnDto {
  @IsOptional()
  @IsString()
  actualReturnDate?: string; // YYYY-MM-DD

  @IsOptional()
  @IsString()
  inspectionCondition?: 'EXCELLENT' | 'GOOD' | 'MINOR_WEAR' | 'DAMAGED';

  @IsOptional()
  @IsNumber()
  @Min(0)
  damageDeduction?: number;

  @IsOptional()
  @IsString()
  inspectionNotes?: string;
}
