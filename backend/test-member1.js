// Automated Verification Suite for Member 1: Features 1, 2, 3, 4, and 5
const { ListingsService } = require('./dist/modules/listings/listings.service');

async function runTests() {
  console.log('==========================================================');
  console.log('Starting ReWear Member 1 Verification (Features 1 - 5)');
  console.log('==========================================================\n');

  const service = new ListingsService();
  let passedCount = 0;
  let totalCount = 0;

  function assert(condition, testName) {
    totalCount++;
    if (condition) {
      console.log(`PASS: ${testName}`);
      passedCount++;
    } else {
      console.error(`FAIL: ${testName}`);
      process.exitCode = 1;
    }
  }

  // ----------------------------------------------------------
  // TEST GROUP 1: AI-Powered Listing Copilot (Feature 1)
  // ----------------------------------------------------------
  console.log('--- Test Group 1: AI-Powered Listing Copilot (Feature 1) ---');
  const outerwearDraft = await service.generateCopilotDraft({
    imageUrl: 'https://images.unsplash.com/photo-1544441893-675973e31985',
    initialCategoryHint: 'corduroy jacket vintage',
    declaredBrand: 'Zara Eco-Line',
  });
  assert(outerwearDraft.suggestedCategory === 'Outerwear', 'Maps outerwear category');
  assert(outerwearDraft.suggestedTitle.length > 5, 'Generates descriptive title');
  assert(Array.isArray(outerwearDraft.suggestedTags) && outerwearDraft.suggestedTags.length >= 3, 'Generates searchable tags');
  assert(outerwearDraft.aiConfidenceScore > 90, 'Provides confidence score');
  assert(outerwearDraft.aiCaveat.includes('Guardrail'), 'Includes authenticity guardrail caveat');
  assert(outerwearDraft.estimatedResaleRange?.currency === 'BDT', 'Includes currency on estimatedResaleRange');

  const denimDraft = await service.generateCopilotDraft({
    imageUrl: 'https://images.unsplash.com/photo-1542272604-780c96856592',
    initialCategoryHint: 'relaxed denim jeans',
  });
  assert(denimDraft.suggestedCategory === 'Denim', 'Recognizes Denim category');

  const ethnicDraft = await service.generateCopilotDraft({
    imageUrl: 'https://images.unsplash.com/photo-1551028719-00167b16eac5',
    initialCategoryHint: 'jamdani vest ethnic',
  });
  assert(ethnicDraft.suggestedCategory === 'Ethnic & Fusion', 'Recognizes Ethnic & Fusion category');

  // ----------------------------------------------------------
  // TEST GROUP 2: Multi-Mode Inventory Management (Feature 2)
  // ----------------------------------------------------------
  console.log('\n--- Test Group 2: Multi-Mode Inventory & Validation (Feature 2) ---');
  try {
    await service.createListing({
      title: 'Invalid Listing',
      description: 'Missing modes',
      brand: 'Test',
      category: 'Outerwear',
      size: 'M',
      color: ['Deep Plum'],
      images: ['https://example.com/test.jpg'],
      condition: 'Like New',
      defectDisclosure: 'None',
      modes: [],
      sellerId: 'usr_test',
    });
    assert(false, 'Rejects listing without modes');
  } catch (err) {
    assert(err.message.includes('At least one transaction mode'), 'Rejects empty transaction modes');
  }

  try {
    await service.createListing({
      title: 'Invalid Buy Listing',
      description: 'Zero price',
      brand: 'Test',
      category: 'Outerwear',
      size: 'M',
      color: ['Deep Plum'],
      images: ['https://example.com/test.jpg'],
      condition: 'Like New',
      defectDisclosure: 'None',
      modes: ['buy'],
      salePrice: 0,
      sellerId: 'usr_test',
    });
    assert(false, 'Rejects buy mode with 0 price');
  } catch (err) {
    assert(err.message.includes('Sale price is required'), 'Requires positive sale price for buy mode');
  }

  try {
    await service.createListing({
      title: 'Invalid Rent Listing',
      description: 'Missing rent rate',
      brand: 'Test',
      category: 'Outerwear',
      size: 'M',
      color: ['Deep Plum'],
      images: ['https://example.com/test.jpg'],
      condition: 'Like New',
      defectDisclosure: 'None',
      modes: ['rent'],
      sellerId: 'usr_test',
    });
    assert(false, 'Rejects rent mode without daily rate');
  } catch (err) {
    assert(err.message.includes('Daily rental price is required'), 'Requires daily rate for rent mode');
  }

  const createdActive = await service.createListing({
    title: 'Vintage Leather Biker Jacket',
    description: 'Vegan leather jacket with silver asymmetrical zip.',
    brand: 'AllSaints Circa',
    brandTier: 'Designer',
    category: 'Outerwear',
    size: 'L',
    color: ['Espresso'],
    images: ['https://images.unsplash.com/photo-1544441893-675973e31985'],
    condition: 'Like New',
    defectDisclosure: 'No visible blemishes; worn once.',
    modes: ['buy', 'swap', 'rent'],
    originalPrice: 6000,
    salePrice: 2400,
    swapCredits: 60,
    rentalPricePerDay: 350,
    rentalDeposit: 800,
    status: 'ACTIVE',
    sellerId: 'usr_luban_01',
  });

  const createdDraft = await service.createListing({
    title: 'Unfinished Draft Coat',
    description: 'Work in progress draft.',
    brand: 'Zara',
    category: 'Outerwear',
    size: 'S',
    color: ['Warm Cream'],
    images: ['https://images.unsplash.com/photo-1544441893-675973e31985'],
    condition: 'Good',
    defectDisclosure: 'Missing top button.',
    modes: ['swap'],
    swapCredits: 35,
    status: 'DRAFT',
    sellerId: 'usr_luban_01',
  });

  assert(createdActive.id && createdActive.id !== createdDraft.id, 'Generates unique IDs for rapid creates');
  assert(createdActive.status === 'ACTIVE' && createdDraft.status === 'DRAFT', 'Sets ACTIVE and DRAFT statuses correctly');
  assert(createdActive.modes.length === 3, 'Persists buy, swap, and rent modes');
  const publicListings = await service.getAllListings();
  assert(!publicListings.find((l) => l.id === createdDraft.id), 'Hides DRAFT listings from public marketplace');
  assert((await service.getSellerInventory('usr_luban_01')).length === 2, 'Seller inventory includes drafts and active items');

  // ----------------------------------------------------------
  // TEST GROUP 3: Condition & Defect Transparency (Feature 3)
  // ----------------------------------------------------------
  console.log('\n--- Test Group 3: Condition & Defect Transparency (Feature 3) ---');
  try {
    await service.createListing({
      title: 'Undisclosed Fair Jacket',
      description: 'Fair item without disclosure note or defects.',
      brand: 'Unbranded',
      category: 'Outerwear',
      size: 'M',
      color: ['Espresso'],
      images: ['https://example.com/fair.jpg'],
      condition: 'Fair',
      defectDisclosure: '  ',
      defects: [],
      modes: ['buy'],
      salePrice: 500,
      sellerId: 'usr_luban_01',
    });
    assert(false, 'Should reject Fair listing without defect disclosure');
  } catch (err) {
    assert(err.message.includes('Fair condition listings must include'), 'Rejects Fair listing missing defect disclosure');
  }

  const defectListing = await service.createListing({
    title: 'Disclosed Vintage Denim Shirt',
    description: 'Soft faded denim button-down.',
    brand: 'Yellow Clothing',
    category: 'Tops & Shirts',
    size: 'M',
    color: ['Indigo'],
    images: ['https://images.unsplash.com/photo-1596755094514-f87e34085b2c'],
    condition: 'Good',
    defectDisclosure: 'Small ink mark on cuff and replaced second button.',
    defects: [
      {
        type: 'Stain',
        severity: 'Minor',
        description: 'Faint 1cm ink mark on right cuff.',
        photoUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=300',
      },
      {
        type: 'Missing Button',
        severity: 'Noticeable',
        description: 'Second button replaced with mismatched horn button.',
      },
    ],
    modes: ['buy', 'swap'],
    originalPrice: 2400,
    salePrice: 950,
    status: 'ACTIVE',
    sellerId: 'usr_luban_01',
  });

  assert(defectListing.hasDefects === true, 'Flags listing as having disclosed defects');
  assert(defectListing.defects.length === 2, 'Persists multiple itemized defects');
  assert(Boolean(defectListing.defects[0].photoUrl), 'Preserves supporting defect photo URL');
  assert(defectListing.defects[1].photoUrl === undefined, 'Cleans omitted optional defect photo URL');

  const updatedDefects = await service.updateListing(defectListing.id, {
    defects: [
      {
        type: 'Fading',
        severity: 'Minor',
        description: 'Natural light fade along collar.',
      },
    ],
  });
  assert(updatedDefects.defects.length === 1 && updatedDefects.defects[0].type === 'Fading', 'Updates itemized defects cleanly');

  // ----------------------------------------------------------
  // TEST GROUP 4: Smart Resale Price Advisor (Feature 4)
  // ----------------------------------------------------------
  console.log('\n--- Test Group 4: Smart Resale Price Advisor (Feature 4) ---');
  try {
    await service.calculatePriceAdvice({
      originalPrice: 0,
      category: 'Outerwear',
      condition: 'Like New',
    });
    assert(false, 'Should reject 0 original price');
  } catch (err) {
    assert(err.message.includes('Original price must be greater than 0'), 'Rejects non-positive original price');
  }

  const cleanAdvice = await service.calculatePriceAdvice({
    originalPrice: 4000,
    category: 'Outerwear',
    brand: 'Zara',
    brandTier: 'Premium High-Street',
    condition: 'Like New',
    defectsCount: 0,
  });
  assert(cleanAdvice.isEstimate === true, 'Explicitly marks advice as an estimate');
  assert(cleanAdvice.estimateDisclaimer.toLowerCase().includes('estimate'), 'Includes non-binding estimate disclaimer');
  assert(
    cleanAdvice.estimatedResaleRange.min <= cleanAdvice.estimatedResaleRange.recommended &&
      cleanAdvice.estimatedResaleRange.recommended <= cleanAdvice.estimatedResaleRange.max,
    'Returns ordered min <= recommended <= max range'
  );
  assert(Array.isArray(cleanAdvice.comparableListings) && cleanAdvice.comparableListings.length > 0, 'Finds comparable ReWear listings for Outerwear');
  assert(cleanAdvice.historicalStats && cleanAdvice.historicalStats.totalComparables > 0, 'Computes comparable/historical price stats');
  assert(cleanAdvice.blendingNote.includes('Blended'), 'Explains blending formula with comparable listings');

  const defectAdvice = await service.calculatePriceAdvice({
    originalPrice: 4000,
    category: 'Outerwear',
    brand: 'Zara',
    brandTier: 'Premium High-Street',
    condition: 'Like New',
    defectsCount: 2,
    defectSeverity: 'Moderate',
  });
  assert(
    defectAdvice.estimatedResaleRange.recommended < cleanAdvice.estimatedResaleRange.recommended,
    'Applies lower resale estimate when moderate defects are disclosed'
  );
  assert(defectAdvice.depreciationBreakdown.defectPenalty.includes('2 disclosed'), 'Explains defect deduction in breakdown');

  const topsAdvice = await service.calculatePriceAdvice({
    originalPrice: 2200,
    category: 'Tops & Shirts',
    brand: 'Yellow Clothing',
    brandTier: 'Premium High-Street',
    condition: 'Good',
  });
  assert(
    topsAdvice.comparableListings.some((c) => c.isHistoricalSale),
    'Includes historical SOLD transactions among comparables'
  );

  const unbrandedAdvice = await service.calculatePriceAdvice({
    originalPrice: 2000,
    category: 'Dresses',
    brandTier: 'Unbranded',
    condition: 'Fair',
  });
  assert(unbrandedAdvice.depreciationBreakdown.brandTierImpact.includes('unbranded'), 'Handles Unbranded tier depreciation');
  assert(unbrandedAdvice.recommendedDailyRentalFee >= 50 && unbrandedAdvice.recommendedSwapCredits >= 5, 'Produces safe positive rental & swap recommendations');

  // ----------------------------------------------------------
  // TEST GROUP 5: Seller Performance Analytics (Feature 5)
  // ----------------------------------------------------------
  console.log('\n--- Test Group 5: Seller Performance Analytics (Feature 5) ---');
  const analytics = await service.getSellerAnalytics('usr_02');
  assert(analytics.summary.totalListings >= 4, 'Counts all listings for usr_02');
  assert(analytics.summary.totalViews > 0, 'Aggregates total product views');
  assert(analytics.summary.totalWishlistSaves > 0, 'Aggregates wishlist saves');
  assert(typeof analytics.summary.conversionRate === 'number', 'Computes conversion rate');
  assert(typeof analytics.summary.viewToWishlistRate === 'number', 'Computes view-to-wishlist rate');
  assert(analytics.statusBreakdown && typeof analytics.statusBreakdown.ACTIVE === 'number', 'Returns status breakdown');
  assert(analytics.modeDistribution && analytics.modeDistribution.buy >= 1, 'Returns mode distribution');
  assert(Array.isArray(analytics.bestPerformingListings) && analytics.bestPerformingListings.length > 0, 'Returns ranked best-performing listings');
  assert(Array.isArray(analytics.actionableSuggestions) && analytics.actionableSuggestions.length > 0, 'Maintains actionableSuggestions string[] compatibility');
  assert(
    Array.isArray(analytics.detailedSuggestions) &&
      analytics.detailedSuggestions.some((s) => s.category === 'photos' || s.category === 'disclosure' || s.category === 'pricing'),
    'Generates structured actionable seller suggestions'
  );

  const lubanAnalytics = await service.getSellerAnalytics('usr_luban_01');
  assert(
    lubanAnalytics.detailedSuggestions.some((s) => s.category === 'engagement' || s.category === 'photos'),
    'Detects waiting drafts or single-photo listings for seller suggestions'
  );

  // ----------------------------------------------------------
  // TEST GROUP 6: Status State Machine Transitions (Feature 2)
  // ----------------------------------------------------------
  console.log('\n--- Test Group 6: Transaction Locks & State Transitions ---');
  const published = await service.updateListingStatus(createdDraft.id, 'ACTIVE', 'Seller published draft');
  assert(published.listing.status === 'ACTIVE', 'Publishes DRAFT to ACTIVE');

  const reserved = await service.updateListingStatus(createdActive.id, 'RESERVED', 'Swap escrow lock');
  assert(reserved.listing.status === 'RESERVED', 'Locks ACTIVE item to RESERVED');

  const sold = await service.updateListingStatus(createdActive.id, 'SOLD', 'Completed sale');
  assert(sold.listing.status === 'SOLD', 'Transitions RESERVED item to SOLD');

  try {
    await service.updateListingStatus(createdActive.id, 'RESERVED', 'Double transaction attempt');
    assert(false, 'Should prevent re-reserving SOLD item');
  } catch (err) {
    assert(err.message.includes('sold item cannot be re-activated directly'), 'Prevents double-transacting SOLD item');
  }

  console.log('\n==========================================================');
  console.log(`TEST SUMMARY: ${passedCount} / ${totalCount} PASSED`);
  console.log('==========================================================\n');
}

runTests().catch((err) => {
  console.error('Test suite execution failed:', err);
  process.exit(1);
});
