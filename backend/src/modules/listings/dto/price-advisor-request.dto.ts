import { IsString, IsNotEmpty, IsNumber, IsOptional, IsIn, Min } from 'class-validator';
import { ListingCondition, BrandTier, ListingStatus } from '../entities/listing.entity';

export class PriceAdvisorRequestDto {
  @IsNumber()
  @Min(0)
  originalPrice: number;

  @IsString()
  @IsNotEmpty()
  category: string;

  @IsString()
  @IsOptional()
  brand?: string;

  @IsString()
  @IsOptional()
  @IsIn(['Fast Fashion', 'Premium High-Street', 'Heritage', 'Designer', 'Unbranded'])
  brandTier?: BrandTier;

  @IsString()
  @IsIn(['Brand New w/ Tags', 'Like New', 'Good', 'Fair'])
  condition: ListingCondition;

  @IsOptional()
  @IsNumber()
  @Min(0)
  defectsCount?: number;

  @IsOptional()
  @IsString()
  @IsIn(['Minor', 'Noticeable', 'Moderate'])
  defectSeverity?: 'Minor' | 'Noticeable' | 'Moderate';

  @IsOptional()
  @IsString()
  excludeListingId?: string;
}

export interface ComparableListingSummary {
  id: string;
  title: string;
  brand: string;
  category: string;
  condition: ListingCondition;
  status: ListingStatus;
  originalPrice?: number;
  salePrice?: number;
  swapCredits?: number;
  rentalPricePerDay?: number;
  isHistoricalSale: boolean;
  matchScore: number;
  matchReason: string;
}

export interface HistoricalPriceStats {
  totalComparables: number;
  historicalCount: number;
  activeCount: number;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
}

export class PriceAdvisorResponseDto {
  currency: string;
  originalPrice: number;
  retentionRatePercentage: number;
  estimatedResaleRange: {
    min: number;
    recommended: number;
    max: number;
  };
  recommendedSwapCredits: number;
  recommendedDailyRentalFee: number;
  recommendedSecurityDeposit: number;
  estimatedBuyerSavingsBDT: number;
  depreciationBreakdown: {
    conditionImpact: string;
    brandTierImpact: string;
    categoryDemandImpact: string;
    defectPenalty: string;
  };
  comparableListings: ComparableListingSummary[];
  historicalStats: HistoricalPriceStats | null;
  blendingNote: string;
  isEstimate: boolean;
  estimateDisclaimer: string;
  marketExplanation: string;
}
