import React, { useEffect, useState, useCallback } from 'react';
import {
  Sparkles,
  Camera,
  X,
  CheckCircle2,
  Tag,
  ShoppingBag,
  RefreshCw,
  Calendar,
  Layers,
  ShieldAlert,
  Check,
  Lock,
  PauseCircle,
  PlayCircle,
  Trash2,
  AlertTriangle,
  Plus,
  TrendingUp,
  BarChart3,
  Eye,
  Heart,
  MessageSquare,
  Droplets,
  Wind,
  Calculator,
  Info,
  Lightbulb,
  Upload,
} from 'lucide-react';
import InventoryPriceEditor from './InventoryPriceEditor';
import {
  requestAiCopilotDraft,
  requestPriceAdvice,
  fetchSellerAnalytics,
  createBackendListing,
  updateBackendListingStatus,
} from '../services/listingService';

const SAMPLE_GARMENTS = [
  {
    id: 'sample_1',
    label: 'Corduroy Jacket',
    categoryHint: 'vintage corduroy jacket outerwear',
    brand: 'Zara Eco-Line',
    image: 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=600',
  },
  {
    id: 'sample_2',
    label: 'Jamdani Vest',
    categoryHint: 'handloom jamdani fusion vest ethnic',
    brand: 'Aarong Heritage',
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=600',
  },
  {
    id: 'sample_3',
    label: 'Raw Denim Jeans',
    categoryHint: 'relaxed raw denim cargo pants',
    brand: "Levi's Circular",
    image: 'https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=600',
  },
  {
    id: 'sample_4',
    label: 'Winter Knitwear',
    categoryHint: 'chunky oversized turtleneck knit sweater',
    brand: 'H&M Conscious',
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=600',
  },
];

const CONDITION_OPTIONS = [
  {
    value: 'Brand New w/ Tags',
    label: 'Brand New w/ Tags',
    hint: 'Unused, original tags attached',
  },
  {
    value: 'Like New',
    label: 'Like New',
    hint: 'Worn 1–2 times, no visible flaws',
  },
  {
    value: 'Good',
    label: 'Good',
    hint: 'Gentle wear; disclose minor flaws',
  },
  {
    value: 'Fair',
    label: 'Fair',
    hint: 'Visible wear; disclosure required',
  },
];

const DEFECT_TYPES = [
  'Stain',
  'Hole',
  'Missing Button',
  'Seam Tear',
  'Fading',
  'Pilling',
  'Zipper Issue',
  'Alteration',
  'Other',
];

const BRAND_TIERS = [
  'Fast Fashion',
  'Premium High-Street',
  'Heritage',
  'Designer',
  'Unbranded',
];

const SEVERITY_RANK = { Minor: 1, Noticeable: 2, Moderate: 3 };

function getWorstSeverity(defectList) {
  if (!defectList || defectList.length === 0) return 'Minor';
  return defectList.reduce(
    (worst, d) => ((SEVERITY_RANK[d.severity] || 0) > (SEVERITY_RANK[worst] || 0) ? d.severity : worst),
    'Minor'
  );
}

const PRIORITY_STYLES = {
  high: 'bg-red-50 border-red-200 text-red-900',
  medium: 'bg-amber-50 border-amber-200 text-amber-900',
  low: 'bg-emerald-50 border-emerald-200 text-emerald-900',
};

export default function SellerStudioModal({
  isOpen,
  onClose,
  currentUser,
  listings,
  onListingCreated,
  onListingUpdated,
  onListingDeleted,
  onListingPriceChange,
  backendIdFor,
  initialTab = 'create',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [notice, setNotice] = useState(null); // { type: 'success' | 'error' | 'info', text }

  // Tab 1: Listing Copilot State
  const [selectedPhoto, setSelectedPhoto] = useState(SAMPLE_GARMENTS[0].image);
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [copilotGenerated, setCopilotGenerated] = useState(false);

  const [title, setTitle] = useState('Vintage Corduroy Oversized Utility Jacket');
  const [category, setCategory] = useState('Outerwear');
  const [brand, setBrand] = useState('Zara Eco-Line');
  const [brandTier, setBrandTier] = useState('Premium High-Street');
  const [originalPrice, setOriginalPrice] = useState(4200);
  const [size, setSize] = useState('M');
  const [description, setDescription] = useState(
    'Elevated 90s vintage silhouette with structured dropped shoulders and deep utility cargo pockets. Crafted from durable textured corduroy. Ideal for university campus layering.'
  );
  const [colors, setColors] = useState(['Deep Plum', 'Burnt Orange']);
  const [tags, setTags] = useState(['Vintage', 'Corduroy', 'Outerwear', 'CampusThrift']);
  const [hasAuthenticityProof, setHasAuthenticityProof] = useState(true);

  // Condition & Defect Transparency State (Feature 3)
  const [condition, setCondition] = useState('Like New');
  const [defectDisclosure, setDefectDisclosure] = useState(
    'No stains or tears; minor softening along inner sleeve cuff.'
  );
  const [defects, setDefects] = useState([
    {
      id: 'init_def_1',
      type: 'Fading',
      severity: 'Minor',
      description: 'Light natural softening inside lower cuff (not visible when worn).',
      photoUrl: '',
    },
  ]);
  const [newDefectType, setNewDefectType] = useState('Stain');
  const [newDefectSeverity, setNewDefectSeverity] = useState('Minor');
  const [newDefectDesc, setNewDefectDesc] = useState('');
  const [newDefectPhotoUrl, setNewDefectPhotoUrl] = useState('');

  // Multi-Mode Configuration State (Feature 2)
  const [enableBuy, setEnableBuy] = useState(true);
  const [salePrice, setSalePrice] = useState(1850);
  const [enableSwap, setEnableSwap] = useState(true);
  const [swapCredits, setSwapCredits] = useState(45);
  const [enableRent, setEnableRent] = useState(true);
  const [rentPricePerDay, setRentPricePerDay] = useState(250);
  const [rentalDeposit, setRentalDeposit] = useState(600);
  const [isSaving, setIsSaving] = useState(false);

  // Tab 2: Inventory Filter State
  const [inventoryStatusFilter, setInventoryStatusFilter] = useState('ALL');

  // Tab 3: Smart Resale Price Advisor State (Feature 4)
  const [advisorOriginalPrice, setAdvisorOriginalPrice] = useState(4200);
  const [advisorCategory, setAdvisorCategory] = useState('Outerwear');
  const [advisorBrand, setAdvisorBrand] = useState('Zara Eco-Line');
  const [advisorBrandTier, setAdvisorBrandTier] = useState('Premium High-Street');
  const [advisorCondition, setAdvisorCondition] = useState('Like New');
  const [advisorDefectsCount, setAdvisorDefectsCount] = useState(1);
  const [advisorDefectSeverity, setAdvisorDefectSeverity] = useState('Minor');
  const [advisorResult, setAdvisorResult] = useState(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);

  // Tab 4: Seller Performance Analytics State (Feature 5)
  const [analyticsSellerId, setAnalyticsSellerId] = useState('usr_02');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const showNotice = (type, text) => {
    setNotice({ type, text });
  };

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Keep analytics fresh when switching to the Analytics tab or changing seller
  const loadAnalytics = useCallback(
    async (targetSellerId) => {
      setAnalyticsLoading(true);
      try {
        const data = await fetchSellerAnalytics(targetSellerId, listings);
        setAnalyticsData(data);
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [listings]
  );

  useEffect(() => {
    if (!isOpen || activeTab !== 'advisor' || advisorResult) return undefined;
    let cancelled = false;
    const payload = {
      originalPrice: Number(advisorOriginalPrice) || 4200,
      category: advisorCategory,
      brand: advisorBrand,
      brandTier: advisorBrandTier,
      condition: advisorCondition,
      defectsCount: Math.max(0, Number(advisorDefectsCount) || 0),
      defectSeverity: advisorDefectSeverity,
    };
    requestPriceAdvice(payload, listings)
      .then((res) => {
        if (!cancelled) setAdvisorResult(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    activeTab,
    advisorResult,
    advisorOriginalPrice,
    advisorCategory,
    advisorBrand,
    advisorBrandTier,
    advisorCondition,
    advisorDefectsCount,
    advisorDefectSeverity,
    listings,
  ]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'analytics') return undefined;
    let cancelled = false;
    fetchSellerAnalytics(analyticsSellerId, listings)
      .then((data) => {
        if (!cancelled) setAnalyticsData(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, analyticsSellerId, listings]);

  // Sync draft form values into Price Advisor when requested
  const syncDraftToAdvisor = () => {
    setAdvisorOriginalPrice(Number(originalPrice) || 3500);
    setAdvisorCategory(category);
    setAdvisorBrand(brand);
    setAdvisorBrandTier(brandTier);
    setAdvisorCondition(condition);
    setAdvisorDefectsCount(defects.length);
    setAdvisorDefectSeverity(getWorstSeverity(defects));
  };

  const handleRunPriceAdvisor = async (overrides) => {
    setAdvisorLoading(true);
    setNotice(null);
    const payload = overrides || {
      originalPrice: Number(advisorOriginalPrice) || 0,
      category: advisorCategory,
      brand: advisorBrand,
      brandTier: advisorBrandTier,
      condition: advisorCondition,
      defectsCount: Math.max(0, Number(advisorDefectsCount) || 0),
      defectSeverity: advisorDefectSeverity,
    };
    try {
      const result = await requestPriceAdvice(payload, listings);
      setAdvisorResult(result);
    } catch (err) {
      showNotice('error', err.message || 'Could not calculate price estimate.');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleOpenAdvisorFromDraft = () => {
    const payload = {
      originalPrice: Number(originalPrice) || 3500,
      category,
      brand,
      brandTier,
      condition,
      defectsCount: defects.length,
      defectSeverity: getWorstSeverity(defects),
    };
    syncDraftToAdvisor();
    setActiveTab('advisor');
    handleRunPriceAdvisor(payload);
  };

  const handleApplyAdvisorPrice = () => {
    if (!advisorResult?.estimatedResaleRange) return;
    setSalePrice(advisorResult.estimatedResaleRange.recommended);
    setSwapCredits(advisorResult.recommendedSwapCredits);
    setRentPricePerDay(advisorResult.recommendedDailyRentalFee);
    setRentalDeposit(advisorResult.recommendedSecurityDeposit);
    setOriginalPrice(advisorResult.originalPrice);
    setCategory(advisorCategory);
    setBrand(advisorBrand);
    setBrandTier(advisorBrandTier);
    setCondition(advisorCondition);
    setEnableBuy(true);
    showNotice(
      'success',
      `Applied estimated price ৳${advisorResult.estimatedResaleRange.recommended.toLocaleString()} (${advisorResult.recommendedSwapCredits} swap credits, ৳${advisorResult.recommendedDailyRentalFee}/day rent) to your listing draft.`
    );
    setActiveTab('create');
  };

  if (!isOpen) return null;

  // Run AI Copilot scanning simulation
  const handleRunCopilotScan = async () => {
    setIsScanning(true);
    setScanStep(1);
    setNotice(null);

    setTimeout(() => setScanStep(2), 500);
    setTimeout(() => setScanStep(3), 1000);

    const activePhoto = customPhotoUrl.trim() || selectedPhoto;
    const result = await requestAiCopilotDraft(activePhoto, brand, description);

    setTimeout(() => {
      setTitle(result.suggestedTitle);
      setCategory(result.suggestedCategory);
      setDescription(result.suggestedDescription);
      setColors(result.suggestedColors || ['Deep Plum', 'Burnt Orange']);
      setTags(result.suggestedTags || ['Sustainable', 'CampusThrift']);
      setSalePrice(result.estimatedResaleRange?.recommended || 1850);
      setSwapCredits(result.recommendedSwapCredits || 45);
      setRentPricePerDay(result.recommendedDailyRentalFee || 250);
      setIsScanning(false);
      setCopilotGenerated(true);
      showNotice('success', 'AI Listing Copilot drafted title, category, description, and tags. Review before publishing.');
    }, 1500);
  };

  // Feature 3: Defect photo file upload -> base64 data URL preview
  const handleDefectPhotoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showNotice('error', 'Defect photo must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewDefectPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddDefect = () => {
    if (!newDefectDesc.trim()) {
      showNotice('error', 'Please enter a short description of the defect before adding.');
      return;
    }
    const created = {
      id: `def_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: newDefectType,
      severity: newDefectSeverity,
      description: newDefectDesc.trim(),
      photoUrl: newDefectPhotoUrl.trim(),
    };
    setDefects((prev) => [...prev, created]);
    setNewDefectDesc('');
    setNewDefectPhotoUrl('');
    showNotice('info', `Added "${created.type}" (${created.severity}) to condition disclosure.`);
  };

  const handleRemoveDefect = (id) => {
    setDefects((prev) => prev.filter((d) => d.id !== id));
  };

  // Submit Listing as DRAFT or ACTIVE
  const handleSaveListing = async (targetStatus) => {
    setNotice(null);
    const modes = [];
    if (enableBuy) modes.push('buy');
    if (enableSwap) modes.push('swap');
    if (enableRent) modes.push('rent');

    if (!title.trim()) {
      showNotice('error', 'Listing title is required.');
      return;
    }
    if (modes.length === 0) {
      showNotice('error', 'Enable at least one transaction mode: Buy, Swap, or Rent.');
      return;
    }
    if (enableBuy && (!salePrice || Number(salePrice) <= 0)) {
      showNotice('error', 'Enter a valid sale price in BDT.');
      return;
    }
    if (enableRent && (!rentPricePerDay || Number(rentPricePerDay) <= 0)) {
      showNotice('error', 'Enter a valid daily rental rate in BDT.');
      return;
    }
    if (condition === 'Fair' && defects.length === 0 && defectDisclosure.trim().length < 5) {
      showNotice('error', 'Fair condition items require a clear defect disclosure note or at least one itemized defect.');
      return;
    }

    const finalDisclosure =
      defectDisclosure.trim() ||
      (defects.length > 0
        ? defects.map((d) => `${d.type} (${d.severity}): ${d.description}`).join(' | ')
        : condition === 'Brand New w/ Tags'
        ? 'Unused with original tags; no defects reported.'
        : 'Condition inspected by seller; no major defects reported.');

    const newListing = {
      title: title.trim(),
      description: description.trim() || title.trim(),
      brand: brand.trim() || 'Vintage Discovery',
      brandTier,
      category,
      size: size.trim() || 'M',
      color: colors,
      images: [customPhotoUrl.trim() || selectedPhoto],
      condition,
      defectDisclosure: finalDisclosure,
      defects: defects.map(({ type, severity, description: dDesc, photoUrl }) => ({
        type,
        severity,
        description: dDesc,
        ...(photoUrl ? { photoUrl } : {}),
      })),
      hasDefects: defects.length > 0 || condition === 'Good' || condition === 'Fair',
      modes,
      originalPrice: Number(originalPrice) > 0 ? Number(originalPrice) : undefined,
      salePrice: enableBuy ? Number(salePrice) : undefined,
      swapCredits: enableSwap ? Number(swapCredits) : undefined,
      rentalPricePerDay: enableRent ? Number(rentPricePerDay) : undefined,
      rentalDeposit: enableRent ? Number(rentalDeposit) : undefined,
      status: targetStatus,
      sellerId: currentUser?.email || 'usr_02',
      sellerName: currentUser?.name || 'Zerin Tasnim (Seller)',
      sellerUniversity: 'Dhaka University',
      isVerifiedSeller: true,
      waterSavingsLiters: category === 'Denim' ? 3100 : category === 'Outerwear' ? 2800 : 2200,
      co2AvoidedKg: category === 'Denim' ? 4.1 : category === 'Outerwear' ? 3.4 : 2.5,
    };

    setIsSaving(true);
    try {
      const saved = await createBackendListing(newListing);
      onListingCreated(saved);
      showNotice(
        'success',
        targetStatus === 'DRAFT'
          ? 'Saved as DRAFT in your inventory (hidden from public buyers until published).'
          : 'Published to ReWear Marketplace as ACTIVE!'
      );
      setActiveTab('inventory');
    } catch (err) {
      showNotice('error', err.message || 'Could not save listing.');
    } finally {
      setIsSaving(false);
    }
  };

  // Status transitions — fixed callback object shape matching App.jsx!
  const handleStatusChange = async (itemId, nextStatus, label) => {
    // Demo cards have their own IDs (1-4), so look up the ID the server uses.
    const backendId = backendIdFor(listings.find((l) => l.id === itemId)) ?? itemId;
    await updateBackendListingStatus(backendId, nextStatus, label);
    onListingUpdated({ id: itemId, status: nextStatus });
    showNotice('success', `Listing status updated to ${nextStatus}.`);
  };

  // App.jsx removes it on the server (using the server's ID) and reports any failure.
  const handleDelete = async (itemId) => {
    await onListingDeleted(itemId);
    showNotice('info', 'Listing removed from your inventory.');
  };

  // Inventory list visible to the seller
  const sellerListings = listings.filter(
    (item) =>
      !currentUser ||
      item.seller === currentUser.name ||
      item.sellerId === currentUser.email ||
      item.sellerId === 'usr_02'
  );

  const filteredInventory = sellerListings.filter((item) => {
    if (inventoryStatusFilter === 'ALL') return true;
    return (item.status || 'ACTIVE').toUpperCase() === inventoryStatusFilter;
  });

  // Visual bar positioning for Price Advisor
  const rangeBarPct = (() => {
    if (!advisorResult?.estimatedResaleRange || !advisorResult.originalPrice) {
      return { minPct: 30, recPct: 45, maxPct: 60 };
    }
    const maxScale = Math.max(advisorResult.originalPrice, advisorResult.estimatedResaleRange.max);
    const toPct = (v) => Math.max(4, Math.min(96, Math.round((v / maxScale) * 100)));
    return {
      minPct: toPct(advisorResult.estimatedResaleRange.min),
      recPct: toPct(advisorResult.estimatedResaleRange.recommended),
      maxPct: toPct(advisorResult.estimatedResaleRange.max),
    };
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-[#FFF5EB] w-full max-w-5xl max-h-[92vh] rounded-3xl shadow-2xl border-2 border-[#E9C7B7] flex flex-col overflow-hidden">
        {/* MODAL HEADER */}
        <div className="px-6 py-4 bg-[#542747] text-white flex items-center justify-between border-b border-[#E9C7B7]/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#A94F2C] flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5 text-[#FFF5EB]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-[#FFF5EB]">
                  Seller Studio
                </h2>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#E58B51] text-white">
                  AI & Analytics
                </span>
              </div>
              <p className="text-xs text-[#E9C7B7]/80">
                Listing Copilot • Multi-Mode Inventory • Condition Disclosure • Price Advisor • Analytics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-[#FFF5EB] transition-colors"
            aria-label="Close Seller Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SUB-NAVIGATION TABS */}
        <div className="flex overflow-x-auto border-b border-[#E9C7B7] bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`py-3 px-3 sm:px-4 whitespace-nowrap font-bold text-xs flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'create'
                ? 'border-[#A94F2C] text-[#A94F2C]'
                : 'border-transparent text-[#38302F]/60 hover:text-[#542747]'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>1. Listing Copilot</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`py-3 px-3 sm:px-4 whitespace-nowrap font-bold text-xs flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'inventory'
                ? 'border-[#A94F2C] text-[#A94F2C]'
                : 'border-transparent text-[#38302F]/60 hover:text-[#542747]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>2. Inventory</span>
            <span className="bg-[#E9C7B7] text-[#542747] text-[10px] font-extrabold px-1.5 rounded-full">
              {sellerListings.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              syncDraftToAdvisor();
              setActiveTab('advisor');
              if (!advisorResult) {
                handleRunPriceAdvisor({
                  originalPrice: Number(originalPrice) || 4200,
                  category,
                  brand,
                  brandTier,
                  condition,
                  defectsCount: defects.length,
                  defectSeverity: getWorstSeverity(defects),
                });
              }
            }}
            className={`py-3 px-3 sm:px-4 whitespace-nowrap font-bold text-xs flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'advisor'
                ? 'border-[#A94F2C] text-[#A94F2C]'
                : 'border-transparent text-[#38302F]/60 hover:text-[#542747]'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>3. Price Advisor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`py-3 px-3 sm:px-4 whitespace-nowrap font-bold text-xs flex items-center gap-1.5 border-b-2 transition-all ${
              activeTab === 'analytics'
                ? 'border-[#A94F2C] text-[#A94F2C]'
                : 'border-transparent text-[#38302F]/60 hover:text-[#542747]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>4. Analytics</span>
          </button>
        </div>

        {/* Inline Notification Banner */}
        {notice && (
          <div
            className={`mx-6 mt-4 px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-[#E9C7B7] text-[#542747]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* ============================================================ */}
          {/* TAB 1: AI LISTING COPILOT + DEFECT DISCLOSURE + MULTI-MODE   */}
          {/* ============================================================ */}
          {activeTab === 'create' && (
            <div className="space-y-6">
              {/* Step 1: Photo Upload / Selection */}
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#542747] uppercase tracking-wider">
                    <Camera className="w-4 h-4 text-[#A94F2C]" />
                    <span>Step 1: Upload or Choose Garment Photo</span>
                  </div>
                  <span className="text-[11px] text-[#A94F2C] font-semibold">
                    Computer Vision Input
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {SAMPLE_GARMENTS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setSelectedPhoto(g.image);
                        setCustomPhotoUrl('');
                        setCopilotGenerated(false);
                      }}
                      className={`relative rounded-xl overflow-hidden border-2 text-left transition-all ${
                        selectedPhoto === g.image && !customPhotoUrl
                          ? 'border-[#A94F2C] ring-2 ring-[#A94F2C]/30 shadow-md'
                          : 'border-[#E9C7B7] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={g.image} alt={g.label} className="w-full h-24 object-cover" />
                      <div className="p-2 bg-[#FFF5EB] text-[11px] font-bold text-[#542747] truncate">
                        {g.label}
                      </div>
                      {selectedPhoto === g.image && !customPhotoUrl && (
                        <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#A94F2C] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <input
                    type="url"
                    placeholder="Or paste an image URL here..."
                    value={customPhotoUrl}
                    onChange={(e) => {
                      setCustomPhotoUrl(e.target.value);
                      setCopilotGenerated(false);
                    }}
                    className="flex-1 px-3.5 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                  />
                  <button
                    type="button"
                    onClick={handleRunCopilotScan}
                    disabled={isScanning}
                    className="px-5 py-2.5 rounded-xl bg-[#542747] hover:bg-[#A94F2C] text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-[#E58B51]" />
                    <span>{isScanning ? 'AI Scanning...' : 'Run AI Listing Copilot'}</span>
                  </button>
                </div>

                {isScanning && (
                  <div className="bg-[#FFF5EB] p-4 rounded-xl border border-[#E9C7B7] space-y-2 animate-pulse">
                    <div className="flex items-center justify-between text-xs font-bold text-[#542747]">
                      <span>AI Model Analyzing Garment Attributes...</span>
                      <span className="text-[#A94F2C]">Step {scanStep} of 3</span>
                    </div>
                    <div className="w-full bg-[#E9C7B7]/50 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-[#A94F2C] h-full transition-all duration-500"
                        style={{ width: `${(scanStep / 3) * 100}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#38302F]/70">
                      {scanStep === 1 && 'Extracting garment silhouette, weave texture, and neckline...'}
                      {scanStep === 2 && 'Mapping category, seasonal demand, and color tones...'}
                      {scanStep === 3 && 'Drafting title, description, and searchable tags...'}
                    </div>
                  </div>
                )}
              </div>

              {/* AI Guardrail Disclaimer */}
              <div className="bg-[#FFF5EB] p-4 rounded-2xl border border-[#E58B51]/60 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#A94F2C] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-[#542747]">
                    Quality & Authenticity Disclosure Policy
                  </div>
                  <p className="text-[#38302F]/80 leading-relaxed text-[11px]">
                    The AI Copilot extracts visible aesthetics, silhouette, and tags from images.{' '}
                    <strong>AI does not assert an exact brand or fabric authenticity</strong> unless
                    the seller supplies verified proof (e.g., brand tag, purchase receipt).
                  </p>
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasAuthenticityProof}
                      onChange={(e) => setHasAuthenticityProof(e.target.checked)}
                      className="accent-[#A94F2C] rounded"
                    />
                    <span className="text-[11px] font-bold text-[#542747]">
                      I confirm the brand tag / authenticity of this garment.
                    </span>
                  </label>
                </div>
              </div>

              {/* Step 2: Review & Edit Draft Attributes */}
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#E9C7B7]/60 pb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#542747] uppercase tracking-wider">
                    <Sparkles className="w-4 h-4 text-[#A94F2C]" />
                    <span>Step 2: Review & Edit AI-Drafted Attributes</span>
                  </div>
                  {copilotGenerated && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> AI Draft Ready
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-[#542747] mb-1">
                      Listing Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs sm:text-sm text-[#38302F] font-semibold focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#542747] mb-1">
                      Category Mapping
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] font-medium focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                    >
                      <option value="Outerwear">Outerwear (Jackets, Coats)</option>
                      <option value="Ethnic & Fusion">Ethnic & Fusion (Vests, Kurtis, Sarees)</option>
                      <option value="Denim">Denim (Jeans, Dungarees)</option>
                      <option value="Knitwear">Knitwear (Sweaters, Cardigans)</option>
                      <option value="Tops & Shirts">Tops & Shirts</option>
                      <option value="Dresses">Dresses & Jumpsuits</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-[#542747] mb-1">Brand</label>
                      <input
                        type="text"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#542747] mb-1">Tier</label>
                      <select
                        value={brandTier}
                        onChange={(e) => setBrandTier(e.target.value)}
                        className="w-full px-2 py-2.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                      >
                        {BRAND_TIERS.map((tier) => (
                          <option key={tier} value={tier}>
                            {tier}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#542747] mb-1">Size</label>
                      <input
                        type="text"
                        value={size}
                        onChange={(e) => setSize(e.target.value)}
                        className="w-full px-3 py-2.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-[#542747] mb-1">
                      Product Description
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                    />
                  </div>

                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="bg-[#E9C7B7]/50 text-[#542747] text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-[#E9C7B7]"
                        >
                          <Tag className="w-3 h-3 text-[#A94F2C]" />#{t}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-bold text-[#542747] whitespace-nowrap">
                        Original Retail (৳):
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={originalPrice}
                        onChange={(e) => setOriginalPrice(e.target.value)}
                        className="w-28 px-2.5 py-1.5 bg-[#FFF5EB] rounded-lg border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Condition & Defect Transparency Disclosure (Feature 3) */}
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9C7B7]/60 pb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#542747] uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4 text-[#A94F2C]" />
                    <span>Step 3: Condition & Defect Transparency</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#A94F2C]">
                    {defects.length} itemized defect{defects.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Standardized Condition Grade Picker */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CONDITION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCondition(opt.value)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        condition === opt.value
                          ? 'border-[#542747] bg-[#542747] text-white shadow-sm'
                          : 'border-[#E9C7B7] bg-[#FFF5EB] text-[#38302F] hover:bg-[#E9C7B7]/40'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 leading-snug ${
                          condition === opt.value ? 'text-[#E9C7B7]' : 'text-[#38302F]/70'
                        }`}
                      >
                        {opt.hint}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Summary Disclosure */}
                <div>
                  <label className="block text-xs font-bold text-[#542747] mb-1">
                    Buyer-Visible Disclosure Summary
                    {condition === 'Fair' && (
                      <span className="text-red-600 ml-1">(required for Fair grade)</span>
                    )}
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Summarize any stains, holes, fading, pilling, missing buttons, or alterations..."
                    value={defectDisclosure}
                    onChange={(e) => setDefectDisclosure(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                  />
                </div>

                {/* Existing Disclosed Defects */}
                {defects.length > 0 && (
                  <div className="space-y-2">
                    {defects.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-3 bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {d.photoUrl ? (
                            <img
                              src={d.photoUrl}
                              alt={`${d.type} evidence`}
                              className="w-11 h-11 rounded-lg object-cover border border-[#E9C7B7] shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-lg bg-white border border-dashed border-[#E9C7B7] flex items-center justify-center text-[#A94F2C]/70 shrink-0">
                              <Camera className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-[#542747]">{d.type}</span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                  d.severity === 'Moderate'
                                    ? 'bg-red-100 text-red-800'
                                    : d.severity === 'Noticeable'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {d.severity}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#38302F]/80 truncate">{d.description}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveDefect(d.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                          aria-label={`Remove ${d.type} defect`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add New Defect Form */}
                <div className="bg-[#FFF5EB]/70 border border-dashed border-[#A94F2C]/40 rounded-xl p-3.5 space-y-2.5">
                  <div className="text-[11px] font-bold text-[#542747]">
                    Add Itemized Defect with Supporting Photo
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={newDefectType}
                      onChange={(e) => setNewDefectType(e.target.value)}
                      className="px-2.5 py-2 bg-white rounded-lg border border-[#E9C7B7] text-xs font-semibold text-[#38302F]"
                    >
                      {DEFECT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newDefectSeverity}
                      onChange={(e) => setNewDefectSeverity(e.target.value)}
                      className="px-2.5 py-2 bg-white rounded-lg border border-[#E9C7B7] text-xs font-semibold text-[#38302F]"
                    >
                      <option value="Minor">Minor</option>
                      <option value="Noticeable">Noticeable</option>
                      <option value="Moderate">Moderate</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Location & detail (e.g. cuff fade)"
                      value={newDefectDesc}
                      onChange={(e) => setNewDefectDesc(e.target.value)}
                      className="px-2.5 py-2 bg-white rounded-lg border border-[#E9C7B7] text-xs text-[#38302F]"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="url"
                      placeholder="Supporting defect photo URL (optional)"
                      value={newDefectPhotoUrl.startsWith('data:') ? '' : newDefectPhotoUrl}
                      onChange={(e) => setNewDefectPhotoUrl(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 bg-white rounded-lg border border-[#E9C7B7] text-xs text-[#38302F]"
                    />
                    <label className="px-3 py-1.5 rounded-lg bg-white border border-[#E9C7B7] text-[#542747] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#E9C7B7]/30">
                      <Upload className="w-3.5 h-3.5 text-[#A94F2C]" />
                      <span>{newDefectPhotoUrl.startsWith('data:') ? 'Photo Attached' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleDefectPhotoFile}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleAddDefect}
                      className="px-4 py-1.5 rounded-lg bg-[#542747] hover:bg-[#A94F2C] text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Defect
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 4: Multi-Mode Pricing & Inventory Settings */}
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9C7B7]/60 pb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#542747] uppercase tracking-wider">
                    <Layers className="w-4 h-4 text-[#A94F2C]" />
                    <span>Step 4: Multi-Mode Pricing (Sell, Swap, Rent)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAdvisorFromDraft}
                    className="px-3 py-1.5 rounded-full bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 text-[#A94F2C] border border-[#E9C7B7] text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Get Smart Price Estimate</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div
                    className={`p-4 rounded-xl border transition-all ${
                      enableBuy
                        ? 'border-[#A94F2C] bg-[#FFF5EB]'
                        : 'border-[#E9C7B7]/60 bg-gray-50 opacity-60'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-[#542747]">
                      <input
                        type="checkbox"
                        checked={enableBuy}
                        onChange={(e) => setEnableBuy(e.target.checked)}
                        className="accent-[#A94F2C] rounded"
                      />
                      <ShoppingBag className="w-4 h-4 text-[#A94F2C]" />
                      <span>Sell Pre-Owned</span>
                    </label>
                    {enableBuy && (
                      <div className="mt-2 space-y-1">
                        <label className="text-[11px] font-semibold text-[#38302F]/70">
                          Sale Price (BDT ৳)
                        </label>
                        <input
                          type="number"
                          value={salePrice}
                          onChange={(e) => setSalePrice(e.target.value)}
                          className="w-full px-3 py-1.5 bg-white rounded-lg border border-[#E9C7B7] text-xs font-black text-[#542747]"
                        />
                      </div>
                    )}
                  </div>

                  <div
                    className={`p-4 rounded-xl border transition-all ${
                      enableSwap
                        ? 'border-[#542747] bg-[#FFF5EB]'
                        : 'border-[#E9C7B7]/60 bg-gray-50 opacity-60'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-[#542747]">
                      <input
                        type="checkbox"
                        checked={enableSwap}
                        onChange={(e) => setEnableSwap(e.target.checked)}
                        className="accent-[#542747] rounded"
                      />
                      <RefreshCw className="w-4 h-4 text-[#E58B51]" />
                      <span>Swap Exchange</span>
                    </label>
                    {enableSwap && (
                      <div className="mt-2 space-y-1">
                        <label className="text-[11px] font-semibold text-[#38302F]/70">
                          Required Swap Credits
                        </label>
                        <input
                          type="number"
                          value={swapCredits}
                          onChange={(e) => setSwapCredits(e.target.value)}
                          className="w-full px-3 py-1.5 bg-white rounded-lg border border-[#E9C7B7] text-xs font-black text-[#A94F2C]"
                        />
                      </div>
                    )}
                  </div>

                  <div
                    className={`p-4 rounded-xl border transition-all ${
                      enableRent
                        ? 'border-[#E58B51] bg-[#FFF5EB]'
                        : 'border-[#E9C7B7]/60 bg-gray-50 opacity-60'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-[#542747]">
                      <input
                        type="checkbox"
                        checked={enableRent}
                        onChange={(e) => setEnableRent(e.target.checked)}
                        className="accent-[#E58B51] rounded"
                      />
                      <Calendar className="w-4 h-4 text-[#E58B51]" />
                      <span>Occasion Rental</span>
                    </label>
                    {enableRent && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-semibold text-[#38302F]/70">
                            Rate / Day (৳)
                          </label>
                          <input
                            type="number"
                            value={rentPricePerDay}
                            onChange={(e) => setRentPricePerDay(e.target.value)}
                            className="w-full px-2.5 py-1 bg-white rounded-lg border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-[#38302F]/70">
                            Deposit (৳)
                          </label>
                          <input
                            type="number"
                            value={rentalDeposit}
                            onChange={(e) => setRentalDeposit(e.target.value)}
                            className="w-full px-2.5 py-1 bg-white rounded-lg border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Save / Publish Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="text-xs text-[#38302F]/70">
                  Save as <strong>Draft</strong> (private) or publish as <strong>Active</strong>.
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveListing('DRAFT')}
                    className="flex-1 sm:flex-initial px-5 py-3 rounded-xl bg-white hover:bg-[#E9C7B7]/40 text-[#542747] border border-[#E9C7B7] font-bold text-xs transition-colors disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveListing('ACTIVE')}
                    className="flex-1 sm:flex-initial px-6 py-3 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSaving ? 'Saving...' : 'Publish to Marketplace'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 2: MULTI-MODE INVENTORY MANAGEMENT                       */}
          {/* ============================================================ */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#542747]">
                      Seller Inventory & Transaction States
                    </h3>
                    <p className="text-xs text-[#38302F]/70">
                      Track <strong>Draft</strong>, <strong>Active</strong>, <strong>Reserved</strong>,{' '}
                      <strong>Sold</strong>, and <strong>Rented</strong> items across all modes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 bg-[#A94F2C] hover:bg-[#8c3e20] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Create New Listing</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E9C7B7]/60">
                  {['ALL', 'ACTIVE', 'DRAFT', 'RESERVED', 'SOLD', 'RENTED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setInventoryStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                        inventoryStatusFilter === st
                          ? 'bg-[#542747] text-white shadow-xs'
                          : 'bg-[#FFF5EB] hover:bg-[#E9C7B7]/40 text-[#38302F]'
                      }`}
                    >
                      {st === 'ALL' ? 'All Items' : st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredInventory.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 text-center border border-[#E9C7B7] space-y-2">
                    <Layers className="w-8 h-8 text-[#A94F2C] mx-auto opacity-60" />
                    <div className="font-bold text-sm text-[#542747]">No items in this filter</div>
                    <p className="text-xs text-[#38302F]/70">
                      Create a listing in the Listing Copilot tab or choose another status filter.
                    </p>
                  </div>
                ) : (
                  filteredInventory.map((item) => {
                    const itemStatus = (item.status || 'ACTIVE').toUpperCase();
                    const isAvailable = itemStatus === 'ACTIVE';
                    const isDraft = itemStatus === 'DRAFT';
                    const isReserved = itemStatus === 'RESERVED';
                    const isSold = itemStatus === 'SOLD' || itemStatus === 'RENTED';
                    const defectCount = Array.isArray(item.defects) ? item.defects.length : 0;

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl p-4 border border-[#E9C7B7] shadow-2xs hover:shadow-md transition-shadow flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <img
                            src={item.image || item.images?.[0]}
                            alt={item.title}
                            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E9C7B7]"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                  isAvailable
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : isDraft
                                    ? 'bg-gray-100 text-gray-700'
                                    : isReserved
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-purple-100 text-purple-900'
                                }`}
                              >
                                {itemStatus}
                              </span>
                              <span className="text-[11px] text-[#38302F]/60">Size {item.size}</span>
                              <span className="text-[10px] font-bold bg-[#FFF5EB] border border-[#E9C7B7] text-[#542747] px-1.5 py-0.5 rounded">
                                {item.condition}
                              </span>
                              {defectCount > 0 && (
                                <span className="text-[10px] font-bold bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 rounded">
                                  {defectCount} defect{defectCount > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>

                            <h4 className="font-bold text-sm text-[#542747] truncate mt-0.5">
                              {item.title}
                            </h4>

                            <div className="flex flex-wrap items-center gap-2 text-xs mt-1 text-[#38302F]/70">
                              <span className="font-bold text-[#A94F2C]">
                                {item.price || `৳${item.salePrice || 1850}`}
                              </span>
                              <span>•</span>
                              <span>{item.swapCredits || 45} Credits</span>
                              {item.rentPrice && <span>• Rent: {item.rentPrice}</span>}
                            </div>
                          </div>
                        </div>

                        {/* Status Guard Indicator */}
                        <div className="text-right sm:text-center px-2">
                          {isReserved && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                              <Lock className="w-3.5 h-3.5 text-amber-700" />
                              <span>Escrow Locked</span>
                            </div>
                          )}
                          {isSold && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-purple-800 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-purple-700" />
                              <span>Transacted</span>
                            </div>
                          )}
                          {isAvailable && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Live in Market</span>
                            </div>
                          )}
                          {isDraft && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-gray-700 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                              <PauseCircle className="w-3.5 h-3.5 text-gray-500" />
                              <span>Unpublished</span>
                            </div>
                          )}
                        </div>

                        {/* Inventory Actions */}
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                          {!isSold && <InventoryPriceEditor item={item} onSave={(prices) => onListingPriceChange(item, prices)} />}
                          {isDraft && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'ACTIVE', 'Published by seller')}
                              className="px-3 py-1.5 bg-[#A94F2C] hover:bg-[#8c3e20] text-white text-xs font-bold rounded-lg flex items-center gap-1"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Publish</span>
                            </button>
                          )}

                          {isAvailable && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(item.id, 'RESERVED', 'Manual escrow lock')}
                                className="px-2.5 py-1.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/40 text-[#542747] border border-[#E9C7B7] text-xs font-bold rounded-lg flex items-center gap-1"
                              >
                                <Lock className="w-3.5 h-3.5 text-amber-700" />
                                <span>Lock Escrow</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(item.id, 'DRAFT', 'Paused by seller')}
                                className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg flex items-center gap-1"
                              >
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>Pause</span>
                              </button>
                            </>
                          )}

                          {isReserved && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, 'ACTIVE', 'Escrow released')}
                              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Release Lock</span>
                            </button>
                          )}

                          {isSold && (
                            <span className="text-[11px] font-bold text-purple-800 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200">
                              Transacted
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            title="Delete / Archive Listing"
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 3: SMART RESALE PRICE ADVISOR + COMPARABLES (FEATURE 4)  */}
          {/* ============================================================ */}
          {activeTab === 'advisor' && (
            <div className="space-y-5">
              {/* Estimate Banner */}
              <div className="bg-[#FFF5EB] p-4 rounded-2xl border border-[#E58B51]/60 flex items-start gap-3">
                <Info className="w-5 h-5 text-[#A94F2C] shrink-0 mt-0.5" />
                <div className="text-xs text-[#38302F]/85 leading-relaxed">
                  <div className="font-bold text-[#542747]">Smart Resale Price Advisor (Estimate Only)</div>
                  <p className="text-[11px] mt-0.5">
                    Calculates a suggested resale price range using original retail price, category,
                    brand tier, standardized condition, disclosed defects, and comparable ReWear
                    listings/historical sales. Final pricing is always set by the seller.
                  </p>
                </div>
              </div>

              {/* Input Form */}
              <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-[#542747] flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#A94F2C]" />
                    <span>Garment Valuation Inputs</span>
                  </h3>
                  <button
                    type="button"
                    onClick={syncDraftToAdvisor}
                    className="text-[11px] font-bold text-[#A94F2C] hover:underline"
                  >
                    Sync from Listing Draft
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#542747] mb-1">
                      Original Retail Price (BDT ৳)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={advisorOriginalPrice}
                      onChange={(e) => setAdvisorOriginalPrice(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#542747] mb-1">
                      Category
                    </label>
                    <select
                      value={advisorCategory}
                      onChange={(e) => setAdvisorCategory(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]"
                    >
                      <option value="Outerwear">Outerwear</option>
                      <option value="Ethnic & Fusion">Ethnic & Fusion</option>
                      <option value="Denim">Denim</option>
                      <option value="Knitwear">Knitwear</option>
                      <option value="Tops & Shirts">Tops & Shirts</option>
                      <option value="Dresses">Dresses</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#542747] mb-1">
                      Condition Grade
                    </label>
                    <select
                      value={advisorCondition}
                      onChange={(e) => setAdvisorCondition(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]"
                    >
                      {CONDITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#542747] mb-1">
                      Brand (matches comparables)
                    </label>
                    <input
                      type="text"
                      value={advisorBrand}
                      onChange={(e) => setAdvisorBrand(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#542747] mb-1">
                      Brand Tier
                    </label>
                    <select
                      value={advisorBrandTier}
                      onChange={(e) => setAdvisorBrandTier(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]"
                    >
                      {BRAND_TIERS.map((tier) => (
                        <option key={tier} value={tier}>
                          {tier}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-[#542747] mb-1">
                        Defects
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={advisorDefectsCount}
                        onChange={(e) => setAdvisorDefectsCount(e.target.value)}
                        className="w-full px-2.5 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#542747] mb-1">
                        Severity
                      </label>
                      <select
                        value={advisorDefectSeverity}
                        onChange={(e) => setAdvisorDefectSeverity(e.target.value)}
                        className="w-full px-2 py-2 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]"
                      >
                        <option value="Minor">Minor</option>
                        <option value="Noticeable">Noticeable</option>
                        <option value="Moderate">Moderate</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={advisorLoading}
                    onClick={() => handleRunPriceAdvisor()}
                    className="px-5 py-2.5 rounded-xl bg-[#542747] hover:bg-[#A94F2C] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <TrendingUp className="w-4 h-4 text-[#E58B51]" />
                    <span>{advisorLoading ? 'Calculating...' : 'Calculate Resale Range'}</span>
                  </button>
                </div>
              </div>

              {/* Result Output */}
              {advisorResult && (
                <div className="space-y-4">
                  {/* Range Hero Card */}
                  <div className="bg-white p-5 rounded-2xl border-2 border-[#E9C7B7] space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#E9C7B7] text-[#542747]">
                            Estimated Range
                          </span>
                          <span className="text-[10px] font-semibold text-[#38302F]/60">
                            {advisorResult.source === 'backend'
                              ? 'Live backend calculation'
                              : 'Offline local estimate'}
                          </span>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#542747] mt-1">
                          ৳{advisorResult.estimatedResaleRange.min.toLocaleString()} – ৳
                          {advisorResult.estimatedResaleRange.max.toLocaleString()}
                        </div>
                        <p className="text-xs text-[#38302F]/80 mt-1">
                          Recommended:{' '}
                          <strong className="text-[#A94F2C]">
                            ৳{advisorResult.estimatedResaleRange.recommended.toLocaleString()}
                          </strong>{' '}
                          ({advisorResult.retentionRatePercentage}% of ৳
                          {advisorResult.originalPrice.toLocaleString()} retail • Buyer saves ৳
                          {advisorResult.estimatedBuyerSavingsBDT.toLocaleString()})
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleApplyAdvisorPrice}
                        className="px-4 py-2.5 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Apply Price to Draft</span>
                      </button>
                    </div>

                    {/* Visual Range Bar */}
                    <div className="space-y-1.5">
                      <div className="relative h-3 rounded-full bg-[#FFF5EB] border border-[#E9C7B7] overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 bg-[#E58B51]/45 rounded-full"
                          style={{
                            left: `${rangeBarPct.minPct}%`,
                            width: `${Math.max(4, rangeBarPct.maxPct - rangeBarPct.minPct)}%`,
                          }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-1.5 bg-[#542747] rounded-full"
                          style={{ left: `${rangeBarPct.recPct}%` }}
                          title="Recommended price"
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-semibold text-[#38302F]/65">
                        <span>৳0</span>
                        <span>
                          Min ৳{advisorResult.estimatedResaleRange.min.toLocaleString()} • Rec ৳
                          {advisorResult.estimatedResaleRange.recommended.toLocaleString()} • Max ৳
                          {advisorResult.estimatedResaleRange.max.toLocaleString()}
                        </span>
                        <span>Retail ৳{advisorResult.originalPrice.toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Multi-mode recommended pricing */}
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="bg-[#FFF5EB] rounded-xl p-3 border border-[#E9C7B7]/80">
                        <div className="text-[10px] font-bold uppercase text-[#38302F]/60">
                          Swap Credits
                        </div>
                        <div className="text-sm font-black text-[#A94F2C]">
                          {advisorResult.recommendedSwapCredits} Credits
                        </div>
                      </div>
                      <div className="bg-[#FFF5EB] rounded-xl p-3 border border-[#E9C7B7]/80">
                        <div className="text-[10px] font-bold uppercase text-[#38302F]/60">
                          Daily Rental
                        </div>
                        <div className="text-sm font-black text-[#542747]">
                          ৳{advisorResult.recommendedDailyRentalFee}/day
                        </div>
                      </div>
                      <div className="bg-[#FFF5EB] rounded-xl p-3 border border-[#E9C7B7]/80">
                        <div className="text-[10px] font-bold uppercase text-[#38302F]/60">
                          Security Deposit
                        </div>
                        <div className="text-sm font-black text-[#38302F]">
                          ৳{advisorResult.recommendedSecurityDeposit}
                        </div>
                      </div>
                    </div>

                    {/* Blending explanation */}
                    <div className="bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7] text-xs text-[#38302F]/85">
                      <strong className="text-[#542747]">How this was estimated: </strong>
                      {advisorResult.blendingNote}
                    </div>
                  </div>

                  {/* Depreciation Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'Condition Impact', value: advisorResult.depreciationBreakdown.conditionImpact },
                      { label: 'Brand Tier Impact', value: advisorResult.depreciationBreakdown.brandTierImpact },
                      { label: 'Category Demand', value: advisorResult.depreciationBreakdown.categoryDemandImpact },
                      { label: 'Defect Adjustment', value: advisorResult.depreciationBreakdown.defectPenalty },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="bg-white rounded-xl p-3.5 border border-[#E9C7B7]"
                      >
                        <div className="text-[10px] font-extrabold uppercase text-[#A94F2C]">
                          {row.label}
                        </div>
                        <div className="text-xs text-[#38302F] mt-1">{row.value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Comparable ReWear Listings & Historical Sales */}
                  <div className="bg-white p-5 rounded-2xl border border-[#E9C7B7] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#542747]">
                        Comparable ReWear Listings & Historical Sales
                      </h4>
                      {advisorResult.historicalStats && (
                        <span className="text-[11px] font-semibold text-[#38302F]/70">
                          {advisorResult.historicalStats.totalComparables} matched (
                          {advisorResult.historicalStats.historicalCount} sold/rented) • Avg ৳
                          {advisorResult.historicalStats.avgPrice.toLocaleString()}
                        </span>
                      )}
                    </div>

                    {(!advisorResult.comparableListings ||
                      advisorResult.comparableListings.length === 0) ? (
                      <p className="text-xs text-[#38302F]/70 bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7]">
                        No close comparable ReWear listings found for this category/brand yet. Estimate
                        relies on the standard depreciation model above.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {advisorResult.comparableListings.map((comp) => (
                          <div
                            key={comp.id}
                            className="flex flex-wrap items-center justify-between gap-2 bg-[#FFF5EB] p-3 rounded-xl border border-[#E9C7B7]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                    comp.isHistoricalSale
                                      ? 'bg-purple-100 text-purple-900'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {comp.isHistoricalSale ? `HISTORICAL ${comp.status}` : comp.status}
                                </span>
                                <span className="text-[10px] font-bold text-[#542747]">
                                  {comp.condition}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-[#542747] mt-0.5">
                                {comp.title}
                              </div>
                              <div className="text-[10px] text-[#38302F]/65">
                                {comp.brand} • {comp.matchReason}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-black text-[#A94F2C]">
                                {comp.salePrice ? `৳${comp.salePrice.toLocaleString()}` : `${comp.swapCredits} Cr`}
                              </div>
                              {comp.originalPrice && (
                                <div className="text-[10px] text-[#38302F]/50 line-through">
                                  ৳{comp.originalPrice.toLocaleString()}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-[#38302F]/65 italic pt-1">
                      {advisorResult.estimateDisclaimer}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* TAB 4: SELLER PERFORMANCE ANALYTICS DASHBOARD (FEATURE 5)    */}
          {/* ============================================================ */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              {/* Seller Picker & Refresh */}
              <div className="bg-white p-4 rounded-2xl border border-[#E9C7B7] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-[#542747] flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#A94F2C]" />
                    <span>Seller Performance Analytics</span>
                  </h3>
                  <p className="text-[11px] text-[#38302F]/70">
                    {analyticsData?.source === 'backend'
                      ? 'Live metrics from NestJS listings backend'
                      : 'Calculated from current marketplace session data'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={analyticsSellerId}
                    onChange={(e) => setAnalyticsSellerId(e.target.value)}
                    className="px-3 py-1.5 bg-[#FFF5EB] rounded-xl border border-[#E9C7B7] text-xs font-bold text-[#542747]"
                  >
                    <option value="usr_02">Zerin Tasnim (usr_02)</option>
                    <option value="usr_03">Tanvir H. (usr_03)</option>
                    <option value="usr_04">Rahim M. (usr_04)</option>
                    {currentUser?.email && (
                      <option value={currentUser.email}>{currentUser.name} (You)</option>
                    )}
                  </select>
                  <button
                    type="button"
                    disabled={analyticsLoading}
                    onClick={() => loadAnalytics(analyticsSellerId)}
                    className="px-3 py-1.5 rounded-xl bg-[#542747] hover:bg-[#A94F2C] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {analyticsLoading && !analyticsData ? (
                <div className="bg-white rounded-2xl p-8 text-center border border-[#E9C7B7] text-xs font-bold text-[#542747]">
                  Loading seller performance analytics...
                </div>
              ) : analyticsData ? (
                <>
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#38302F]/65">
                        <span>Active Listings</span>
                        <Layers className="w-4 h-4 text-[#A94F2C]" />
                      </div>
                      <div className="text-2xl font-black text-[#542747]">
                        {analyticsData.summary.activeListings}
                      </div>
                      <div className="text-[10px] text-[#38302F]/60">
                        of {analyticsData.summary.totalListings} total •{' '}
                        {analyticsData.summary.draftListings} draft
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#38302F]/65">
                        <span>Product Views</span>
                        <Eye className="w-4 h-4 text-[#542747]" />
                      </div>
                      <div className="text-2xl font-black text-[#542747]">
                        {analyticsData.summary.totalViews.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-[#38302F]/60 flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 text-[#A94F2C]" />
                        {analyticsData.summary.totalInquiries} inquiries •{' '}
                        {analyticsData.summary.totalSwapOffers} swaps
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#38302F]/65">
                        <span>Wishlist Saves</span>
                        <Heart className="w-4 h-4 text-[#A94F2C]" />
                      </div>
                      <div className="text-2xl font-black text-[#A94F2C]">
                        {analyticsData.summary.totalWishlistSaves}
                      </div>
                      <div className="text-[10px] text-[#38302F]/60">
                        {analyticsData.summary.viewToWishlistRate ?? 0}% view-to-save rate
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#38302F]/65">
                        <span>Conversion Rate</span>
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-black text-emerald-700">
                        {analyticsData.summary.conversionRate}%
                      </div>
                      <div className="text-[10px] text-[#38302F]/60">
                        {analyticsData.summary.soldListings} sold •{' '}
                        {analyticsData.summary.rentedListings} rented
                      </div>
                    </div>
                  </div>

                  {/* Earnings & Circular Impact Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-[#542747] text-white rounded-2xl p-4">
                      <div className="text-[10px] font-bold uppercase text-[#E9C7B7]">
                        Earnings Summary
                      </div>
                      <div className="text-xl font-black mt-1">
                        ৳{analyticsData.summary.totalEarnedBDT.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#E9C7B7]/90">
                        + {analyticsData.summary.totalCreditsEarned} Swap Credits earned
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <Droplets className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#38302F]/60">
                          Water Saved
                        </div>
                        <div className="text-lg font-black text-[#542747]">
                          {analyticsData.summary.waterSavedTotal.toLocaleString()} L
                        </div>
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#E9C7B7] flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#E9C7B7]/50 text-[#A94F2C] flex items-center justify-center shrink-0">
                        <Wind className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase text-[#38302F]/60">
                          CO₂ Avoided
                        </div>
                        <div className="text-lg font-black text-[#542747]">
                          {analyticsData.summary.co2DivertedTotal} kg
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Breakdown Charts */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl p-5 border border-[#E9C7B7] space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#542747]">
                        Inventory Status Breakdown
                      </h4>
                      {['ACTIVE', 'RESERVED', 'SOLD', 'RENTED', 'DRAFT'].map((key) => {
                        const count = analyticsData.statusBreakdown?.[key] || 0;
                        const total = Math.max(1, analyticsData.summary.totalListings);
                        const pct = Math.round((count / total) * 100);
                        const barColor =
                          key === 'ACTIVE'
                            ? 'bg-emerald-600'
                            : key === 'RESERVED'
                            ? 'bg-amber-500'
                            : key === 'SOLD'
                            ? 'bg-purple-700'
                            : key === 'RENTED'
                            ? 'bg-[#542747]'
                            : 'bg-gray-400';
                        return (
                          <div key={key} className="space-y-1">
                            <div className="flex justify-between text-[11px] font-bold text-[#38302F]">
                              <span>{key}</span>
                              <span>
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 bg-[#FFF5EB] rounded-full overflow-hidden border border-[#E9C7B7]/50">
                              <div className={`h-full ${barColor} rounded-full`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-white rounded-2xl p-5 border border-[#E9C7B7] space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-wider text-[#542747]">
                        Listing Mode Coverage
                      </h4>
                      {[
                        { label: 'Sell (Buy)', key: 'buy', color: 'bg-[#A94F2C]' },
                        { label: 'Swap Exchange', key: 'swap', color: 'bg-[#542747]' },
                        { label: 'Occasion Rental', key: 'rent', color: 'bg-[#E58B51]' },
                      ].map((m) => {
                        const count = analyticsData.modeDistribution?.[m.key] || 0;
                        const total = Math.max(1, analyticsData.summary.totalListings);
                        const pct = Math.round((count / total) * 100);
                        return (
                          <div key={m.key} className="space-y-1">
                            <div className="flex justify-between text-[11px] font-bold text-[#38302F]">
                              <span>{m.label}</span>
                              <span>
                                {count} items ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 bg-[#FFF5EB] rounded-full overflow-hidden border border-[#E9C7B7]/50">
                              <div className={`h-full ${m.color} rounded-full`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Best Performing Listings */}
                  <div className="bg-white rounded-2xl p-5 border border-[#E9C7B7] space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#542747]">
                      Best-Performing Listings
                    </h4>
                    {analyticsData.bestPerformingListings.length === 0 ? (
                      <p className="text-xs text-[#38302F]/70">
                        No listings yet for this seller. Publish an item in Tab 1 to start tracking metrics.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {analyticsData.bestPerformingListings.map((bp, index) => {
                          const maxViews = Math.max(
                            1,
                            ...analyticsData.bestPerformingListings.map((x) => x.views || 0)
                          );
                          const widthPct = Math.round(((bp.views || 0) / maxViews) * 100);
                          return (
                            <div
                              key={bp.id}
                              className="bg-[#FFF5EB] p-3.5 rounded-xl border border-[#E9C7B7] space-y-2"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="w-6 h-6 rounded-full bg-[#542747] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                                    {index + 1}
                                  </span>
                                  {bp.image && (
                                    <img
                                      src={bp.image}
                                      alt={bp.title}
                                      className="w-10 h-10 rounded-lg object-cover border border-[#E9C7B7] shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#542747] truncate">
                                      {bp.title}
                                    </div>
                                    <div className="text-[10px] text-[#38302F]/65">
                                      {bp.status} • {bp.condition} •{' '}
                                      {bp.price ? `৳${bp.price}` : `${bp.swapCredits} Cr`}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] font-bold text-[#38302F] shrink-0">
                                  <span title="Views" className="inline-flex items-center gap-1">
                                    <Eye className="w-3.5 h-3.5 text-[#542747]" /> {bp.views}
                                  </span>
                                  <span title="Wishlist saves" className="inline-flex items-center gap-1 text-[#A94F2C]">
                                    <Heart className="w-3.5 h-3.5" /> {bp.wishlistSaves}
                                  </span>
                                  <span title="Inquiries" className="inline-flex items-center gap-1 text-emerald-700">
                                    <MessageSquare className="w-3.5 h-3.5" /> {bp.inquiries}
                                  </span>
                                </div>
                              </div>
                              <div className="h-1.5 bg-white rounded-full overflow-hidden border border-[#E9C7B7]/60">
                                <div
                                  className="h-full bg-[#A94F2C] rounded-full"
                                  style={{ width: `${widthPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Actionable Suggestions */}
                  <div className="bg-white rounded-2xl p-5 border border-[#E9C7B7] space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[#542747] flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-[#E58B51]" />
                      <span>Actionable Suggestions</span>
                    </h4>
                    <div className="space-y-2.5">
                      {(analyticsData.detailedSuggestions || []).map((sug) => (
                        <div
                          key={sug.id}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                            PRIORITY_STYLES[sug.priority] || PRIORITY_STYLES.low
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-white/70">
                                {sug.priority}
                              </span>
                              <span className="text-xs font-black">{sug.title}</span>
                            </div>
                            <p className="text-[11px] mt-1 opacity-90">{sug.message}</p>
                          </div>
                          {sug.category === 'pricing' && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('advisor')}
                              className="px-3 py-1.5 rounded-lg bg-[#542747] text-white text-[11px] font-bold whitespace-nowrap"
                            >
                              Open Price Advisor
                            </button>
                          )}
                          {(sug.category === 'photos' || sug.category === 'disclosure' || sug.category === 'engagement') && (
                            <button
                              type="button"
                              onClick={() => setActiveTab('inventory')}
                              className="px-3 py-1.5 rounded-lg bg-white text-[#542747] border border-[#E9C7B7] text-[11px] font-bold whitespace-nowrap"
                            >
                              Manage Inventory
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E9C7B7]/60 flex items-center justify-between text-xs text-[#38302F]/70">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Seller Studio Ready</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#542747] text-white rounded-xl font-bold text-xs hover:bg-[#6e345e] transition-colors"
          >
            Close Studio
          </button>
        </div>
      </div>
    </div>
  );
}
