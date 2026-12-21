// ReWear: Listing Service connecting React Frontend to NestJS Backend API
const API_ROOT = (import.meta.env && import.meta.env.VITE_API_URL) || 'http://localhost:5001/api/v1';
const API_BASE = `${API_ROOT}/listings`;

// Shared defect penalty helper (mirrors backend ListingsService)
function computeDefectPenalty(defectsCount = 0, defectSeverity = 'Minor') {
  const count = Math.max(0, Number(defectsCount) || 0);
  if (count === 0) {
    return { penalty: 0, text: 'No defect deductions applied' };
  }
  const base =
    defectSeverity === 'Moderate' ? 0.15 : defectSeverity === 'Noticeable' ? 0.10 : 0.06;
  const extra = Math.min(0.10, Math.max(0, count - 1) * 0.03);
  const penalty = Math.min(0.25, +(base + extra).toFixed(2));
  return {
    penalty,
    text: `-${Math.round(penalty * 100)}% Transparency adjustment for ${count} disclosed ${(
      defectSeverity || 'minor'
    ).toLowerCase()} defect${count > 1 ? 's' : ''}`,
  };
}

function parseNumericPrice(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[^\d.]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function requestAiCopilotDraft(imageHint, declaredBrand, sellerNote) {
  try {
    const res = await fetch(`${API_BASE}/ai-copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl: imageHint || 'https://images.unsplash.com/photo-1544441893-675973e31985',
        initialCategoryHint: imageHint,
        declaredBrand: declaredBrand || '',
        sellerNote: sellerNote || '',
      }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Backend API offline, using local client-side copilot engine:', err.message);
  }

  // Graceful client-side fallback matching backend logic
  const hint = (imageHint || '').toLowerCase();
  let category = 'Outerwear';
  let title = 'Vintage Corduroy Boxy Utility Jacket';
  let colors = ['Deep Plum', 'Burnt Orange'];
  let pattern = 'Washed Corduroy';
  let tags = ['Vintage', 'Outerwear', 'Corduroy', 'CampusThrift', 'GenderNeutral'];
  let description =
    'Elevated 90s vintage silhouette with structured dropped shoulders and deep utility cargo pockets. Crafted from durable textured fabric. Ideal for university layering.';
  let condition = 'Like New';

  if (hint.includes('denim') || hint.includes('jeans')) {
    category = 'Denim';
    title = 'Relaxed Wide-Leg Raw Indigo Denim';
    colors = ['Indigo Navy', 'Espresso'];
    pattern = 'Raw Denim Twill';
    tags = ['Denim', 'RawCotton', 'WideLeg', 'Y2K', 'Durable'];
    description =
      'Relaxed-fit raw denim trousers with reinforced selvedge edge and custom copper rivets. Zero stretch, authentic heritage construction.';
  } else if (hint.includes('vest') || hint.includes('jamdani') || hint.includes('ethnic')) {
    category = 'Ethnic & Fusion';
    title = 'Handcrafted Jamdani Motif Overlay Vest';
    colors = ['Peach Blush', 'Burnt Orange'];
    pattern = 'Geometric Jamdani Weave';
    tags = ['Jamdani', 'Artisanal', 'DesiFusion', 'Handloom', 'SustainableFestive'];
    description =
      'Breathable handloom overlay featuring traditional geometric motifs. Adds a touch of heritage luxury to western or ethnic campus outfits.';
  } else if (hint.includes('sweater') || hint.includes('knit')) {
    category = 'Knitwear';
    title = 'Chunky Oversized Turtleneck Cable Sweater';
    colors = ['Warm Cream', 'Soft Tangerine'];
    pattern = 'Cable Knit';
    tags = ['Knitwear', 'CozyWinter', 'Oversized', 'WarmCream', 'ChunkyKnit'];
    description =
      'Ultra-plush winter knit with ribbed collar and raglan sleeve construction. Clean dry-cleaned state with zero pilling.';
  }

  return {
    suggestedTitle: title,
    suggestedCategory: category,
    suggestedGender: 'Unisex',
    suggestedColors: colors,
    suggestedPattern: pattern,
    suggestedDescription: description,
    suggestedTags: tags,
    detectedConditionGrade: condition,
    estimatedResaleRange: { min: 1600, recommended: 1850, max: 2100, currency: 'BDT' },
    recommendedSwapCredits: 45,
    recommendedDailyRentalFee: 250,
    aiConfidenceScore: 94.6,
    aiCaveat:
      'AI Guardrail: Visual models draft aesthetic attributes and tags. Brand authenticity and specific fiber compositions cannot be verified from photos alone and require seller confirmation.',
    scannedAt: new Date().toISOString(),
  };
}

// Smart Resale Price Advisor (+ Comparable ReWear Listings)
export async function requestPriceAdvice(payload, localListings = []) {
  try {
    const res = await fetch(`${API_BASE}/price-advisor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      return { ...data, source: 'backend' };
    }
    const errBody = await res.json().catch(() => ({}));
    if (res.status >= 400 && res.status < 500) {
      throw new Error(
        Array.isArray(errBody?.message) ? errBody.message.join(', ') : errBody?.message || 'Invalid price advisor input.'
      );
    }
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('original price')) {
      throw err;
    }
    console.warn('Backend API offline, using client-side price advisor fallback:', err.message);
  }

  // Client-side fallback mirroring backend formula & comparable matching
  const orig = Number(payload.originalPrice) || 0;
  if (orig <= 0) {
    throw new Error('Original price must be greater than 0 BDT.');
  }

  let conditionRetention = 0.55;
  let conditionText = 'Like New retains ~50%–60% of original value';
  switch (payload.condition) {
    case 'Brand New w/ Tags':
      conditionRetention = 0.75;
      conditionText = 'Brand New w/ Tags retains 70%–85% of retail price';
      break;
    case 'Like New':
      conditionRetention = 0.58;
      conditionText = 'Like New maintains strong campus demand (~55%–65% retention)';
      break;
    case 'Good':
      conditionRetention = 0.42;
      conditionText = 'Good condition accounts for minor honest wear (~40%–50% retention)';
      break;
    case 'Fair':
      conditionRetention = 0.28;
      conditionText = 'Fair condition discounted for visible wear (~25%–35% retention)';
      break;
    default:
      break;
  }

  let brandMultiplier = 1.0;
  let brandText = 'Standard market clearing rate';
  if (payload.brandTier === 'Heritage' || payload.brandTier === 'Designer') {
    brandMultiplier = 1.15;
    brandText = '+15% Premium value retention for artisanal heritage & designer pieces';
  } else if (payload.brandTier === 'Fast Fashion') {
    brandMultiplier = 0.90;
    brandText = '-10% Higher initial depreciation for fast-fashion brands';
  } else if (payload.brandTier === 'Unbranded') {
    brandMultiplier = 0.85;
    brandText = '-15% Adjustment for unbranded items without retail anchor';
  }

  let categoryMultiplier = 1.0;
  let categoryText = 'Standard seasonal apparel turnover';
  if (payload.category === 'Outerwear' || payload.category === 'Denim') {
    categoryMultiplier = 1.08;
    categoryText = '+8% High-durability outerwear & selvedge denim retention';
  } else if (payload.category === 'Ethnic & Fusion') {
    categoryMultiplier = 1.05;
    categoryText = '+5% Event & festive wear resale liquidity on campus';
  } else if (payload.category === 'Knitwear') {
    categoryMultiplier = 1.03;
    categoryText = '+3% Steady winter semester demand for knitwear';
  }

  const { penalty: defectPenalty, text: defectText } = computeDefectPenalty(
    payload.defectsCount,
    payload.defectSeverity
  );

  const netRetention = Math.max(
    0.15,
    Math.min(0.90, conditionRetention * brandMultiplier * categoryMultiplier - defectPenalty)
  );
  const formulaPrice = Math.round((orig * netRetention) / 50) * 50;

  const normalizedCategory = (payload.category || '').trim().toLowerCase();
  const normalizedBrand = (payload.brand || '').trim().toLowerCase();

  const comparableListings = (localListings || [])
    .filter((l) => l.status !== 'DRAFT' && l.status !== 'ARCHIVED' && l.id !== payload.excludeListingId)
    .map((l) => {
      const cat = (l.category || '').toLowerCase();
      const sameCategory = cat === normalizedCategory || (normalizedCategory === 'denim' && cat.includes('jeans'));
      const sameBrand = normalizedBrand.length > 0 && (l.brand || '').toLowerCase().includes(normalizedBrand);
      const sameCondition = l.condition === payload.condition;
      const isHistoricalSale = l.status === 'SOLD' || l.status === 'RENTED';
      const numericSale = l.salePrice || parseNumericPrice(l.price);
      const numericOrig = typeof l.originalPrice === 'number' ? l.originalPrice : parseNumericPrice(l.originalPrice);

      let matchScore = 0;
      const reasons = [];
      if (sameCategory) {
        matchScore += 50;
        reasons.push('Same category');
      }
      if (sameBrand) {
        matchScore += 30;
        reasons.push('Matching brand');
      }
      if (sameCondition) {
        matchScore += 15;
        reasons.push('Same condition');
      }
      if (isHistoricalSale) {
        matchScore += 10;
        reasons.push('Completed transaction');
      }

      if (matchScore < 45 || (!numericSale && !l.swapCredits)) return null;

      return {
        id: l.id,
        title: l.title,
        brand: l.brand,
        category: l.category,
        condition: l.condition,
        status: l.status || 'ACTIVE',
        originalPrice: numericOrig || undefined,
        salePrice: numericSale || undefined,
        swapCredits: l.swapCredits,
        rentalPricePerDay: l.rentalPricePerDay,
        isHistoricalSale,
        matchScore,
        matchReason: reasons.join(' • '),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 4);

  const priced = comparableListings.filter((c) => c.salePrice > 0);
  let historicalStats = null;
  let recommended = formulaPrice;
  let blendingNote =
    'Calculated using ReWear depreciation model (no comparable ReWear listings matched yet).';

  if (priced.length > 0) {
    const prices = priced.map((c) => c.salePrice);
    const avgPrice = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length / 50) * 50;
    const historicalCount = priced.filter((c) => c.isHistoricalSale).length;
    historicalStats = {
      totalComparables: priced.length,
      historicalCount,
      activeCount: priced.length - historicalCount,
      avgPrice,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
    };
    const compWeight = historicalCount > 0 ? 0.35 : 0.25;
    recommended = Math.round((formulaPrice * (1 - compWeight) + avgPrice * compWeight) / 50) * 50;
    blendingNote = `Blended ${Math.round((1 - compWeight) * 100)}% depreciation formula (৳${formulaPrice.toLocaleString()}) with ${Math.round(
      compWeight * 100
    )}% average of ${priced.length} comparable listing${priced.length > 1 ? 's' : ''} (৳${avgPrice.toLocaleString()}).`;
  }

  const effectiveRetention = Math.round((recommended / orig) * 100);
  const min = Math.max(50, Math.round((recommended * 0.85) / 50) * 50);
  const max = Math.round((recommended * 1.15) / 50) * 50;

  return {
    source: 'local-fallback',
    currency: 'BDT (৳)',
    originalPrice: orig,
    retentionRatePercentage: effectiveRetention,
    estimatedResaleRange: { min, recommended, max },
    recommendedSwapCredits: Math.max(5, Math.round(recommended / 40)),
    recommendedDailyRentalFee: Math.max(50, Math.round((recommended * 0.13) / 10) * 10),
    recommendedSecurityDeposit: Math.max(100, Math.round((recommended * 0.32) / 50) * 50),
    estimatedBuyerSavingsBDT: Math.max(0, orig - recommended),
    depreciationBreakdown: {
      conditionImpact: conditionText,
      brandTierImpact: brandText,
      categoryDemandImpact: categoryText,
      defectPenalty: defectText,
    },
    comparableListings,
    historicalStats,
    blendingNote,
    isEstimate: true,
    estimateDisclaimer:
      'Estimate only: Suggested prices are non-binding guides based on seller-provided retail price, condition, disclosed defects, and comparable ReWear listings. Final pricing is set by the seller.',
    marketExplanation: `Estimated range of ৳${min.toLocaleString()}–৳${max.toLocaleString()} (recommended ৳${recommended.toLocaleString()}, ~${effectiveRetention}% of retail). ${blendingNote}`,
  };
}

// Seller Performance Analytics Dashboard
export async function fetchSellerAnalytics(sellerId, localListings = []) {
  try {
    const res = await fetch(`${API_BASE}/analytics/${encodeURIComponent(sellerId)}`);
    if (res.ok) {
      const data = await res.json();
      return { ...data, source: 'backend' };
    }
  } catch (err) {
    console.warn('Backend API offline, computing seller analytics locally:', err.message);
  }

  // Client-side fallback mirroring backend analytics calculations
  const sellerListings = (localListings || []).filter((l) => l.sellerId === sellerId);
  const statusCounts = {
    ACTIVE: 0,
    DRAFT: 0,
    RESERVED: 0,
    SOLD: 0,
    RENTED: 0,
    ARCHIVED: 0,
  };
  sellerListings.forEach((l) => {
    const st = (l.status || 'ACTIVE').toUpperCase();
    statusCounts[st] = (statusCounts[st] || 0) + 1;
  });

  const totalViews = sellerListings.reduce((s, l) => s + (l.analytics?.views ?? (l.likes ? l.likes * 3 : 20)), 0);
  const totalWishlistSaves = sellerListings.reduce((s, l) => s + (l.analytics?.wishlistSaves ?? l.likes ?? 0), 0);
  const totalInquiries = sellerListings.reduce((s, l) => s + (l.analytics?.inquiries ?? 0), 0);
  const totalSwapOffers = sellerListings.reduce((s, l) => s + (l.analytics?.swapOffers ?? 0), 0);

  const salesRevenueBDT = sellerListings
    .filter((l) => l.status === 'SOLD')
    .reduce((s, l) => s + (l.salePrice || parseNumericPrice(l.price)), 0);
  const rentalRevenueBDT = sellerListings
    .filter((l) => l.status === 'RENTED')
    .reduce((s, l) => s + (l.rentalPricePerDay ? l.rentalPricePerDay * 3 : 0), 0);
  const totalEarnedBDT = salesRevenueBDT + rentalRevenueBDT;
  const totalCreditsEarned = sellerListings
    .filter((l) => l.status === 'SOLD' || l.status === 'RENTED')
    .reduce((s, l) => s + (l.swapCredits || 0), 0);

  const completed = statusCounts.SOLD + statusCounts.RENTED;
  const conversionRate = sellerListings.length > 0 ? +((completed / sellerListings.length) * 100).toFixed(1) : 0;
  const viewToWishlistRate = totalViews > 0 ? +((totalWishlistSaves / totalViews) * 100).toFixed(1) : 0;

  const waterSavedTotal = sellerListings.reduce((s, l) => s + (l.waterSavingsLiters || l.waterSaved || 0), 0);
  const co2DivertedTotal = +(
    sellerListings.reduce((s, l) => s + (l.co2AvoidedKg || l.carbonSaved || 0), 0)
  ).toFixed(1);

  const bestPerformingListings = [...sellerListings]
    .sort((a, b) => {
      const sa = (a.analytics?.views ?? (a.likes ? a.likes * 3 : 0)) + (a.analytics?.wishlistSaves ?? a.likes ?? 0) * 3;
      const sb = (b.analytics?.views ?? (b.likes ? b.likes * 3 : 0)) + (b.analytics?.wishlistSaves ?? b.likes ?? 0) * 3;
      return sb - sa;
    })
    .slice(0, 4)
    .map((l) => {
      const views = l.analytics?.views ?? (l.likes ? l.likes * 3 : 10);
      const wishlistSaves = l.analytics?.wishlistSaves ?? l.likes ?? 0;
      const photoCount = l.images?.length || (l.image ? 1 : 0);
      return {
        id: l.id,
        title: l.title,
        image: l.image || l.images?.[0],
        condition: l.condition,
        status: l.status || 'ACTIVE',
        modes: l.modes || [],
        views,
        wishlistSaves,
        inquiries: l.analytics?.inquiries ?? 0,
        swapOffers: l.analytics?.swapOffers ?? 0,
        wishlistRate: views > 0 ? +((wishlistSaves / views) * 100).toFixed(1) : 0,
        price: l.salePrice || parseNumericPrice(l.price),
        swapCredits: l.swapCredits,
        hasDefects: Boolean(l.hasDefects || l.defects?.length),
        defectsCount: l.defects?.length || 0,
        photoCount,
      };
    });

  const detailedSuggestions = [];
  const priceCandidate = bestPerformingListings.find(
    (l) => l.status === 'ACTIVE' && l.views >= 50 && l.inquiries <= Math.floor(l.views * 0.06)
  );
  if (priceCandidate) {
    detailedSuggestions.push({
      id: `sug_price_${priceCandidate.id}`,
      priority: 'high',
      category: 'pricing',
      title: 'Review Listing Price',
      message: `"${priceCandidate.title}" has ${priceCandidate.views} views but ${priceCandidate.inquiries} inquiries. Use the Price Advisor to check comparable ReWear prices.`,
    });
  }
  const singlePhotoCount = bestPerformingListings.filter((l) => l.status === 'ACTIVE' && l.photoCount < 2).length;
  if (singlePhotoCount > 0) {
    detailedSuggestions.push({
      id: 'sug_photos',
      priority: 'medium',
      category: 'photos',
      title: 'Add More Angles & Lighting Photos',
      message: `${singlePhotoCount} active listing${singlePhotoCount > 1 ? 's have' : ' has'} only 1 photo. Adding close-up fabric and tag photos improves buyer confidence.`,
    });
  }
  if (statusCounts.DRAFT > 0) {
    detailedSuggestions.push({
      id: 'sug_drafts',
      priority: 'low',
      category: 'engagement',
      title: 'Publish Waiting Drafts',
      message: `You have ${statusCounts.DRAFT} draft listing${statusCounts.DRAFT > 1 ? 's' : ''} hidden from buyers. Review condition disclosures and publish.`,
    });
  }
  if (detailedSuggestions.length === 0) {
    detailedSuggestions.push({
      id: 'sug_good',
      priority: 'low',
      category: 'engagement',
      title: 'Healthy Catalog Performance',
      message: 'Your active listings have strong visibility and transparency. Keep responding quickly to swap offers.',
    });
  }

  return {
    source: 'local-fallback',
    sellerId,
    summary: {
      totalListings: sellerListings.length,
      activeListings: statusCounts.ACTIVE,
      reservedListings: statusCounts.RESERVED,
      soldListings: statusCounts.SOLD,
      rentedListings: statusCounts.RENTED,
      draftListings: statusCounts.DRAFT,
      totalViews,
      totalWishlistSaves,
      totalInquiries,
      totalSwapOffers,
      conversionRate,
      viewToWishlistRate,
      totalEarnedBDT,
      totalCreditsEarned,
      waterSavedTotal,
      co2DivertedTotal,
    },
    statusBreakdown: statusCounts,
    modeDistribution: {
      buy: sellerListings.filter((l) => l.modes?.includes('buy')).length,
      swap: sellerListings.filter((l) => l.modes?.includes('swap')).length,
      rent: sellerListings.filter((l) => l.modes?.includes('rent')).length,
    },
    bestPerformingListings,
    actionableSuggestions: detailedSuggestions.map((s) => s.message),
    detailedSuggestions,
  };
}

export async function createBackendListing(listingData) {
  try {
    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(listingData),
    });
    if (res.ok) {
      return await res.json();
    }
    const errBody = await res.json().catch(() => ({}));
    if (res.status >= 400 && res.status < 500) {
      throw new Error(
        Array.isArray(errBody?.message) ? errBody.message.join(', ') : errBody?.message || 'Failed to save listing.'
      );
    }
  } catch (err) {
    if (err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
    console.warn('Backend API offline, persisting listing locally:', err.message);
  }
  return {
    id: 'list_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    ...listingData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    analytics: { views: 1, wishlistSaves: 0, inquiries: 0, swapOffers: 0, shares: 0 },
  };
}

export async function updateBackendListingStatus(id, newStatus, reason) {
  try {
    const res = await fetch(`${API_BASE}/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, reason }),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Backend API offline, updating status locally:', err.message);
  }
  return { success: true, newStatus };
}

// The two calls below report failures instead of pretending they worked: wishlist alerts are
// based on what the server has, so the seller must know when a change did not arrive there.
async function changeListing(method, id, body) {
  let res;
  try {
    res = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('The ReWear server could not be reached. Nothing was changed.');
  }
  if (res.status === 404) return null; // exists only in this browser
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ? String(data.message) : `Request failed (${res.status})`);
  return data;
}

/** Returns the updated listing, or null if the server does not have it. */
export const updateBackendListingPrices = (id, prices) => changeListing('PUT', id, prices);
export const deleteBackendListing = (id) => changeListing('DELETE', id);
