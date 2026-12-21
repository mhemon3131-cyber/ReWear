import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import {
  DisputeCategory,
  DisputeEntity,
  DisputeStatus,
} from '../entities/dispute.entity';
import { CreateDisputeDto, ResolveDisputeDto, SubmitEvidenceDto } from '../dto/dispute.dto';
import { PostgresStateStore } from '../../../database/postgres-state.store';

@Injectable()
export class DisputeService {
  private loaded = false;
  constructor(private readonly state?: PostgresStateStore) {}

  private disputes: DisputeEntity[] = [
    {
      id: 'dsp_seed_01',
      caseNumber: 'DSP-2026-2074',
      referenceType: 'ORDER',
      referenceId: 'ORD-2026-8120',
      itemTitle: 'Hand-Embroidered Jamdani Fusion Vest',
      transactionAmountBDT: 1450,
      category: DisputeCategory.CONDITION_MISMATCH,
      title: 'Undisclosed tiny loose thread near collar seam',
      description:
        'Listing was marked Like New with no collar flaws, but the garment arrived with a 1cm loose stitch near the neckline.',
      reportedByName: 'Nadia Islam',
      reportedByEmail: 'nadia.islam@northsouth.edu',
      againstPartyName: 'Ayesha Khan',
      status: DisputeStatus.UNDER_REVIEW,
      evidence: [
        {
          id: 'ev_seed_01',
          submittedByName: 'Nadia Islam',
          submittedByRole: 'BUYER',
          description: 'Close-up photo showing the loose thread immediately after opening the reusable mailer.',
          attachmentUrl: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=400',
          submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
        },
        {
          id: 'ev_seed_02',
          submittedByName: 'Ayesha Khan',
          submittedByRole: 'SELLER',
          description: 'Pre-dispatch photo taken at campus drop-off desk. Willing to offer a ৳200 partial refund for tailoring.',
          submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 9),
        },
      ],
      adminNotes: 'Reviewing side-by-side photos; seller already offered partial tailoring credit.',
      refundAmountBDT: 0,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 9),
    },
  ];

  private async ensureLoaded() {
    if (this.loaded) return;
    if (!this.state) { this.loaded = true; return; }
    this.disputes = await this.state.load('disputes', this.disputes);
    this.loaded = true;
  }
  private async persist() { if (this.state) await this.state.save('disputes', this.disputes); }

  async getAllDisputes(status?: string): Promise<DisputeEntity[]> {
    await this.ensureLoaded();
    if (status) {
      return this.disputes.filter((d) => d.status === status);
    }
    return this.disputes;
  }

  async getDisputeById(id: string): Promise<DisputeEntity> {
    await this.ensureLoaded();
    const found = this.disputes.find((d) => d.id === id || d.caseNumber === id);
    if (!found) throw new NotFoundException(`Dispute case ${id} not found.`);
    return found;
  }

  async createDispute(dto: CreateDisputeDto): Promise<DisputeEntity> {
    await this.ensureLoaded();
    if (!Object.values(DisputeCategory).includes(dto.category)) {
      throw new BadRequestException(`Unsupported dispute category: ${dto.category}`);
    }

    const caseNumber = `DSP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const dispute: DisputeEntity = {
      id: `dsp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      caseNumber,
      referenceType: dto.referenceType,
      referenceId: dto.referenceId,
      itemTitle: dto.itemTitle,
      transactionAmountBDT: Number(dto.transactionAmountBDT),
      category: dto.category,
      title: dto.title,
      description: dto.description,
      reportedByName: dto.reportedByName,
      reportedByEmail: dto.reportedByEmail,
      againstPartyName: dto.againstPartyName,
      status: DisputeStatus.OPEN,
      evidence: [],
      refundAmountBDT: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.disputes.unshift(dispute);
    await this.persist();
    return dispute;
  }

  async submitEvidence(id: string, dto: SubmitEvidenceDto): Promise<DisputeEntity> {
    const dispute = await this.getDisputeById(id);
    if (
      dispute.status === DisputeStatus.CLOSED ||
      dispute.status === DisputeStatus.RESOLVED_REFUND ||
      dispute.status === DisputeStatus.RESOLVED_PARTIAL_REFUND ||
      dispute.status === DisputeStatus.RESOLVED_NO_REFUND ||
      dispute.status === DisputeStatus.RESOLVED_REPLACEMENT
    ) {
      throw new BadRequestException(`Cannot attach new evidence to a resolved case (${dispute.status}).`);
    }

    dispute.evidence.push({
      id: `ev_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      submittedByName: dto.submittedByName,
      submittedByRole: dto.submittedByRole,
      description: dto.description,
      attachmentUrl: dto.attachmentUrl,
      submittedAt: new Date(),
    });

    if (dispute.status === DisputeStatus.OPEN || dispute.status === DisputeStatus.EVIDENCE_REQUESTED) {
      dispute.status = DisputeStatus.UNDER_REVIEW;
    }
    dispute.updatedAt = new Date();
    await this.persist();
    return dispute;
  }

  async markUnderReview(id: string, adminNotes?: string): Promise<DisputeEntity> {
    const dispute = await this.getDisputeById(id);
    dispute.status = DisputeStatus.UNDER_REVIEW;
    if (adminNotes) dispute.adminNotes = adminNotes;
    dispute.updatedAt = new Date();
    await this.persist();
    return dispute;
  }

  async resolveDispute(id: string, dto: ResolveDisputeDto): Promise<DisputeEntity> {
    const dispute = await this.getDisputeById(id);
    if (dto.refundAmountBDT > dispute.transactionAmountBDT && dispute.transactionAmountBDT > 0) {
      throw new BadRequestException(
        `Refund amount (৳${dto.refundAmountBDT}) cannot exceed the transaction amount (৳${dispute.transactionAmountBDT}).`,
      );
    }

    let nextStatus: DisputeStatus = DisputeStatus.RESOLVED_NO_REFUND;
    if (dto.remedyType === 'FULL_REFUND' || dto.remedyType === 'DEPOSIT_RELEASE') {
      nextStatus = DisputeStatus.RESOLVED_REFUND;
    } else if (dto.remedyType === 'PARTIAL_REFUND') {
      nextStatus = DisputeStatus.RESOLVED_PARTIAL_REFUND;
    } else if (dto.remedyType === 'REPLACEMENT') {
      nextStatus = DisputeStatus.RESOLVED_REPLACEMENT;
    }

    dispute.status = nextStatus;
    dispute.remedyType = dto.remedyType;
    dispute.refundAmountBDT = Number(dto.refundAmountBDT);
    dispute.resolutionSummary = dto.resolutionSummary;
    if (dto.adminNotes) dispute.adminNotes = dto.adminNotes;
    dispute.resolvedBy = dto.resolvedBy || 'ReWear Trust & Safety Admin';
    dispute.resolvedAt = new Date();
    dispute.updatedAt = new Date();
    await this.persist();
    return dispute;
  }
}
