import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { SwapOfferEntity, SwapOfferStatus, CompatibilityBreakdown } from '../entities/swap-offer.entity';
import { CreateSwapOfferDto, CounterSwapOfferDto } from '../dto/swap-offer.dto';
import { PostgresStateStore } from '../../../database/postgres-state.store';

@Injectable()
export class SwapMatchmakerService {
  private loaded = false;
  constructor(private readonly state?: PostgresStateStore) {}

  // Active swap offers ledger with Escrow tracking
  private swapOffers: SwapOfferEntity[] = [
    {
      id: 'swp_seed_01',
      offerNumber: 'SWP-2026-3829',
      initiatorId: 'usr_mehedi',
      initiatorName: 'Mehedi Hasan',
      initiatorItem: {
        id: 'item_raw_denim',
        title: 'Sustainable Raw Denim Cargo Pants',
        category: 'Pants & Jeans',
        brand: "Levi's Circular",
        size: '32',
        condition: 'Good',
        estimatedValueBDT: 2100,
        image: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=400',
      },
      receiverId: 'usr_ayesha',
      receiverName: 'Ayesha Khan (BRACU)',
      receiverItem: {
        id: 'item_corduroy_jacket',
        title: 'Vintage Corduroy Oversized Jacket',
        category: 'Outerwear',
        brand: 'Zara Eco-Line',
        size: 'M',
        condition: 'Like New',
        estimatedValueBDT: 1850,
        image: 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400',
      },
      compatibility: {
        categoryScore: 22,
        sizeScore: 25,
        valueScore: 23,
        conditionScore: 22,
        totalScore: 92,
        categoryNote: 'Complementary streetwear aesthetic (cargo bottoms + oversized corduroy layer).',
        sizeNote: '32 waist pants and Medium oversized jacket share an identical unisex fit.',
        valueNote: 'Valuation gap is only ৳250, suitable for a 1-to-1 swap or +20 Swap Credits balance.',
        conditionNote: 'Both garments are verified clean with full defect disclosure.',
      },
      status: SwapOfferStatus.ESCROW_LOCKED,
      cashAdjustmentBDT: 0,
      creditAdjustment: 15,
      aiRationale:
        'Outstanding circular match! Both garments represent university streetwear staples with high demand. Exchanging these items diverts an estimated 5,900L of water and keeps ৳3,950 in student savings.',
      negotiationMessage:
        'Hi Ayesha! I love your Zara Corduroy jacket. Would you be open to exchanging it for my Levi’s Raw Denim cargo pants? I’ve added 15 swap credits to balance the valuation. Let me know!',
      escrowLockedAt: new Date(Date.now() - 1000 * 60 * 30),
      isEscrowProtected: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3),
      updatedAt: new Date(),
    },
  ];

  private async ensureLoaded() {
    if (this.loaded) return;
    if (!this.state) { this.loaded = true; return; }
    this.swapOffers = await this.state.load('swap_offers', this.swapOffers);
    this.loaded = true;
  }
  private async persist() { if (this.state) await this.state.save('swap_offers', this.swapOffers); }

  // Track escrow-locked item IDs to prevent conflicting double-swaps
  private getEscrowLockedItemIds(excludeOfferId?: string): Set<string> {
    const locked = new Set<string>();
    for (const offer of this.swapOffers) {
      if (offer.id === excludeOfferId) continue;
      if (offer.status === SwapOfferStatus.ESCROW_LOCKED || offer.isEscrowProtected) {
        if (offer.initiatorItem?.id) locked.add(String(offer.initiatorItem.id));
        if (offer.receiverItem?.id) locked.add(String(offer.receiverItem.id));
      }
    }
    return locked;
  }

  // 1. Multi-Factor Compatibility Scoring Algorithm (category, size, value, condition)
  calculateCompatibility(itemA: any, itemB: any): CompatibilityBreakdown {
    const catA = (itemA?.category || '').toLowerCase();
    const catB = (itemB?.category || '').toLowerCase();

    // A. Category Score (0-25)
    let categoryScore = 15;
    let categoryNote = 'Different garment categories.';
    if (catA && catA === catB) {
      categoryScore = 25;
      categoryNote = `Direct category match: both are ${itemA.category}.`;
    } else if (
      (catA.includes('outerwear') && (catB.includes('knitwear') || catB.includes('pants') || catB.includes('denim'))) ||
      ((catA.includes('pants') || catA.includes('denim')) && catB.includes('outerwear')) ||
      (catA.includes('tops') && catB.includes('ethnic')) ||
      (catA.includes('ethnic') && catB.includes('tops'))
    ) {
      categoryScore = 22;
      categoryNote = 'Complementary style pairing across campus outfits.';
    }

    // B. Size Score (0-25)
    const sizeA = String(itemA?.size || '').toUpperCase();
    const sizeB = String(itemB?.size || '').toUpperCase();
    let sizeScore = 15;
    let sizeNote = `Size difference (${itemA?.size || 'N/A'} vs ${itemB?.size || 'N/A'}).`;
    if (sizeA && sizeA === sizeB) {
      sizeScore = 25;
      sizeNote = `Exact size alignment: both garments are size ${itemA.size}.`;
    } else if (
      (['M', 'L'].includes(sizeA) && ['M', 'L'].includes(sizeB)) ||
      (['S', 'M'].includes(sizeA) && ['S', 'M'].includes(sizeB)) ||
      (sizeA === '32' && sizeB === 'M') ||
      (sizeA === 'M' && sizeB === '32')
    ) {
      sizeScore = 20;
      sizeNote = 'Adjacent sizes with flexible / oversized fit compatibility.';
    }

    // C. Value Parity Score (0-25)
    const valA = Number(itemA?.estimatedValueBDT) || 1500;
    const valB = Number(itemB?.estimatedValueBDT) || 1500;
    const delta = Math.abs(valA - valB);
    let valueScore = 12;
    let valueNote = `Valuation delta is ৳${delta}. Cash/credit adjustment recommended.`;
    if (delta <= 150) {
      valueScore = 25;
      valueNote = `Near-perfect value parity (delta: ৳${delta}). Direct 1:1 trade is fair.`;
    } else if (delta <= 400) {
      valueScore = 20;
      valueNote = `Minor difference of ৳${delta}. Easily balanced with Swap Credits.`;
    }

    // D. Condition Score (0-25)
    const condA = (itemA?.condition || '').toLowerCase();
    const condB = (itemB?.condition || '').toLowerCase();
    let conditionScore = 18;
    let conditionNote = `Condition pairing: ${itemA?.condition} vs ${itemB?.condition}.`;
    if (condA && condA === condB) {
      conditionScore = 25;
      conditionNote = `Identical condition tier: both items rated as "${itemA.condition}".`;
    }

    const totalScore = Math.min(100, categoryScore + sizeScore + valueScore + conditionScore);

    return {
      categoryScore,
      sizeScore,
      valueScore,
      conditionScore,
      totalScore,
      categoryNote,
      sizeNote,
      valueNote,
      conditionNote,
    };
  }

  // 2. Free-Tier AI Integration (Optional Gemini API via env var + Zero-Failure Local Fallback)
  async generateAiExplanation(itemA: any, itemB: any, compatibility: CompatibilityBreakdown) {
    const valA = Number(itemA?.estimatedValueBDT) || 1500;
    const valB = Number(itemB?.estimatedValueBDT) || 1500;
    const creditSuggest = Math.round(Math.abs(valA - valB) / 40);

    const fallbackRationale = `AI Style & Trade Synergy (${compatibility.totalScore}% Match): This trade pairs ${itemA?.title} with ${itemB?.title}. ${compatibility.sizeNote} ${compatibility.valueNote} Exchanging these pieces diverts an estimated ${(2600 + Math.round(compatibility.totalScore * 30)).toLocaleString()}L of water compared to buying new.`;

    const fallbackMessage = `Hi! I came across your ${itemB?.title} and noticed it's a ${compatibility.totalScore}% match with my ${itemA?.title} on ReWear. Would you be open to swapping? ${
      Math.abs(valA - valB) > 150
        ? `I'm happy to add ${creditSuggest} Swap Credits to balance the value fairly!`
        : 'It looks like a very fair 1-to-1 exchange.'
    } Let me know if you want to hand off at the campus hub!`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && typeof fetch === 'function') {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const prompt = `Return ONLY valid JSON with keys "aiRationale" (2 concise sentences) and "suggestedMessage" (friendly 2-sentence swap pitch). Item A: "${itemA?.title}" (Size ${itemA?.size}, ${itemA?.condition}, ৳${valA}). Item B: "${itemB?.title}" (Size ${itemB?.size}, ${itemB?.condition}, ৳${valB}). Score: ${compatibility.totalScore}%.`;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          },
        );
        if (res.ok) {
          const data: any = await res.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (typeof parsed.aiRationale === 'string' && typeof parsed.suggestedMessage === 'string') {
              return {
                aiRationale: parsed.aiRationale,
                suggestedMessage: parsed.suggestedMessage,
                compatibility,
                aiModel: 'gemini-1.5-flash',
              };
            }
          }
        }
      } catch {
        // Gracefully fall back to local reasoning engine
      } finally {
        clearTimeout(timeout);
      }
    }

    return {
      aiRationale: fallbackRationale,
      suggestedMessage: fallbackMessage,
      compatibility,
      aiModel: 'local-compatibility-engine',
    };
  }

  // 3. Create Swap Offer (validates neither item is already locked in escrow)
  async createSwapOffer(dto: CreateSwapOfferDto): Promise<SwapOfferEntity> {
    await this.ensureLoaded();
    const lockedIds = this.getEscrowLockedItemIds();
    if (lockedIds.has(String(dto.initiatorItem?.id))) {
      throw new ConflictException(`Your item "${dto.initiatorItem.title}" is already locked in another active swap escrow.`);
    }
    if (lockedIds.has(String(dto.receiverItem?.id))) {
      throw new ConflictException(`Target item "${dto.receiverItem.title}" is currently locked in another active swap escrow.`);
    }

    const compatibility = this.calculateCompatibility(dto.initiatorItem, dto.receiverItem);
    const aiData = await this.generateAiExplanation(dto.initiatorItem, dto.receiverItem, compatibility);

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newOffer: SwapOfferEntity = {
      id: `swp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      offerNumber: `SWP-2026-${randomSuffix}`,
      initiatorId: 'usr_mehedi',
      initiatorName: 'Mehedi Hasan',
      initiatorItem: dto.initiatorItem,
      receiverId: 'usr_receiver',
      receiverName: 'Campus Swapper',
      receiverItem: dto.receiverItem,
      compatibility,
      status: SwapOfferStatus.PROPOSED,
      cashAdjustmentBDT: dto.cashAdjustmentBDT || 0,
      creditAdjustment: dto.creditAdjustment || 0,
      aiRationale: aiData.aiRationale,
      negotiationMessage: dto.customMessage || aiData.suggestedMessage,
      isEscrowProtected: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.swapOffers.unshift(newOffer);
    await this.persist();
    return newOffer;
  }

  // 4. Accept Offer & Trigger ESCROW LOCK (prevents conflicting swaps)
  async acceptSwapOffer(offerId: string): Promise<{ success: boolean; message: string; offer: SwapOfferEntity }> {
    await this.ensureLoaded();
    const offer = this.swapOffers.find((o) => o.id === offerId || o.offerNumber === offerId);
    if (!offer) throw new NotFoundException(`Swap offer ${offerId} not found.`);

    if (
      offer.status === SwapOfferStatus.COMPLETED ||
      offer.status === SwapOfferStatus.REJECTED ||
      offer.status === SwapOfferStatus.CANCELLED
    ) {
      throw new BadRequestException(`Cannot accept an offer with status ${offer.status}.`);
    }

    const lockedIds = this.getEscrowLockedItemIds(offer.id);
    if (
      lockedIds.has(String(offer.initiatorItem?.id)) ||
      lockedIds.has(String(offer.receiverItem?.id))
    ) {
      throw new ConflictException(
        'One of the garments in this proposal is already reserved in another escrow-locked swap.',
      );
    }

    offer.status = SwapOfferStatus.ESCROW_LOCKED;
    offer.isEscrowProtected = true;
    offer.escrowLockedAt = new Date();
    offer.updatedAt = new Date();
    await this.persist();

    return {
      success: true,
      message: `Swap Offer ${offer.offerNumber} accepted! Both items are now ESCROW-LOCKED to prevent double-swaps.`,
      offer,
    };
  }

  // 5. Counter-Offer
  async counterSwapOffer(offerId: string, dto: CounterSwapOfferDto): Promise<{ success: boolean; offer: SwapOfferEntity }> {
    await this.ensureLoaded();
    const offer = this.swapOffers.find((o) => o.id === offerId || o.offerNumber === offerId);
    if (!offer) throw new NotFoundException(`Swap offer ${offerId} not found.`);

    if (offer.status === SwapOfferStatus.COMPLETED || offer.status === SwapOfferStatus.REJECTED) {
      throw new BadRequestException(`Cannot counter an offer with status ${offer.status}.`);
    }

    offer.status = SwapOfferStatus.COUNTERED;
    offer.cashAdjustmentBDT = dto.counterCashAdjustmentBDT;
    offer.creditAdjustment = dto.counterCreditAdjustment;
    offer.negotiationMessage = dto.counterMessage;
    offer.updatedAt = new Date();
    await this.persist();

    return { success: true, offer };
  }

  // 6. Complete Escrow Swap (releases lock after campus exchange)
  async completeSwapOffer(offerId: string): Promise<{ success: boolean; message: string; offer: SwapOfferEntity }> {
    await this.ensureLoaded();
    const offer = this.swapOffers.find((o) => o.id === offerId || o.offerNumber === offerId);
    if (!offer) throw new NotFoundException(`Swap offer ${offerId} not found.`);
    if (offer.status !== SwapOfferStatus.ESCROW_LOCKED) {
      throw new BadRequestException(`Only ESCROW_LOCKED offers can be completed (current: ${offer.status}).`);
    }
    offer.status = SwapOfferStatus.COMPLETED;
    offer.isEscrowProtected = false;
    offer.updatedAt = new Date();
    await this.persist();
    return {
      success: true,
      message: `Swap ${offer.offerNumber} completed! Escrow locks have been released.`,
      offer,
    };
  }

  // 7. Reject Offer
  async rejectSwapOffer(offerId: string): Promise<{ success: boolean; offer: SwapOfferEntity }> {
    await this.ensureLoaded();
    const offer = this.swapOffers.find((o) => o.id === offerId || o.offerNumber === offerId);
    if (!offer) throw new NotFoundException(`Swap offer ${offerId} not found.`);

    offer.status = SwapOfferStatus.REJECTED;
    offer.isEscrowProtected = false;
    offer.updatedAt = new Date();
    await this.persist();

    return { success: true, offer };
  }

  // 8. Get All Swap Offers
  async getAllOffers(): Promise<SwapOfferEntity[]> {
    await this.ensureLoaded();
    return this.swapOffers;
  }
}
