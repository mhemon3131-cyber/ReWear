export enum DisputeCategory {
  NON_DELIVERY = 'NON_DELIVERY',
  CONDITION_MISMATCH = 'CONDITION_MISMATCH',
  ITEM_DAMAGE = 'ITEM_DAMAGE',
  RENTAL_NON_RETURN = 'RENTAL_NON_RETURN',
  PAYMENT_ISSUE = 'PAYMENT_ISSUE',
}

export enum DisputeStatus {
  OPEN = 'OPEN',
  UNDER_REVIEW = 'UNDER_REVIEW',
  EVIDENCE_REQUESTED = 'EVIDENCE_REQUESTED',
  RESOLVED_REFUND = 'RESOLVED_REFUND',
  RESOLVED_PARTIAL_REFUND = 'RESOLVED_PARTIAL_REFUND',
  RESOLVED_NO_REFUND = 'RESOLVED_NO_REFUND',
  RESOLVED_REPLACEMENT = 'RESOLVED_REPLACEMENT',
  CLOSED = 'CLOSED',
}

export type DisputePartyRole = 'BUYER' | 'SELLER' | 'RENTER' | 'OWNER' | 'ADMIN';

export type DisputeRemedyType =
  | 'FULL_REFUND'
  | 'PARTIAL_REFUND'
  | 'NO_REFUND'
  | 'REPLACEMENT'
  | 'DEPOSIT_RELEASE'
  | 'DEPOSIT_FORFEIT';

export interface DisputeEvidence {
  id: string;
  submittedByName: string;
  submittedByRole: DisputePartyRole;
  description: string;
  attachmentUrl?: string;
  submittedAt: Date;
}

export class DisputeEntity {
  id: string;
  caseNumber: string;
  referenceType: 'ORDER' | 'SWAP' | 'RENTAL';
  referenceId: string;
  itemTitle: string;
  transactionAmountBDT: number;
  category: DisputeCategory;
  title: string;
  description: string;
  reportedByName: string;
  reportedByEmail: string;
  againstPartyName: string;
  status: DisputeStatus;
  evidence: DisputeEvidence[];
  adminNotes?: string;
  resolutionSummary?: string;
  remedyType?: DisputeRemedyType;
  refundAmountBDT: number;
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
