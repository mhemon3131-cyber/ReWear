import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { DisputeCategory, DisputePartyRole, DisputeRemedyType } from '../entities/dispute.entity';

export class CreateDisputeDto {
  @IsNotEmpty()
  @IsString()
  referenceType: 'ORDER' | 'SWAP' | 'RENTAL';

  @IsNotEmpty()
  @IsString()
  referenceId: string;

  @IsNotEmpty()
  @IsString()
  itemTitle: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  transactionAmountBDT: number;

  @IsNotEmpty()
  @IsString()
  category: DisputeCategory;

  @IsNotEmpty()
  @IsString()
  title: string;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsNotEmpty()
  @IsString()
  reportedByName: string;

  @IsNotEmpty()
  @IsString()
  reportedByEmail: string;

  @IsNotEmpty()
  @IsString()
  againstPartyName: string;
}

export class SubmitEvidenceDto {
  @IsNotEmpty()
  @IsString()
  submittedByName: string;

  @IsNotEmpty()
  @IsString()
  submittedByRole: DisputePartyRole;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsOptional()
  @IsString()
  attachmentUrl?: string;
}

export class ResolveDisputeDto {
  @IsNotEmpty()
  @IsString()
  remedyType: DisputeRemedyType;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  refundAmountBDT: number;

  @IsNotEmpty()
  @IsString()
  resolutionSummary: string;

  @IsOptional()
  @IsString()
  adminNotes?: string;

  @IsOptional()
  @IsString()
  resolvedBy?: string;
}
