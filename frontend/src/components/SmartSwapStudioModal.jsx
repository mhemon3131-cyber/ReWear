import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Lock,
  Send,
  Truck,
  ArrowLeftRight,
  Ban,
} from 'lucide-react';
import {
  acceptSwapOffer,
  completeSwapOffer,
  counterSwapOffer,
  createSwapOffer,
  getSwapOffers,
  rejectSwapOffer,
  requestAiSwapExplanation,
} from '../services/transactionService';

const DEFAULT_CLOSET_ITEMS = [
  {
    id: 'closet_01',
    title: 'Sustainable Raw Denim Cargo Pants',
    category: 'Pants & Jeans',
    brand: "Levi's Circular",
    size: '32',
    condition: 'Good',
    estimatedValueBDT: 2100,
    image: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=400',
  },
  {
    id: 'closet_02',
    title: 'University Vintage Wool Blend Sweater',
    category: 'Knitwear',
    brand: 'Uniqlo Circular',
    size: 'M',
    condition: 'Like New',
    estimatedValueBDT: 1750,
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=400',
  },
  {
    id: 'closet_03',
    title: 'Hand-Woven Jamdani Accent Vest',
    category: 'Tops & Vests',
    brand: 'Aarong Heritage',
    size: 'M',
    condition: 'Brand New w/ Tags',
    estimatedValueBDT: 1950,
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=400',
  },
];

const FALLBACK_MARKETPLACE_ITEMS = [
  {
    id: '1',
    title: 'Vintage Corduroy Oversized Jacket',
    category: 'Outerwear',
    brand: 'Zara Eco-Line',
    size: 'M',
    condition: 'Like New',
    estimatedValueBDT: 1850,
    status: 'ACTIVE',
    modes: ['buy', 'swap', 'rent'],
    image: 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400',
    seller: 'Zerin Tasnim (Seller)',
  },
  {
    id: '2',
    title: 'Hand-Embroidered Jamdani Fusion Vest',
    category: 'Tops & Vests',
    brand: 'Aarong Heritage',
    size: 'S',
    condition: 'Brand New w/ Tags',
    estimatedValueBDT: 1600,
    status: 'ACTIVE',
    modes: ['buy', 'swap'],
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=400',
    seller: 'Tanvir H. (DU)',
  },
  {
    id: '3',
    title: 'Sustainable Raw Denim Cargo Pants',
    category: 'Pants & Jeans',
    brand: "Levi's Circular",
    size: '32',
    condition: 'Good',
    estimatedValueBDT: 2100,
    status: 'ACTIVE',
    modes: ['buy', 'swap', 'rent'],
    image: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=400',
    seller: 'Zerin Tasnim (Seller)',
  },
  {
    id: '4',
    title: 'Knitted Autumn Turtleneck Sweater',
    category: 'Knitwear',
    brand: 'H&M Conscious',
    size: 'L',
    condition: 'Like New',
    estimatedValueBDT: 1200,
    status: 'ACTIVE',
    modes: ['buy', 'swap', 'rent'],
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=400',
    seller: 'Rahim M. (IUB)',
  },
];

function parseNumericBDT(item, fallback = 1850) {
  if (Number(item?.estimatedValueBDT) > 0) return Number(item.estimatedValueBDT);
  if (Number(item?.salePrice) > 0) return Number(item.salePrice);
  const parsed = parseInt(String(item?.price ?? '').replace(/[^\d]/g, ''), 10);
  return parsed > 0 ? parsed : fallback;
}

function normalizeListingItem(item) {
  return {
    id: String(item.id),
    title: item.title || 'ReWear Garment',
    category: item.category || 'Outerwear',
    brand: item.brand || 'ReWear Curated',
    size: item.size || 'M',
    condition: item.condition || 'Like New',
    estimatedValueBDT: parseNumericBDT(item),
    status: item.status || 'ACTIVE',
    modes: Array.isArray(item.modes) ? item.modes : ['buy', 'swap'],
    image:
      item.image ||
      (Array.isArray(item.images) && item.images[0]) ||
      'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400',
    seller: item.seller || item.sellerName || 'Campus Seller',
  };
}

function normalizeOffer(o) {
  return {
    id: o.id,
    offerNumber: o.offerNumber,
    initiatorName: o.initiatorName,
    initiatorItemId: o.initiatorItemId || o.initiatorItem?.id ? String(o.initiatorItemId || o.initiatorItem?.id) : null,
    initiatorItemTitle: o.initiatorItemTitle || o.initiatorItem?.title || 'Offered Garment',
    receiverName: o.receiverName,
    receiverItemId: o.receiverItemId || o.receiverItem?.id ? String(o.receiverItemId || o.receiverItem?.id) : null,
    receiverItemTitle: o.receiverItemTitle || o.receiverItem?.title || 'Requested Garment',
    compatibilityScore: o.compatibilityScore ?? o.compatibility?.totalScore ?? 80,
    status: o.status,
    cashAdjustment: o.cashAdjustment ?? o.cashAdjustmentBDT ?? 0,
    creditAdjustment: o.creditAdjustment ?? 0,
    isEscrowProtected: Boolean(o.isEscrowProtected),
    aiNote: o.aiNote || o.aiRationale || '',
    negotiationMessage: o.negotiationMessage || '',
    createdAt: o.createdAt
      ? new Date(o.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'Just now',
  };
}

// Mirrors backend SwapMatchmakerService.calculateCompatibility() identically
function calculateCompatibilityScore(itemA, itemB) {
  const catA = (itemA?.category || '').toLowerCase();
  const catB = (itemB?.category || '').toLowerCase();

  let cat = 15;
  let categoryNote = 'Different garment categories.';
  if (catA && catA === catB) {
    cat = 25;
    categoryNote = `Direct match: both are ${itemA.category}.`;
  } else if (
    (catA.includes('outerwear') && (catB.includes('knitwear') || catB.includes('pants') || catB.includes('denim'))) ||
    ((catA.includes('pants') || catA.includes('denim')) && catB.includes('outerwear')) ||
    (catA.includes('tops') && catB.includes('ethnic')) ||
    (catA.includes('ethnic') && catB.includes('tops'))
  ) {
    cat = 22;
    categoryNote = 'Complementary style pairing across campus outfits.';
  }

  const sizeA = String(itemA?.size || '').toUpperCase();
  const sizeB = String(itemB?.size || '').toUpperCase();
  let sz = 15;
  let sizeNote = `Size difference (${itemA?.size || 'N/A'} vs ${itemB?.size || 'N/A'}).`;
  if (sizeA && sizeA === sizeB) {
    sz = 25;
    sizeNote = `Exact size match (${itemA.size}).`;
  } else if (
    (['M', 'L'].includes(sizeA) && ['M', 'L'].includes(sizeB)) ||
    (['S', 'M'].includes(sizeA) && ['S', 'M'].includes(sizeB)) ||
    (sizeA === '32' && sizeB === 'M') ||
    (sizeA === 'M' && sizeB === '32')
  ) {
    sz = 20;
    sizeNote = 'Adjacent sizes with flexible fit compatibility.';
  }

  const valA = Number(itemA?.estimatedValueBDT) || 1500;
  const valB = Number(itemB?.estimatedValueBDT) || 1500;
  const delta = Math.abs(valA - valB);
  let val = 12;
  let valueNote = `Gap of ৳${delta}. Cash/credit adjustment suggested.`;
  if (delta <= 150) {
    val = 25;
    valueNote = `Near-perfect parity (delta: ৳${delta}). Fair 1:1 trade.`;
  } else if (delta <= 400) {
    val = 20;
    valueNote = `Minor gap of ৳${delta}. Easy to balance with Swap Credits.`;
  }

  const condA = (itemA?.condition || '').toLowerCase();
  const condB = (itemB?.condition || '').toLowerCase();
  let cond = 18;
  let conditionNote = `${itemA?.condition} vs ${itemB?.condition}.`;
  if (condA && condA === condB) {
    cond = 25;
    conditionNote = `Identical condition: ${itemA.condition}.`;
  }

  const total = Math.min(100, cat + sz + val + cond);
  return { cat, sz, val, cond, total, delta, categoryNote, sizeNote, valueNote, conditionNote };
}

export default function SmartSwapStudioModal({
  isOpen,
  onClose,
  targetItem,
  listings = [],
  currentUser,
  onOfferCreated,
  onArrangeDelivery,
}) {
  const [activeTab, setActiveTab] = useState('studio'); // 'studio' | 'offers'

  // Build normalized marketplace catalog (live listings + fallback)
  const marketplaceCatalog = useMemo(() => {
    const source = Array.isArray(listings) && listings.length > 0 ? listings : FALLBACK_MARKETPLACE_ITEMS;
    const map = new Map();
    source.forEach((raw) => {
      const normalized = normalizeListingItem(raw);
      map.set(normalized.id, normalized);
    });
    if (targetItem && targetItem.id !== undefined && targetItem.id !== null) {
      const normTarget = normalizeListingItem(targetItem);
      if (!map.has(normTarget.id)) map.set(normTarget.id, normTarget);
    }
    return Array.from(map.values());
  }, [listings, targetItem]);

  // Combine personal closet + marketplace items so users can compare ANY pair
  const userClosetCatalog = useMemo(() => {
    return DEFAULT_CLOSET_ITEMS.map((item) => normalizeListingItem({ ...item, seller: currentUser?.name || 'Your Closet' }));
  }, [currentUser?.name]);

  const allSelectableItems = useMemo(() => {
    const ids = new Set(userClosetCatalog.map((i) => i.id));
    const extras = marketplaceCatalog.filter((i) => !ids.has(i.id));
    return [...userClosetCatalog, ...extras];
  }, [userClosetCatalog, marketplaceCatalog]);

  // Selected IDs (both sides are freely selectable by the user!)
  const [selectedClosetId, setSelectedClosetId] = useState(DEFAULT_CLOSET_ITEMS[0].id);
  const [selectedTargetId, setSelectedTargetId] = useState(
    targetItem?.id !== undefined ? String(targetItem.id) : marketplaceCatalog[0]?.id || '1',
  );

  // Adjustments & Negotiation
  const [cashAdjustment, setCashAdjustment] = useState(0);
  const [creditAdjustment, setCreditAdjustment] = useState(10);
  const [negotiationMessage, setNegotiationMessage] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiRationale, setAiRationale] = useState('');
  const [statusBanner, setStatusBanner] = useState(null);
  const [counteringId, setCounteringId] = useState(null);
  const [counterCash, setCounterCash] = useState(0);
  const [counterCredits, setCounterCredits] = useState(15);
  const [counterMsg, setCounterMsg] = useState('');

  // Swap Offers Ledger (synced with backend when reachable)
  const [offersList, setOffersList] = useState([
    {
      id: 'swp_seed_01',
      offerNumber: 'SWP-2026-3829',
      initiatorName: 'Mehedi Hasan',
      initiatorItemId: 'item_raw_denim',
      initiatorItemTitle: "Levi's Raw Denim Cargo Pants",
      receiverName: 'Ayesha Khan (BRACU)',
      receiverItemId: 'item_corduroy_jacket',
      receiverItemTitle: 'Vintage Corduroy Oversized Jacket',
      compatibilityScore: 92,
      status: 'ESCROW_LOCKED',
      cashAdjustment: 0,
      creditAdjustment: 15,
      isEscrowProtected: true,
      aiNote: 'High style compatibility. 5,900L of water saved through exchange.',
      createdAt: 'Today, 2:15 PM',
    },
    {
      id: 'swp_02',
      offerNumber: 'SWP-2026-5120',
      initiatorName: 'Tanvir Hossain (DU)',
      initiatorItemId: 'item_panjabi_01',
      initiatorItemTitle: 'Embroidered Cotton Panjabi',
      receiverName: 'Mehedi Hasan',
      receiverItemId: 'item_wool_sweater',
      receiverItemTitle: 'Wool Blend Sweater',
      compatibilityScore: 78,
      status: 'PROPOSED',
      cashAdjustment: 100,
      creditAdjustment: 0,
      isEscrowProtected: false,
      aiNote: 'Seasonal disparity, compensated by +৳100 cash adjustment.',
      createdAt: 'Yesterday, 6:40 PM',
    },
  ]);

  // Sync target selection and reset transient UI only when modal opens or target item ID changes
  useEffect(() => {
    if (!isOpen) return;
    setStatusBanner(null);
    setCounteringId(null);
    setActiveTab('studio');
    setAiRationale('');
    setNegotiationMessage('');

    if (targetItem?.id !== undefined && targetItem?.id !== null) {
      setSelectedTargetId(String(targetItem.id));
    }

    getSwapOffers().then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setOffersList(data.map(normalizeOffer));
      }
    });
  }, [isOpen, targetItem?.id]);

  // Derive active compared items cleanly
  const selectedClosetItem =
    allSelectableItems.find((i) => i.id === selectedClosetId) || userClosetCatalog[0];

  const marketplaceItem =
    marketplaceCatalog.find((i) => i.id === selectedTargetId) || marketplaceCatalog[0];

  // Track which item IDs are currently escrow-locked in active offers
  const escrowLockedIds = useMemo(() => {
    const locked = new Set();
    offersList.forEach((offer) => {
      if (offer.status === 'ESCROW_LOCKED' || offer.isEscrowProtected) {
        if (offer.initiatorItemId) locked.add(String(offer.initiatorItemId));
        if (offer.receiverItemId) locked.add(String(offer.receiverItemId));
      }
    });
    return locked;
  }, [offersList]);

  // Clear stale AI output whenever user changes either compared item
  const handleSelectClosetItem = (id) => {
    setSelectedClosetId(String(id));
    setAiRationale('');
    setNegotiationMessage('');
    setStatusBanner(null);
  };

  const handleSelectTargetItem = (id) => {
    setSelectedTargetId(String(id));
    setAiRationale('');
    setNegotiationMessage('');
    setStatusBanner(null);
  };

  // One-click swap positions between left and right selectors
  const handleFlipComparison = () => {
    const prevLeft = selectedClosetItem.id;
    const prevRight = marketplaceItem.id;
    const rightCanGoLeft = allSelectableItems.some((i) => i.id === prevRight);
    const leftCanGoRight = marketplaceCatalog.some((i) => i.id === prevLeft);
    if (rightCanGoLeft && leftCanGoRight) {
      setSelectedClosetId(prevRight);
      setSelectedTargetId(prevLeft);
      setAiRationale('');
      setNegotiationMessage('');
      setStatusBanner(null);
    }
  };

  if (!isOpen) return null;

  const comp = calculateCompatibilityScore(selectedClosetItem, marketplaceItem);
  const isSameItem =
    selectedClosetItem.id === marketplaceItem.id ||
    selectedClosetItem.title.trim().toLowerCase() === marketplaceItem.title.trim().toLowerCase();
  const isTargetUnavailable =
    marketplaceItem.status === 'SOLD' ||
    marketplaceItem.status === 'RENTED' ||
    marketplaceItem.status === 'RESERVED' ||
    escrowLockedIds.has(marketplaceItem.id);
  const isClosetLocked = escrowLockedIds.has(selectedClosetItem.id);
  const cannotPropose = isSameItem || isTargetUnavailable || isClosetLocked;

  const matchBadgeLabel =
    comp.total >= 85 ? 'High Synergy' : comp.total >= 70 ? 'Fair Exchange' : 'Needs Adjustment';
  const matchBadgeClass =
    comp.total >= 85
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : comp.total >= 70
      ? 'text-amber-800 bg-amber-50 border-amber-200'
      : 'text-red-700 bg-red-50 border-red-200';

  // Suggest fair credits based on value delta
  const suggestedCredits = Math.min(40, Math.round(comp.delta / 40));

  // Trigger AI Analysis (calls backend Gemini API + fallback engine)
  const handleGenerateAiInsight = async () => {
    if (isSameItem) {
      setStatusBanner({ type: 'error', text: 'Please select two different garments to compare.' });
      return;
    }
    setIsAiGenerating(true);
    setStatusBanner(null);
    try {
      const result = await requestAiSwapExplanation(selectedClosetItem, marketplaceItem);
      setAiRationale(result.aiRationale);
      setNegotiationMessage(result.suggestedMessage);
      setStatusBanner({
        type: 'success',
        text: `AI trade insight generated via ${result.aiModel === 'gemini-1.5-flash' ? 'Gemini 1.5 Flash' : 'ReWear Compatibility Engine'}.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not generate AI insight.' });
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Send Swap Offer (enforces escrow lock & self-swap checks)
  const handleSendOffer = async () => {
    if (isSameItem) {
      setStatusBanner({ type: 'error', text: 'Cannot swap an item with itself. Select two different garments.' });
      return;
    }
    if (isTargetUnavailable) {
      setStatusBanner({ type: 'error', text: 'Selected marketplace item is currently unavailable or escrow-locked.' });
      return;
    }
    if (isClosetLocked) {
      setStatusBanner({ type: 'error', text: 'Your selected closet item is already locked in an active swap escrow.' });
      return;
    }

    setStatusBanner(null);
    try {
      const saved = await createSwapOffer({
        initiatorItem: selectedClosetItem,
        receiverItem: marketplaceItem,
        cashAdjustmentBDT: cashAdjustment,
        creditAdjustment,
        customMessage: negotiationMessage,
      });
      const newOffer = normalizeOffer({
        ...saved,
        initiatorName: saved.initiatorName || currentUser?.name || 'Mehedi Hasan',
        initiatorItemId: saved.initiatorItem?.id || selectedClosetItem.id,
        initiatorItemTitle: saved.initiatorItem?.title || selectedClosetItem.title,
        receiverName: saved.receiverName || marketplaceItem.seller,
        receiverItemId: saved.receiverItem?.id || marketplaceItem.id,
        receiverItemTitle: saved.receiverItem?.title || marketplaceItem.title,
        compatibilityScore: saved.compatibility?.totalScore ?? comp.total,
        aiNote:
          saved.aiRationale ||
          aiRationale ||
          `Automated trade proposal with ${comp.total}% algorithmic compatibility.`,
      });
      setOffersList((prev) => [newOffer, ...prev]);
      setActiveTab('offers');
      setStatusBanner({ type: 'success', text: `Swap offer ${newOffer.offerNumber} submitted!` });
      if (onOfferCreated) onOfferCreated(newOffer);
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not create swap offer.' });
    }
  };

  const handleAcceptOffer = async (offerId) => {
    setStatusBanner(null);
    try {
      await acceptSwapOffer(offerId);
      setOffersList((prev) =>
        prev.map((item) =>
          item.id === offerId ? { ...item, status: 'ESCROW_LOCKED', isEscrowProtected: true } : item,
        ),
      );
      setStatusBanner({
        type: 'success',
        text: 'Offer accepted! Both garments are now ESCROW-LOCKED to prevent double-swaps.',
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not lock escrow for this offer.' });
    }
  };

  const handleSubmitCounter = async (offerId) => {
    setStatusBanner(null);
    try {
      await counterSwapOffer(offerId, {
        counterCashAdjustmentBDT: Number(counterCash),
        counterCreditAdjustment: Number(counterCredits),
        counterMessage: counterMsg || 'Proposing a balanced adjustment.',
      });
      setOffersList((prev) =>
        prev.map((item) =>
          item.id === offerId
            ? {
                ...item,
                status: 'COUNTERED',
                cashAdjustment: Number(counterCash),
                creditAdjustment: Number(counterCredits),
                negotiationMessage: counterMsg || 'Proposing a balanced adjustment.',
              }
            : item,
        ),
      );
      setCounteringId(null);
      setCounterMsg('');
      setStatusBanner({ type: 'success', text: 'Counter-offer sent!' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not counter offer.' });
    }
  };

  const handleCompleteOffer = async (offerId) => {
    setStatusBanner(null);
    try {
      await completeSwapOffer(offerId);
      setOffersList((prev) =>
        prev.map((item) =>
          item.id === offerId ? { ...item, status: 'COMPLETED', isEscrowProtected: false } : item,
        ),
      );
      setStatusBanner({ type: 'success', text: 'Exchange completed! Escrow locks released.' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not complete swap.' });
    }
  };

  const handleRejectOffer = async (offerId) => {
    setStatusBanner(null);
    try {
      await rejectSwapOffer(offerId);
      setOffersList((prev) =>
        prev.map((item) =>
          item.id === offerId ? { ...item, status: 'REJECTED', isEscrowProtected: false } : item,
        ),
      );
      setStatusBanner({ type: 'success', text: 'Offer rejected.' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: err.message || 'Could not reject offer.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn overflow-y-auto">
      <div className="bg-[#FFF5EB] w-full max-w-4xl rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-[#E9C7B7] relative my-8 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-[#E9C7B7]/60 text-[#542747] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-[#E9C7B7]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#542747] flex items-center justify-center text-[#FFF5EB] shadow-sm">
              <RefreshCw className="w-5 h-5 text-[#E58B51]" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">SmartSwap Intelligent Exchange</div>
              <h2 className="text-xl sm:text-2xl font-black text-[#542747]">
                SmartSwap Matchmaker & Escrow Studio
              </h2>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex rounded-xl bg-[#E9C7B7]/50 p-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('studio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'studio' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
              }`}
            >
              Matchmaker Studio
            </button>
            <button
              onClick={() => setActiveTab('offers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'offers' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
              }`}
            >
              <span>Escrow Offers</span>
              <span className="w-4 h-4 rounded-full bg-[#A94F2C] text-white text-[10px] flex items-center justify-center font-bold">
                {offersList.filter((o) => o.status === 'ESCROW_LOCKED').length}
              </span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusBanner && (
          <div
            className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {statusBanner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              {statusBanner.text}
            </span>
            <button type="button" onClick={() => setStatusBanner(null)} className="opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: MATCHMAKER STUDIO */}
        {activeTab === 'studio' && (
          <div className="space-y-6">
            {/* Same-item / availability warning */}
            {isSameItem && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                <span>You selected the same garment on both sides. Please choose two different products to compare and swap.</span>
              </div>
            )}
            {!isSameItem && (isTargetUnavailable || isClosetLocked) && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
                <Ban className="w-4 h-4 shrink-0" />
                <span>
                  {isClosetLocked
                    ? 'Your selected garment is currently locked in another active escrow swap.'
                    : `Selected marketplace garment is unavailable (${marketplaceItem.status}). Choose another active listing.`}
                </span>
              </div>
            )}

            {/* 1. Comparison Board — BOTH Sides Freely Selectable */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              {/* Left Item: User's Offered Garment */}
              <div className="md:col-span-5 bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3 flex flex-col">
                <div className="text-xs font-bold text-[#A94F2C] uppercase flex items-center justify-between">
                  <span>Your Offered Garment</span>
                  {isClosetLocked && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> Escrow
                    </span>
                  )}
                </div>

                {/* Dropdown Selector for full readability */}
                <div>
                  <label className="block text-[10px] font-bold text-[#38302F]/60 uppercase mb-1">
                    Choose item to offer:
                  </label>
                  <select
                    value={selectedClosetItem.id}
                    onChange={(e) => handleSelectClosetItem(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB] text-xs font-semibold text-[#542747] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                  >
                    <optgroup label="Your Closet Pieces">
                      {userClosetCatalog.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title} ({item.size} • ৳{item.estimatedValueBDT})
                          {escrowLockedIds.has(item.id) ? ' [Locked]' : ''}
                        </option>
                      ))}
                    </optgroup>
                    {marketplaceCatalog.some((m) => !userClosetCatalog.some((c) => c.id === m.id)) && (
                      <optgroup label="Compare Any Marketplace Item">
                        {marketplaceCatalog
                          .filter((m) => !userClosetCatalog.some((c) => c.id === m.id))
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.title} ({item.size} • ৳{item.estimatedValueBDT})
                              {escrowLockedIds.has(item.id) ? ' [Locked]' : ''}
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#FFF5EB] border border-[#E9C7B7]/60">
                  <img
                    src={selectedClosetItem.image}
                    alt={selectedClosetItem.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-1 mt-auto">
                  <div className="text-[10px] font-bold uppercase text-[#38302F]/50">
                    {selectedClosetItem.brand} • {selectedClosetItem.category}
                  </div>
                  <h4 className="font-bold text-sm text-[#542747] leading-snug">{selectedClosetItem.title}</h4>
                  <div className="flex justify-between text-xs text-[#38302F]/70 pt-1">
                    <span>
                      Size {selectedClosetItem.size} • {selectedClosetItem.condition}
                    </span>
                    <span className="font-bold text-[#542747]">Est. ৳{selectedClosetItem.estimatedValueBDT}</span>
                  </div>
                </div>
              </div>

              {/* Middle: Compatibility Gauge + Swap Sides Button */}
              <div className="md:col-span-2 flex flex-col items-center justify-center text-center p-2 space-y-2.5">
                <div className="w-20 h-20 rounded-full bg-[#542747] text-[#FFF5EB] flex flex-col items-center justify-center shadow-lg border-2 border-[#E58B51]">
                  <span className="text-2xl font-black leading-none">{isSameItem ? '—' : `${comp.total}%`}</span>
                  <span className="text-[9px] uppercase font-bold text-[#E9C7B7] mt-0.5">Match</span>
                </div>
                {!isSameItem && (
                  <div className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${matchBadgeClass}`}>
                    {matchBadgeLabel}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleFlipComparison}
                  disabled={!marketplaceCatalog.some((i) => i.id === selectedClosetItem.id)}
                  title="Swap comparison sides"
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#E9C7B7] hover:bg-[#E9C7B7]/40 disabled:opacity-40 disabled:cursor-not-allowed text-[10px] font-bold text-[#542747] flex items-center gap-1 transition-colors"
                >
                  <ArrowLeftRight className="w-3 h-3 text-[#A94F2C]" />
                  <span>Flip</span>
                </button>
              </div>

              {/* Right Item: Marketplace Target — NOW FULLY SELECTABLE */}
              <div className="md:col-span-5 bg-white p-4 rounded-2xl border border-[#E9C7B7] space-y-3 flex flex-col">
                <div className="text-xs font-bold text-[#542747] uppercase flex items-center justify-between gap-2">
                  <span>Marketplace Garment</span>
                  <span className="text-[10px] text-[#A94F2C] font-semibold truncate">{marketplaceItem.seller}</span>
                </div>

                {/* Dropdown Selector for Marketplace Garments */}
                <div>
                  <label className="block text-[10px] font-bold text-[#38302F]/60 uppercase mb-1">
                    Choose marketplace product to compare:
                  </label>
                  <select
                    value={marketplaceItem.id}
                    onChange={(e) => handleSelectTargetItem(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#E9C7B7] bg-[#FFF5EB] text-xs font-semibold text-[#542747] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                  >
                    {marketplaceCatalog.map((item) => {
                      const unavailable =
                        item.status === 'SOLD' ||
                        item.status === 'RENTED' ||
                        item.status === 'RESERVED' ||
                        escrowLockedIds.has(item.id);
                      return (
                        <option key={item.id} value={item.id}>
                          {item.title} ({item.size} • ৳{item.estimatedValueBDT})
                          {unavailable ? ` [${escrowLockedIds.has(item.id) ? 'Escrow' : item.status}]` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="aspect-4/3 rounded-xl overflow-hidden bg-[#FFF5EB] border border-[#E9C7B7]/60">
                  <img
                    src={marketplaceItem.image}
                    alt={marketplaceItem.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-1 mt-auto">
                  <div className="text-[10px] font-bold uppercase text-[#38302F]/50">
                    {marketplaceItem.brand} • {marketplaceItem.category}
                  </div>
                  <h4 className="font-bold text-sm text-[#542747] leading-snug">{marketplaceItem.title}</h4>
                  <div className="flex justify-between text-xs text-[#38302F]/70 pt-1">
                    <span>
                      Size {marketplaceItem.size} • {marketplaceItem.condition}
                    </span>
                    <span className="font-bold text-[#542747]">Est. ৳{marketplaceItem.estimatedValueBDT}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Quick Visual Thumbnail Picker for Marketplace Products */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#E9C7B7] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-[#542747] tracking-wider">
                  Quick Compare — All Marketplace Garments ({marketplaceCatalog.length})
                </span>
                <span className="text-[10px] text-[#38302F]/60">Click any garment to compare live</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {marketplaceCatalog.map((item) => {
                  const isSelected = marketplaceItem.id === item.id;
                  const scoreWithCloset = calculateCompatibilityScore(selectedClosetItem, item).total;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTargetItem(item.id)}
                      className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        isSelected
                          ? 'border-2 border-[#542747] bg-[#FFF5EB] shadow-xs'
                          : 'border-[#E9C7B7] bg-white hover:bg-[#FFF5EB]/60'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E9C7B7]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-[#542747] truncate">{item.title}</div>
                        <div className="text-[9px] text-[#38302F]/60">
                          {item.size} • ৳{item.estimatedValueBDT}
                        </div>
                        <div className="text-[9px] font-extrabold text-[#A94F2C]">
                          {item.id === selectedClosetItem.id ? 'Same item' : `${scoreWithCloset}% match`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. 4-Factor Breakdown Chips with Explanations */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-3 rounded-2xl border border-[#E9C7B7] text-xs">
              <div className="p-2.5 rounded-xl bg-[#FFF5EB] border border-[#E9C7B7]/50">
                <div className="text-[10px] font-bold text-[#38302F]/60 uppercase">Category Match</div>
                <div className="text-sm font-extrabold text-[#542747]">{comp.cat} / 25 pts</div>
                <div className="text-[10px] text-[#38302F]/60 mt-0.5">{comp.categoryNote}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFF5EB] border border-[#E9C7B7]/50">
                <div className="text-[10px] font-bold text-[#38302F]/60 uppercase">Size Parity</div>
                <div className="text-sm font-extrabold text-[#542747]">{comp.sz} / 25 pts</div>
                <div className="text-[10px] text-[#38302F]/60 mt-0.5">{comp.sizeNote}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFF5EB] border border-[#E9C7B7]/50">
                <div className="text-[10px] font-bold text-[#38302F]/60 uppercase">Valuation Delta</div>
                <div className="text-sm font-extrabold text-[#542747]">
                  {comp.val} / 25 pts (৳{comp.delta})
                </div>
                <div className="text-[10px] text-[#38302F]/60 mt-0.5">{comp.valueNote}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFF5EB] border border-[#E9C7B7]/50">
                <div className="text-[10px] font-bold text-[#38302F]/60 uppercase">Condition Alignment</div>
                <div className="text-sm font-extrabold text-[#542747]">{comp.cond} / 25 pts</div>
                <div className="text-[10px] text-[#38302F]/60 mt-0.5">{comp.conditionNote}</div>
              </div>
            </div>

            {/* 4. AI Rationale & Negotiation Pitch Box */}
            <div className="bg-white p-5 rounded-2xl border-2 border-[#542747]/20 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#A94F2C]" />
                  <span className="text-sm font-bold text-[#542747]">AI Fashion Match & Negotiation Engine</span>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAiInsight}
                  disabled={isAiGenerating || isSameItem}
                  className="px-3.5 py-1.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 disabled:opacity-50 disabled:cursor-not-allowed border border-[#E9C7B7] rounded-xl text-xs font-bold text-[#542747] flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E58B51]" />
                  <span>{isAiGenerating ? 'Consulting AI...' : 'Generate AI Trade Analysis'}</span>
                </button>
              </div>

              {aiRationale ? (
                <div className="bg-[#FFF5EB] p-3.5 rounded-xl border border-[#E9C7B7] text-xs space-y-2 text-[#38302F]">
                  <p className="leading-relaxed font-medium">{aiRationale}</p>
                </div>
              ) : (
                <div className="bg-[#FFF5EB] p-3 rounded-xl border border-dashed border-[#E9C7B7] text-xs text-[#38302F]/60 text-center">
                  Click "Generate AI Trade Analysis" to analyze <strong>{selectedClosetItem.title}</strong> ↔{' '}
                  <strong>{marketplaceItem.title}</strong>.
                </div>
              )}

              {/* Negotiation Message Editor */}
              <div>
                <label className="block text-xs font-semibold text-[#542747] mb-1">
                  Negotiation Message (Sent with Swap Offer)
                </label>
                <textarea
                  rows="3"
                  value={negotiationMessage}
                  onChange={(e) => setNegotiationMessage(e.target.value)}
                  placeholder={`e.g. Hi! Would you like to swap your ${marketplaceItem.title} for my ${selectedClosetItem.title}?`}
                  className="w-full p-3 text-xs sm:text-sm rounded-xl border border-[#E9C7B7] focus:ring-2 focus:ring-[#A94F2C] focus:outline-none"
                ></textarea>
              </div>

              {/* Economic Adjustment (Cash / Credits) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-[#38302F] mb-1">
                    Cash Adjustment (Optional): +৳{cashAdjustment}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="500"
                    step="50"
                    value={cashAdjustment}
                    onChange={(e) => setCashAdjustment(parseInt(e.target.value, 10))}
                    className="w-full accent-[#A94F2C] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#38302F]/60">
                    <span>Direct 1:1 (৳0)</span>
                    <span>৳250</span>
                    <span>৳500</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#38302F]">
                      Swap Credits: +{creditAdjustment} Credits
                    </label>
                    <button
                      type="button"
                      onClick={() => setCreditAdjustment(suggestedCredits)}
                      className="text-[10px] font-bold text-[#A94F2C] hover:underline"
                    >
                      Auto-balance ({suggestedCredits})
                    </button>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    step="5"
                    value={creditAdjustment}
                    onChange={(e) => setCreditAdjustment(parseInt(e.target.value, 10))}
                    className="w-full accent-[#542747] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#38302F]/60">
                    <span>0 Credits</span>
                    <span>20 Credits</span>
                    <span>40 Credits</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
              <div className="flex items-center gap-1.5 text-xs text-[#542747] font-semibold">
                <Lock className="w-4 h-4 text-[#A94F2C]" />
                <span>Accepted offers automatically trigger Escrow Item Lock</span>
              </div>

              <button
                type="button"
                onClick={handleSendOffer}
                disabled={cannotPropose}
                className="px-6 py-3 rounded-xl bg-[#542747] hover:bg-[#A94F2C] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-md flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Propose Swap Offer</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: ACTIVE OFFERS & ESCROW MANAGER */}
        {activeTab === 'offers' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-[#542747] text-white p-4 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#E58B51]" />
                <div>
                  <div className="text-xs font-bold">ReWear Circular Escrow Protection Active</div>
                  <div className="text-[11px] text-[#E9C7B7]">
                    Items with active swaps are locked in escrow to prevent double-swaps or conflicting purchases.
                  </div>
                </div>
              </div>
              <span className="text-xs bg-[#A94F2C] px-2.5 py-1 rounded-full font-bold shrink-0">
                {offersList.filter((o) => o.status === 'ESCROW_LOCKED').length} Locked in Escrow
              </span>
            </div>

            {/* Offers List */}
            <div className="space-y-3">
              {offersList.map((offer) => (
                <div
                  key={offer.id}
                  className={`bg-white p-4 rounded-2xl border transition-all ${
                    offer.status === 'ESCROW_LOCKED'
                      ? 'border-2 border-emerald-500 shadow-sm'
                      : 'border-[#E9C7B7]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E9C7B7]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#542747]">{offer.offerNumber}</span>
                        <span className="text-[10px] text-[#38302F]/50">• {offer.createdAt}</span>
                      </div>
                      <div className="text-xs font-semibold text-[#38302F] mt-0.5">
                        Initiator: <strong>{offer.initiatorName}</strong> ↔ Receiver:{' '}
                        <strong>{offer.receiverName}</strong>
                      </div>
                    </div>

                    <div>
                      {offer.status === 'ESCROW_LOCKED' && (
                        <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1">
                          <Lock className="w-3 h-3" /> ESCROW LOCKED (Safe Trade)
                        </span>
                      )}
                      {offer.status === 'PROPOSED' && (
                        <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-3 py-1 rounded-full">
                          Pending Review
                        </span>
                      )}
                      {offer.status === 'COUNTERED' && (
                        <span className="bg-blue-100 text-blue-800 text-[11px] font-bold px-3 py-1 rounded-full">
                          Counter-Offered
                        </span>
                      )}
                      {offer.status === 'COMPLETED' && (
                        <span className="bg-[#E9C7B7]/60 text-[#542747] text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Swap Completed
                        </span>
                      )}
                      {offer.status === 'REJECTED' && (
                        <span className="bg-red-100 text-red-800 text-[11px] font-bold px-3 py-1 rounded-full">
                          Offer Rejected
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Trade Exchange Items */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 text-xs">
                    <div>
                      <div className="text-[10px] font-bold text-[#A94F2C] uppercase">Offered Garment:</div>
                      <div className="font-bold text-[#542747] text-sm mt-0.5">{offer.initiatorItemTitle}</div>
                      {(offer.cashAdjustment > 0 || offer.creditAdjustment > 0) && (
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          Adjustment: {offer.cashAdjustment > 0 ? `+৳${offer.cashAdjustment} cash ` : ''}
                          {offer.creditAdjustment > 0 ? `+${offer.creditAdjustment} Swap Credits` : ''}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-[#542747] uppercase">Requested Garment:</div>
                      <div className="font-bold text-[#542747] text-sm mt-0.5">{offer.receiverItemTitle}</div>
                      <div className="text-[11px] text-[#38302F]/60 mt-0.5">
                        Compatibility: <strong>{offer.compatibilityScore}%</strong>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#FFF5EB] p-2.5 rounded-xl border border-[#E9C7B7] text-[11px] text-[#38302F]/80">
                    <span className="font-bold text-[#542747]">AI Insight: </span>
                    {offer.aiNote}
                  </div>

                  {(offer.status === 'PROPOSED' || offer.status === 'COUNTERED') && (
                    <div className="pt-3 border-t border-[#E9C7B7] mt-3 space-y-2">
                      {counteringId === offer.id ? (
                        <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7] space-y-2 text-xs">
                          <div className="font-bold text-[#542747]">Propose Counter-Offer</div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-[#542747] mb-0.5">
                                Cash Adjust (৳)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={counterCash}
                                onChange={(e) => setCounterCash(e.target.value)}
                                className="w-full px-2 py-1 rounded-lg border border-[#E9C7B7] bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-[#542747] mb-0.5">
                                Swap Credits
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={counterCredits}
                                onChange={(e) => setCounterCredits(e.target.value)}
                                className="w-full px-2 py-1 rounded-lg border border-[#E9C7B7] bg-white"
                              />
                            </div>
                          </div>
                          <input
                            type="text"
                            placeholder="Add a polite note..."
                            value={counterMsg}
                            onChange={(e) => setCounterMsg(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setCounteringId(null)}
                              className="px-3 py-1 rounded-lg border border-[#E9C7B7] bg-white text-[#542747] font-bold"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitCounter(offer.id)}
                              className="px-3 py-1 rounded-lg bg-[#A94F2C] text-white font-bold"
                            >
                              Send Counter
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleRejectOffer(offer.id)}
                            className="px-3.5 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold transition-colors"
                          >
                            Reject
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCounteringId(offer.id);
                              setCounterCash(offer.cashAdjustment || 0);
                              setCounterCredits(offer.creditAdjustment || 10);
                              setCounterMsg('');
                            }}
                            className="px-3.5 py-1.5 rounded-lg border border-[#E9C7B7] bg-white text-[#542747] hover:bg-[#FFF5EB] text-xs font-bold transition-colors"
                          >
                            Counter-Offer
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAcceptOffer(offer.id)}
                            className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 transition-colors shadow-xs"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Accept & Lock in Escrow</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {offer.status === 'ESCROW_LOCKED' && (
                    <div className="pt-3 mt-2 border-t border-[#E9C7B7]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-700 font-semibold">
                      <span>Both items reserved from public sale/swap during exchange.</span>
                      <div className="flex items-center gap-2">
                        {onArrangeDelivery && (
                          <button
                            type="button"
                            onClick={() =>
                              onArrangeDelivery({
                                referenceType: 'SWAP',
                                referenceId: offer.offerNumber,
                                itemTitle: `${offer.initiatorItemTitle} ↔ ${offer.receiverItemTitle}`,
                                recipientName: offer.receiverName,
                              })
                            }
                            className="px-3 py-1 rounded-lg bg-white border border-[#E9C7B7] text-[#542747] hover:bg-[#FFF5EB] font-bold flex items-center gap-1"
                          >
                            <Truck className="w-3 h-3 text-[#A94F2C]" />
                            <span>Track / Dispatch</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCompleteOffer(offer.id)}
                          className="px-3 py-1 rounded-lg bg-[#542747] text-white hover:bg-[#A94F2C] font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3 text-[#E58B51]" />
                          <span>Confirm Handover</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
