import Member4Hub from './components/Member4Hub';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ShoppingBag,
  RefreshCw,
  Calendar,
  Sparkles,
  Heart,
  Search,
  User,
  Leaf,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Tag,
  Filter,
  X,
  Sliders,
  ChevronRight,
  Star,
  MessageSquare,
  TrendingUp,
  Droplets,
  Wind,
  Layers,
  Camera,
  Shirt,
  LogIn,
  LogOut,
  SlidersHorizontal,
  Award,
  Bell,
  Lock,
  Receipt,
  CreditCard,
  Truck,
  ShieldAlert
} from 'lucide-react';

import SellerStudioModal from './components/SellerStudioModal';
import ConditionInspectionModal from './components/ConditionInspectionModal';
import CheckoutModal from './components/CheckoutModal';
import SmartSwapStudioModal from './components/SmartSwapStudioModal';
import OrderHistoryModal from './components/OrderHistoryModal';
import RentalBookingModal from './components/RentalBookingModal';
import TrackingModal from './components/TrackingModal';
import DisputeCenterModal from './components/DisputeCenterModal';
import { cancelOrder as apiCancelOrder } from './services/transactionService';
// Member 2: Advanced Multi-Filter Search
import MarketplaceFilterPanel from './components/MarketplaceFilterPanel';
import { useMarketplaceSearch } from './hooks/useMarketplaceSearch';
// Member 2: Outfit Builder & Digital Lookbook
import OutfitBuilderModal from './components/OutfitBuilderModal';
// Member 2: Personalized Feed, Wishlist & Alerts
import DiscoveryFeed from './components/DiscoveryFeed';
import AiSearchPanel from './components/AiSearchPanel';
import { useAiSearch } from './hooks/useAiSearch';
import { aiFiltersToPanel, MAX_QUERY_LENGTH } from './discovery/aiSearchModel';
import WishlistModal from './components/WishlistModal';
import NoticeToast from './components/NoticeToast';
import { useWishlist } from './hooks/useWishlist';
import { useDiscoveryFeed } from './hooks/useDiscoveryFeed';
import { adaptBackendListing, withLiveValues } from './discovery/listingIdMap';
import { deleteBackendListing, updateBackendListingPrices } from './services/listingService';
import { setDiscoveryAccessToken } from './services/discoveryService';

// Backend base URL (same default as the other services)
const API_ROOT = import.meta.env.VITE_API_URL || 'http://localhost:5001/api/v1';

async function requestAuth(path, payload) {
  const res = await fetch(`${API_ROOT}/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Could not sign in. Check your email and password.');
  if (!data.accessToken) throw new Error('The server did not return a session token. Please try again.');
  return data;
}

function readStoredSession() {
  try {
    return JSON.parse(sessionStorage.getItem('rewear.session') || 'null');
  } catch {
    return null;
  }
}

export default function App() {
  // Member 4: Circular Living Hub (which tab to open, and which seller's trust profile)
  const [member4View, setMember4View] = useState(null); // null = closed, else { tab, sellerId }
  const [initialSession] = useState(readStoredSession);
  const [authToken, setAuthToken] = useState(initialSession?.accessToken || '');
  // Member 2: Outfit Builder modal (seed = garment card that opened it, if any)
  const [outfitBuilder, setOutfitBuilder] = useState({ open: false, seed: null });
  // Navigation / Filter State
  const [activeMode, setActiveMode] = useState('all'); // 'all', 'buy', 'swap', 'rent'
  const [searchQuery, setSearchQuery] = useState('');
  // Member 2: wishlist window ('saved' | 'alerts' | null), bottom message, and a counter that
  // makes the search, feed and wishlist load again after listings changed
  const [wishlistTab, setWishlistTab] = useState(null);
  const [notice, setNotice] = useState(null);
  const [catalogVersion, setCatalogVersion] = useState(0);
  
  // Auth Modal State — start signed out and show Login screen first
  const [isAuthOpen, setIsAuthOpen] = useState(!initialSession?.accessToken);
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
  const [userRole, setUserRole] = useState('student'); // 'student', 'seller', 'swap_enthusiast'
  const [currentUser, setCurrentUser] = useState(initialSession?.user || null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => { setDiscoveryAccessToken(authToken); }, [authToken]);

  const handleSignOut = () => {
    setCurrentUser(null);
    setAuthToken('');
    setLoginEmail('');
    setLoginPassword('');
    sessionStorage.removeItem('rewear.session');
    setIsAuthOpen(true);
  };

  // Seller Studio & AI Copilot State
  const [isSellerStudioOpen, setIsSellerStudioOpen] = useState(false);
  const [sellerStudioTab, setSellerStudioTab] = useState('create');
  const [inspectionItem, setInspectionItem] = useState(null);

  const openSellerStudio = (tab = 'create') => {
    setSellerStudioTab(tab);
    setIsSellerStudioOpen(true);
  };

  // Checkout & AI Swap Matchmaker State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutItem, setCheckoutItem] = useState(null);
  const [isSwapStudioOpen, setIsSwapStudioOpen] = useState(false);
  const [swapTargetItem, setSwapTargetItem] = useState(null);
  const [isOrderHistoryOpen, setIsOrderHistoryOpen] = useState(false);
  const [isRentalOpen, setIsRentalOpen] = useState(false);
  const [rentalItem, setRentalItem] = useState(null);
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [trackingDraft, setTrackingDraft] = useState(null);
  const [isDisputeOpen, setIsDisputeOpen] = useState(false);
  const [disputeDraft, setDisputeDraft] = useState(null);

  // Persistent Orders List
  const [ordersList, setOrdersList] = useState([
    {
      id: 'ord_sample_01',
      orderNumber: 'ORD-2026-9481',
      itemTitle: 'Vintage Corduroy Oversized Jacket',
      itemBrand: 'Zara Eco-Line',
      itemPrice: 1850,
      deliveryFee: 0,
      discount: 50,
      totalAmount: 1800,
      deliveryAddress: {
        fullName: 'Mehedi Hasan',
        phone: '01700-000102',
        campus: 'BRAC University',
        hallOrBuilding: 'Building 2, Level 5',
      },
      deliveryOption: 'CAMPUS_PICKUP',
      paymentMethod: 'STRIPE_CARD',
      cardLast4: '4242',
      paymentStatus: 'PAID',
      orderStatus: 'CONFIRMED',
      stripePaymentIntentId: 'pi_3MtwxX2eZvKYlo2C01234567',
      cancellationAllowedUntil: new Date(Date.now() + 1000 * 60 * 60 * 2),
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3),
    },
  ]);

  // Interactive Impact Calculator State
  const [itemsReused, setItemsReused] = useState(3);

  // Active AI Tab Teaser
  const [activeAiTab, setActiveAiTab] = useState('swap'); // 'copilot', 'search', 'swap', 'coach'

  // Sample Mock Listings with Multi-Mode & Status States
  const initialListings = [
    {
      id: 1,
      title: "Vintage Corduroy Oversized Jacket",
      brand: "Zara Eco-Line",
      size: "M",
      category: "Outerwear",
      originalPrice: "৳4,200",
      price: "৳1,850",
      salePrice: 1850,
      estimatedValueBDT: 1850,
      swapCredits: 45,
      rentPrice: "৳250/day",
      rentalPricePerDay: 250,
      modes: ['buy', 'swap', 'rent'],
      condition: "Like New",
      status: 'ACTIVE',
      waterSaved: 2800,
      carbonSaved: 3.4,
      image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=600",
      seller: "Zerin Tasnim (Seller)",
      sellerId: "usr_02",
      verified: true,
      hasDefectDisclosure: true,
      defectNote: "No stains or tears; minor wear on lower inner cuff.",
      brandTier: "Premium High-Street",
      defects: [
        {
          id: "def_init_1",
          type: "Fading",
          severity: "Minor",
          description: "Slight natural softening and micro-wear along lower inner sleeve cuff.",
          photoUrl: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=400",
        },
      ],
      analytics: { views: 142, wishlistSaves: 24, inquiries: 7, swapOffers: 4, shares: 9 },
      likes: 24,
    },
    {
      id: 2,
      title: "Hand-Embroidered Jamdani Fusion Vest",
      brand: "Aarong Heritage",
      size: "S",
      category: "Tops & Vests",
      originalPrice: "৳3,500",
      price: "৳1,600",
      salePrice: 1600,
      estimatedValueBDT: 1600,
      swapCredits: 40,
      rentPrice: null,
      modes: ['buy', 'swap'],
      condition: "Brand New w/ Tags",
      status: 'ACTIVE',
      waterSaved: 2200,
      carbonSaved: 2.8,
      image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&q=80&w=600",
      seller: "Tanvir H. (DU)",
      sellerId: "usr_03",
      verified: true,
      hasDefectDisclosure: true,
      defectNote: "Flawless, unused gift with original university artisan tag.",
      brandTier: "Heritage",
      defects: [],
      analytics: { views: 98, wishlistSaves: 38, inquiries: 12, swapOffers: 8, shares: 14 },
      likes: 38,
    },
    {
      id: 3,
      title: "Sustainable Raw Denim Cargo Pants",
      brand: "Levi's Circular",
      size: "32",
      category: "Pants & Jeans",
      originalPrice: "৳4,800",
      price: "৳2,100",
      salePrice: 2100,
      estimatedValueBDT: 2100,
      swapCredits: 50,
      rentPrice: "৳300/day",
      rentalPricePerDay: 300,
      modes: ['buy', 'swap', 'rent'],
      condition: "Good",
      status: 'ACTIVE', // same as list_3 on the backend
      waterSaved: 3100,
      carbonSaved: 4.1,
      image: "https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=600",
      seller: "Zerin Tasnim (Seller)",
      sellerId: "usr_02",
      verified: true,
      hasDefectDisclosure: true,
      defectNote: "Slight natural fade on left knee; all seams reinforced.",
      brandTier: "Premium High-Street",
      defects: [
        {
          id: "def_init_3",
          type: "Fading",
          severity: "Noticeable",
          description: "Natural fade patina on left knee pocket flap; seams fully reinforced.",
          photoUrl: "https://images.unsplash.com/photo-1542272604-780c96856592?auto=format&fit=crop&q=80&w=400",
        },
      ],
      analytics: { views: 86, wishlistSaves: 19, inquiries: 5, swapOffers: 3, shares: 4 },
      likes: 19,
    },
    {
      id: 4,
      title: "Knitted Autumn Turtleneck Sweater",
      brand: "H&M Conscious",
      size: "L",
      category: "Knitwear",
      originalPrice: "৳2,900",
      price: "৳1,200",
      salePrice: 1200,
      estimatedValueBDT: 1200,
      swapCredits: 30,
      rentPrice: "৳180/day",
      rentalPricePerDay: 180,
      modes: ['buy', 'swap', 'rent'],
      condition: "Like New",
      status: 'ACTIVE',
      waterSaved: 1900,
      carbonSaved: 2.1,
      image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=600",
      seller: "Rahim M. (IUB)",
      sellerId: "usr_04",
      verified: false,
      hasDefectDisclosure: true,
      defectNote: "Dry-cleaned twice; zero pilling or loose threads.",
      brandTier: "Fast Fashion",
      defects: [],
      analytics: { views: 110, wishlistSaves: 42, inquiries: 9, swapOffers: 6, shares: 11 },
      likes: 42,
    }
  ];

  const [listings, setListings] = useState(initialListings);

  // Handlers for Inventory & AI Copilot creations
  const handleListingCreated = (newListing) => {
    const formatted = {
      id: newListing.id || Date.now(),
      title: newListing.title,
      brand: newListing.brand,
      size: newListing.size,
      category: newListing.category || "Outerwear",
      originalPrice: newListing.originalPrice ? `৳${newListing.originalPrice}` : '৳3,500',
      price: newListing.salePrice ? `৳${newListing.salePrice}` : (newListing.price || '৳1,800'),
      salePrice: newListing.salePrice || 1800,
      estimatedValueBDT: newListing.salePrice || 1800,
      swapCredits: newListing.swapCredits || 40,
      rentPrice: newListing.rentalPricePerDay ? `৳${newListing.rentalPricePerDay}/day` : null,
      rentalPricePerDay: newListing.rentalPricePerDay || null,
      modes: newListing.modes || ['buy', 'swap'],
      condition: newListing.condition || 'Like New',
      status: newListing.status || 'ACTIVE',
      waterSaved: 2500,
      carbonSaved: 3.0,
      image: newListing.image || (newListing.images && newListing.images[0]) || "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=600",
      seller: newListing.sellerName || (currentUser ? currentUser.name : "Student Seller"),
      sellerId: newListing.sellerId || currentUser?.email || "usr_02",
      brandTier: newListing.brandTier || "Premium High-Street",
      verified: true,
      hasDefectDisclosure: Boolean(newListing.defectDisclosure || newListing.defects?.length),
      defectNote: newListing.defectDisclosure || "Verified clean by seller.",
      defects: Array.isArray(newListing.defects) ? newListing.defects : [],
      analytics: newListing.analytics || { views: 1, wishlistSaves: 0, inquiries: 0, swapOffers: 0, shares: 0 },
      likes: 0,
    };
    setListings(prev => [formatted, ...prev]);
    setCatalogVersion(v => v + 1);
  };

  const handleListingUpdated = (updatedListing) => {
    setListings(prev => prev.map(item => item.id === updatedListing.id ? { ...item, ...updatedListing } : item));
    setCatalogVersion(v => v + 1);
  };

  const handleListingDeleted = async (listingId) => {
    const backendId = marketplaceSearch.backendIdFor(listings.find(item => item.id === listingId));
    try {
      if (backendId) await deleteBackendListing(backendId);
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
      return;
    }
    setListings(prev => prev.filter(item => item.id !== listingId));
    setCatalogVersion(v => v + 1);
  };

  // Throws when the server refuses, so the price editor can show why.
  const handleListingPriceChange = async (item, prices) => {
    const backendId = marketplaceSearch.backendIdFor(item);
    const saved = backendId && await updateBackendListingPrices(backendId, prices);
    handleListingUpdated(withLiveValues(item, saved || { ...item, ...prices }));
  };

  // Member 2: backend multi-filter search (keyword + mode reuse the existing header/mode state)
  const marketplaceSearch = useMarketplaceSearch({ listings, keyword: searchQuery, mode: activeMode, refreshKey: catalogVersion });
  const filteredListings = marketplaceSearch.items;
  const clearMarketplaceFilters = () => {
    marketplaceSearch.resetFilters();
    setSearchQuery('');
    setActiveMode('all');
  };

  // Member 2 - Feature 7: AI Visual & Natural-Language Search
  const aiSearch = useAiSearch({ refreshKey: catalogVersion });
  const headerPhotoInput = useRef(null);
  const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const runAiSearch = (text) => {
    if (aiSearch.submit(text)) scrollToSection('ai-search');
  };
  const searchByPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    aiSearch.addPhoto(file);
    scrollToSection('ai-search');
  };
  // Hand the AI's understanding to the marketplace filters (Feature 6) for refining by hand.
  const refineWithFilters = (filters) => {
    const panel = aiFiltersToPanel(filters);
    marketplaceSearch.setFilters(panel.filters);
    setActiveMode(panel.mode);
    setSearchQuery('');
    scrollToSection('listings-grid');
  };

  // Member 2: Wishlist & Alerts and Personalized Feed, per demonstration login
  const shopper = currentUser?.email?.trim().toLowerCase() || null;
  const showNotice = useCallback((next) => {
    setNotice(next);
    // An alert means a listing changed on the server: show the new price everywhere.
    if (next.tone === 'alert') setCatalogVersion(v => v + 1);
  }, []);
  const closeNotice = useCallback(() => setNotice(null), []);
  const closeWishlist = useCallback(() => setWishlistTab(null), []);
  const wishlist = useWishlist({ user: shopper, refreshKey: catalogVersion, onNotice: showNotice });
  const feed = useDiscoveryFeed({ user: shopper, refreshKey: catalogVersion, onNotice: showNotice });

  const openSignIn = () => { setAuthMode('login'); setIsAuthOpen(true); };
  const openWishlist = (tab) => (shopper ? setWishlistTab(tab) : openSignIn());
  const toggleWishlist = async (listingId, title) => {
    if (!shopper) { openSignIn(); return; }
    if (!listingId) {
      showNotice({ tone: 'error', text: `"${title}" could not be found on the server, so it cannot be saved.` });
      return;
    }
    if (await wishlist.toggle(listingId)) feed.markStale();
  };
  // Opening a garment from a card also teaches the feed what this shopper likes.
  const buyCard = (item) => { feed.track(marketplaceSearch.backendIdFor(item), 'checkout'); handleOpenCheckout(item); };
  const swapCard = (item) => { feed.track(marketplaceSearch.backendIdFor(item), 'swap'); handleOpenSwapStudio(item); };
  const outfitCard = (item) => { feed.track(marketplaceSearch.backendIdFor(item), 'outfit'); setOutfitBuilder({ open: true, seed: item }); };
  // The feed and wishlist hold backend listings; the checkout, swap and outfit windows use cards.
  const withCard = (open) => (listing) => { closeWishlist(); open(adaptBackendListing(listing)); };

  // Handle Login / Sign Up
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const email = loginEmail.trim();
    if (!email) return;
    const displayName = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    setAuthError('');
    try {
      const path = authMode === 'signup' ? 'register' : 'login';
      const data = await requestAuth(path, { email, password: loginPassword, name: displayName, role: userRole });
      const user = { ...data.user, universityBadge: data.user.isStudentVerified ? 'Verified Student (.edu)' : 'ReWear Member' };
      setAuthToken(data.accessToken);
      setCurrentUser(user);
      sessionStorage.setItem('rewear.session', JSON.stringify({ accessToken: data.accessToken, user }));
      setLoginPassword('');
      setIsAuthOpen(false);
    } catch (error) {
      setAuthError(error.message || 'Could not sign in. Please try again.');
    }
  };

  const handleQuickLogin = async (roleType, email) => {
    setAuthError('');
    try {
      const data = await requestAuth('login', { email, password: 'demo1234' });
      const user = { ...data.user, role: roleType, universityBadge: data.user.isStudentVerified ? 'Verified Student (.edu)' : 'ReWear Member' };
      setAuthToken(data.accessToken);
      setUserRole(roleType);
      setLoginEmail(email);
      setCurrentUser(user);
      sessionStorage.setItem('rewear.session', JSON.stringify({ accessToken: data.accessToken, user }));
      setLoginPassword('');
      setIsAuthOpen(false);
    } catch (error) {
      setAuthError(error.message || 'Could not sign in. Please try again.');
    }
  };

  // Launch Checkout Modal
  const handleOpenCheckout = (item) => {
    setCheckoutItem(item);
    setIsCheckoutOpen(true);
  };

  // Launch SmartSwap Studio Modal
  const handleOpenSwapStudio = (item) => {
    setSwapTargetItem(item || listings[0]);
    setIsSwapStudioOpen(true);
  };

  // Launch Rental Booking Modal
  const handleOpenRental = (item) => {
    setRentalItem(item || listings[0]);
    setIsRentalOpen(true);
  };

  // Launch Tracking Modal (optionally pre-filled)
  const handleOpenTracking = (draft = null) => {
    setTrackingDraft(draft);
    setIsTrackingOpen(true);
  };

  // Launch Dispute Resolution Modal (optionally pre-filled)
  const handleOpenDispute = (draft = null) => {
    setDisputeDraft(draft);
    setIsDisputeOpen(true);
  };

  // Callback when an order is completed
  const handleOrderSuccess = (newOrder) => {
    setOrdersList(prev => [newOrder, ...prev]);
  };

  // Callback to cancel an order (updates backend when available + local UI state)
  const handleCancelOrder = async (orderId) => {
    try {
      await apiCancelOrder(orderId);
    } catch {
      // Backend rejected cancellation (e.g. outside window)
    }
    setOrdersList(prev =>
      prev.map(ord =>
        ord.id === orderId
          ? {
              ...ord,
              orderStatus: 'CANCELLED',
              paymentStatus: ord.paymentStatus === 'PAID' ? 'REFUNDED' : 'PENDING',
            }
          : ord,
      ),
    );
  };

  return (
    <div className="min-h-screen bg-[#FFF5EB] text-[#38302F] flex flex-col font-sans selection:bg-[#E9C7B7] selection:text-[#542747]">
      
      
      {/* Member 4 only: Circular Living Hub */}
      <div className="fixed bottom-5 right-5 z-[60]">
        <button type="button" onClick={() => setMember4View({ tab: 'coach', sellerId: '' })}
          className="rounded-full bg-[#542747] px-5 py-3 font-bold text-white shadow-xl hover:bg-[#A94F2C]">
          🌿 Circular Living Hub
        </button>
      </div>
      {member4View && (
        <Member4Hub
          onClose={() => setMember4View(null)}
          authToken={authToken}
          userName={currentUser?.name || ''}
          initialTab={member4View.tab}
          initialSellerId={member4View.sellerId}
          onRequestLogin={() => { setMember4View(null); setAuthMode('login'); setIsAuthOpen(true); }}
        />
      )}

      {/* Member 2: Outfit Builder & Lookbook launcher */}
      <div className="fixed bottom-5 left-5 z-[60]">
        <button type="button" onClick={() => setOutfitBuilder({ open: true, seed: null })}
          className="rounded-full bg-[#A94F2C] px-5 py-3 font-bold text-white shadow-xl hover:bg-[#542747]">
          👗 Outfit Builder
        </button>
      </div>
      <OutfitBuilderModal
        key={`lookbooks:${shopper || 'guest'}`}
        user={shopper}
        isOpen={outfitBuilder.open}
        seedItem={outfitBuilder.seed}
        frontendListings={listings}
        onClose={() => setOutfitBuilder({ open: false, seed: null })}
      />
      {/* 1. TOP ANNOUNCEMENT / COMMUNITY BAR */}
      <div className="bg-[#542747] text-[#FFF5EB] px-4 py-2 text-xs md:text-sm font-medium">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="bg-[#A94F2C] text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Circular Campus
            </span>
            <span>University Fashion Week: Swap instead of shop & get <strong>50 Free Swap Credits</strong> upon registration!</span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-xs text-[#E9C7B7]">
            <span>🌿 14,850+ Liters of Water Saved This Month</span>
            <span>•</span>
            <span className="font-semibold text-white">⚡ Verified Campus Marketplace • 100% Escrow Protected</span>
          </div>
        </div>
      </div>

      {/* 2. MAIN HEADER & NAVIGATION */}
      <header className="sticky top-0 z-40 bg-[#FFF5EB]/95 backdrop-blur-md border-b border-[#E9C7B7]/60 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-6">
          
          {/* Logo & Identity */}
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="w-11 h-11 rounded-xl bg-[#542747] flex items-center justify-center text-[#FFF5EB] shadow-md group-hover:bg-[#A94F2C] transition-colors">
              <Leaf className="w-6 h-6 text-[#E58B51]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-black tracking-tight text-[#542747]">Re<span className="text-[#A94F2C]">Wear</span></span>
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 bg-[#E9C7B7] text-[#542747] rounded-sm">CAMPUS</span>
              </div>
              <p className="text-[11px] font-medium text-[#A94F2C] tracking-wide">Circular Fashion Marketplace</p>
            </div>
          </div>

          {/* Search Bar with AI Visual Input Trigger */}
          <div className="flex-1 max-w-lg hidden xl:block">
            <form
              className="relative flex items-center"
              onSubmit={(e) => { e.preventDefault(); runAiSearch(); }}
            >
              <Search className="w-4 h-4 text-[#A94F2C] absolute left-3.5 pointer-events-none" />
              <input
                type="search"
                value={aiSearch.draft}
                maxLength={MAX_QUERY_LENGTH}
                onChange={(e) => aiSearch.setDraft(e.target.value)}
                aria-label="AI style search: describe what you are looking for, then press Enter"
                placeholder="Describe it: black jacket under ৳2000"
                className="w-full pl-10 pr-10 py-2.5 rounded-full bg-white border border-[#E9C7B7] text-sm text-[#38302F] placeholder-[#38302F]/50 focus:outline-none focus:ring-2 focus:ring-[#A94F2C] focus:border-transparent transition-all shadow-2xs"
              />
              <input ref={headerPhotoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={searchByPhoto} aria-hidden="true" tabIndex={-1} />
              <button
                type="button"
                onClick={() => headerPhotoInput.current?.click()}
                aria-label="AI Visual Search: search with a photo of a garment"
                title="AI Visual Search: search with a photo of a garment"
                className="absolute right-1.5 p-1.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 text-[#542747] border border-[#E9C7B7] rounded-full transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#A94F2C]" />
              </button>
            </form>
          </div>

          {/* Action Navigation */}
          <div className="flex items-center gap-2 sm:gap-3">
            
            {/* SmartSwap Studio Button */}
            <button
              onClick={() => handleOpenSwapStudio(listings[0])}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#542747] hover:bg-[#A94F2C] text-white text-xs font-bold transition-all shadow-xs"
              title="Open SmartSwap Matchmaker & Escrow Studio"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#E58B51]" />
              <span className="hidden sm:inline">AI SmartSwap Studio</span>
              <span className="bg-[#A94F2C] text-white text-[9px] px-1.5 py-0.2 rounded-full font-extrabold uppercase">Escrow</span>
            </button>

            {/* My Orders & Receipts */}
            <button
              onClick={() => setIsOrderHistoryOpen(true)}
              className="relative p-2.5 rounded-xl border border-[#E9C7B7] bg-white hover:bg-[#E9C7B7]/30 text-[#542747] transition-colors flex items-center gap-1.5"
              title="View Orders & Stripe Receipts"
            >
              <Receipt className="w-4 h-4 text-[#A94F2C]" />
              <span className="text-xs font-bold hidden md:inline">Orders</span>
              {ordersList.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-[#A94F2C] text-white text-[10px] font-bold flex items-center justify-center">
                  {ordersList.length}
                </span>
              )}
            </button>

            {/* Rental Bookings */}
            <button
              onClick={() => handleOpenRental(listings[0])}
              className="p-2.5 rounded-xl border border-[#E9C7B7] bg-white hover:bg-[#E9C7B7]/30 text-[#542747] transition-colors flex items-center gap-1.5"
              title="Manage Occasion Rentals & Security Deposits"
            >
              <Calendar className="w-4 h-4 text-[#A94F2C]" />
              <span className="text-xs font-bold hidden xl:inline">Rentals</span>
            </button>

            {/* Courier & Return Tracking */}
            <button
              onClick={() => handleOpenTracking(null)}
              className="p-2.5 rounded-xl border border-[#E9C7B7] bg-white hover:bg-[#E9C7B7]/30 text-[#542747] transition-colors flex items-center gap-1.5"
              title="Track Deliveries, Pickups & Rental Returns"
            >
              <Truck className="w-4 h-4 text-[#A94F2C]" />
              <span className="text-xs font-bold hidden xl:inline">Track</span>
            </button>

            {/* Transaction Protection & Disputes */}
            <button
              onClick={() => handleOpenDispute(null)}
              className="p-2.5 rounded-xl border border-[#E9C7B7] bg-white hover:bg-[#E9C7B7]/30 text-[#542747] transition-colors flex items-center gap-1.5"
              title="Open Transaction Protection & Dispute Center"
            >
              <ShieldAlert className="w-4 h-4 text-[#A94F2C]" />
              <span className="text-xs font-bold hidden xl:inline">Protect</span>
            </button>

            {/* Member 2: Wishlist and alerts */}
            <button
              onClick={() => openWishlist(wishlist.unreadCount > 0 ? 'alerts' : 'saved')}
              aria-label={`Wishlist, ${wishlist.items.length} saved, ${wishlist.unreadCount} new alerts`}
              title="My wishlist"
              className="relative p-2.5 rounded-full hover:bg-[#E9C7B7]/40 text-[#542747] transition-colors"
            >
              <Heart className="w-5 h-5 text-[#542747]" />
              {wishlist.items.length > 0 && (
                <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#A94F2C] text-white text-[10px] font-bold flex items-center justify-center">
                  {wishlist.items.length}
                </span>
              )}
              {/* New price and availability alerts; clicking the heart then opens them. */}
              {wishlist.unreadCount > 0 && (
                <span className="absolute bottom-1 right-1 min-w-4 h-4 px-1 rounded-full bg-red-700 text-white text-[10px] font-bold flex items-center justify-center">
                  {wishlist.unreadCount}
                </span>
              )}
            </button>

            {/* Swap Credits Wallet Badge */}
            {currentUser && (
              <div className="hidden xl:flex items-center gap-2 bg-[#E9C7B7]/40 border border-[#E9C7B7] px-3 py-1.5 rounded-full">
                <RefreshCw className="w-3.5 h-3.5 text-[#A94F2C]" />
                <span className="text-xs font-bold text-[#542747]">{currentUser.swapCredits} Credits</span>
              </div>
            )}

            {/* List an item CTA */}
            <button
              onClick={() => setIsSellerStudioOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-semibold text-sm transition-all shadow-sm"
            >
              <Sparkles className="w-4 h-4 text-[#FFF5EB]" />
              <span>List Clothing</span>
            </button>

            {/* User Session / Sign In Button */}
            {currentUser ? (
              <div className="flex items-center gap-2">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-bold text-[#542747]">{currentUser.name}</div>
                  <div className="text-[10px] text-[#A94F2C] font-semibold">
                    {currentUser.role === 'seller' ? 'Seller / Curator' : 'Student / Buyer'}
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  title="Sign Out"
                  className="p-2 rounded-full bg-[#542747] text-[#FFF5EB] hover:bg-[#A94F2C] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={openSignIn}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#542747] hover:bg-[#A94F2C] text-[#FFF5EB] font-semibold text-xs sm:text-sm transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* 3-Mode Quick Switcher Bar */}
        <div className="border-t border-[#E9C7B7]/40 bg-[#FFF5EB]/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between py-2 text-xs font-medium">
            <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
              <span className="text-[#38302F]/60 font-semibold uppercase text-[10px] tracking-wider">Modes:</span>
              <button
                onClick={() => setActiveMode('all')}
                className={`px-3 py-1 rounded-full transition-all ${
                  activeMode === 'all'
                    ? 'bg-[#542747] text-white font-bold'
                    : 'text-[#38302F] hover:bg-[#E9C7B7]/40'
                }`}
              >
                All Listings
              </button>
              <button
                onClick={() => setActiveMode('buy')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all ${
                  activeMode === 'buy'
                    ? 'bg-[#A94F2C] text-white font-bold'
                    : 'text-[#38302F] hover:bg-[#E9C7B7]/40'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Buy & Sell (Stripe)</span>
              </button>
              <button
                onClick={() => setActiveMode('swap')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all ${
                  activeMode === 'swap'
                    ? 'bg-[#542747] text-white font-bold'
                    : 'text-[#38302F] hover:bg-[#E9C7B7]/40'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#E58B51]" />
                <span>Swap-Credit Exchange</span>
              </button>
              <button
                onClick={() => setActiveMode('rent')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full transition-all ${
                  activeMode === 'rent'
                    ? 'bg-[#38302F] text-white font-bold'
                    : 'text-[#38302F] hover:bg-[#E9C7B7]/40'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-[#E9C7B7]" />
                <span>Occasion Rental</span>
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-3 text-xs text-[#A94F2C] font-semibold">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Stripe API Verified
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#542747]" /> Campus Escrow Protected
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 3. HERO SECTION */}
      <section className="relative overflow-hidden pt-10 pb-16 bg-gradient-to-b from-[#FFF5EB] via-[#E9C7B7]/30 to-[#FFF5EB] border-b border-[#E9C7B7]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E9C7B7] text-[#542747] text-xs font-bold uppercase tracking-wider">
                <Leaf className="w-3.5 h-3.5 text-[#A94F2C]" />
                <span>The Future of Circular Fashion in Bangladesh</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-[#542747] leading-tight tracking-tight">
                Wear More. <br />
                <span className="text-[#A94F2C]">Waste Less.</span> <br />
                <span className="underline decoration-[#E58B51] decoration-wavy decoration-2">Swap Smart.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#38302F]/80 max-w-xl font-normal leading-relaxed">
                ReWear brings university students and mindful shoppers together to <strong>buy with Stripe</strong>, <strong>swap with credits</strong>, or <strong>rent</strong> verified pre-owned garments. Zero fast-fashion guilt, maximum style.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => handleOpenSwapStudio(listings[0])}
                  className="px-6 py-3.5 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold text-sm sm:text-base flex items-center gap-2 shadow-md hover:shadow-lg transition-all"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Launch AI SmartSwap Studio</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>

                <button
                  onClick={() => handleOpenCheckout(listings[0])}
                  className="px-6 py-3.5 rounded-xl bg-[#542747] hover:bg-[#6e345e] text-[#FFF5EB] font-bold text-sm sm:text-base flex items-center gap-2 transition-all shadow-md"
                >
                  <CreditCard className="w-4 h-4 text-[#E58B51]" />
                  <span>Test Stripe Checkout</span>
                </button>
              </div>

              {/* Trust & Environmental Indicators */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E9C7B7]/80 max-w-lg">
                <div>
                  <div className="text-2xl font-black text-[#542747]">100%</div>
                  <div className="text-xs text-[#38302F]/70 font-medium">Stripe Verified</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#A94F2C]">2,700L</div>
                  <div className="text-xs text-[#38302F]/70 font-medium">Water Saved / Swap</div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#E58B51]">0৳</div>
                  <div className="text-xs text-[#38302F]/70 font-medium">Escrow Fee</div>
                </div>
              </div>
            </div>

            {/* Right Card Mockup: SmartSwap AI Feature Teaser */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md bg-white rounded-2xl p-5 shadow-xl border-2 border-[#E9C7B7]">
                
                {/* Floating Tag */}
                <div className="absolute -top-3 right-4 bg-[#542747] text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-sm flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#E58B51]" />
                  <span>SmartSwap AI Engine</span>
                </div>

                <div className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider mb-2">
                  Live Exchange Opportunity
                </div>
                
                {/* Visual Exchange Box */}
                <div className="bg-[#FFF5EB] rounded-xl p-4 border border-[#E9C7B7] space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#542747]">
                    <span>Your Closet: Raw Denim Jacket</span>
                    <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full font-bold">96% Compatible</span>
                  </div>

                  <div className="flex items-center justify-center gap-3 py-2">
                    <div className="w-16 h-16 rounded-lg bg-[#E9C7B7] overflow-hidden border border-[#542747]/20">
                      <img src="https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&q=80&w=200" alt="Item A" className="w-full h-full object-cover" />
                    </div>

                    <div className="w-8 h-8 rounded-full bg-[#A94F2C] text-white flex items-center justify-center shadow">
                      <RefreshCw className="w-4 h-4 animate-spin-slow" />
                    </div>

                    <div className="w-16 h-16 rounded-lg bg-[#E9C7B7] overflow-hidden border border-[#542747]/20">
                      <img src="https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&q=80&w=200" alt="Item B" className="w-full h-full object-cover" />
                    </div>
                  </div>

                  {/* AI Explanation Box */}
                  <div className="bg-white p-3 rounded-lg border border-[#E9C7B7] text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#542747]">
                      <Sparkles className="w-3.5 h-3.5 text-[#A94F2C]" />
                      <span>AI Compatibility Insight</span>
                    </div>
                    <p className="text-[#38302F]/80 text-[11px] leading-relaxed">
                      "Both items are sized Medium in pristine condition with equivalent market valuation (৳1,800). Nafis is actively looking for corduroy outer layers!"
                    </p>
                  </div>

                  <button 
                    onClick={() => handleOpenSwapStudio(listings[0])}
                    className="w-full py-2.5 bg-[#542747] hover:bg-[#A94F2C] text-white rounded-lg font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Launch AI SmartSwap Studio (Escrow Protected)</span>
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-[#38302F]/60">
                  <span>🛡️ ReWear Escrow Protection</span>
                  <span>💳 Stripe Card & Swap Credits</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 4. FOUR AI INNOVATIONS SHOWCASE */}
      <section className="py-12 bg-white border-b border-[#E9C7B7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">
              Intelligent Circular Fashion
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#542747] mt-1">
              Next-Gen Circular Fashion Technology
            </h2>
            <p className="text-xs sm:text-sm text-[#38302F]/70 mt-1">
              ReWear blends AI vision, smart algorithmic matching, semantic discovery, and garment care coaching for university students.
            </p>
          </div>

          {/* AI Feature Selector Tabs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <button
              onClick={() => setActiveAiTab('copilot')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                activeAiTab === 'copilot'
                  ? 'border-[#542747] bg-[#542747] text-white shadow-md'
                  : 'border-[#E9C7B7] bg-[#FFF5EB] hover:bg-[#E9C7B7]/30 text-[#38302F]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">Seller Studio</div>
              <div className="font-bold text-sm flex items-center gap-1.5 mt-0.5">
                <Camera className="w-4 h-4 text-[#E58B51]" />
                <span>AI Listing Copilot</span>
              </div>
            </button>

            <button
              onClick={() => setActiveAiTab('search')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                activeAiTab === 'search'
                  ? 'border-[#542747] bg-[#542747] text-white shadow-md'
                  : 'border-[#E9C7B7] bg-[#FFF5EB] hover:bg-[#E9C7B7]/30 text-[#38302F]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">Discovery</div>
              <div className="font-bold text-sm flex items-center gap-1.5 mt-0.5">
                <Search className="w-4 h-4 text-[#E58B51]" />
                <span>Visual & Semantic Search</span>
              </div>
            </button>

            <button
              onClick={() => setActiveAiTab('swap')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                activeAiTab === 'swap'
                  ? 'border-[#542747] bg-[#542747] text-white shadow-md'
                  : 'border-[#E9C7B7] bg-[#FFF5EB] hover:bg-[#E9C7B7]/30 text-[#38302F]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">Smart Exchange</div>
              <div className="font-bold text-sm flex items-center gap-1.5 mt-0.5">
                <RefreshCw className="w-4 h-4 text-[#E58B51]" />
                <span>AI Swap Matchmaker</span>
              </div>
            </button>

            <button
              onClick={() => setActiveAiTab('coach')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                activeAiTab === 'coach'
                  ? 'border-[#542747] bg-[#542747] text-white shadow-md'
                  : 'border-[#E9C7B7] bg-[#FFF5EB] hover:bg-[#E9C7B7]/30 text-[#38302F]'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">Sustainability</div>
              <div className="font-bold text-sm flex items-center gap-1.5 mt-0.5">
                <Sparkles className="w-4 h-4 text-[#E58B51]" />
                <span>Circular Fashion Coach</span>
              </div>
            </button>
          </div>

          {/* AI Tab Interactive Content Panel */}
          <div className="bg-[#FFF5EB] rounded-2xl p-6 border border-[#E9C7B7] shadow-inner">
            {activeAiTab === 'copilot' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Seller Intelligence</span>
                  <h3 className="text-xl font-bold text-[#542747]">Snap & Sell AI Copilot</h3>
                  <p className="text-xs sm:text-sm text-[#38302F]/80">
                    Sellers simply snap a photograph. The AI automatically classifies the garment type, detects visible fabric patterns, and drafts listings ready for review.
                  </p>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#542747]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Auto-generates tags: #Vintage #Corduroy #Unisex</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openSellerStudio('create')}
                      className="px-4 py-2.5 bg-[#A94F2C] hover:bg-[#8c3e20] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs"
                    >
                      <Sparkles className="w-4 h-4 text-[#FFF5EB]" />
                      <span>Open Seller Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSellerStudio('advisor')}
                      className="px-3.5 py-2.5 bg-white hover:bg-[#E9C7B7]/40 text-[#542747] border border-[#E9C7B7] rounded-xl text-xs font-bold transition-all"
                    >
                      Price Advisor
                    </button>
                    <button
                      type="button"
                      onClick={() => openSellerStudio('analytics')}
                      className="px-3.5 py-2.5 bg-white hover:bg-[#E9C7B7]/40 text-[#542747] border border-[#E9C7B7] rounded-xl text-xs font-bold transition-all"
                    >
                      Seller Analytics
                    </button>
                  </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E9C7B7] shadow-sm">
                  <div className="text-xs font-bold text-[#542747] mb-2">Sample Copilot Output:</div>
                  <div className="bg-[#FFF5EB] p-3 rounded-lg text-xs space-y-1 font-mono text-[#38302F]">
                    <div><strong>Title:</strong> Vintage Oversized Corduroy Jacket</div>
                    <div><strong>Category:</strong> Outerwear &gt; Jackets</div>
                    <div><strong>Resale Range:</strong> ৳1,600 – ৳2,000</div>
                  </div>
                </div>
              </div>
            )}

            {activeAiTab === 'search' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Buyer Discovery</span>
                  <h3 className="text-xl font-bold text-[#542747]">Semantic & Natural Language Style Finder</h3>
                  <p className="text-xs sm:text-sm text-[#38302F]/80">
                    Buyers describe what they want in plain English or upload a photo. Google Gemini (or ReWear's built-in parser when AI is off) turns it into garment, colour, style and budget, and ReWear ranks every garment and explains each match.
                  </p>
                  <button
                    type="button"
                    onClick={() => runAiSearch('black oversized vintage jacket under 2k')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#542747] px-3 py-2 text-xs font-bold text-white hover:bg-[#A94F2C]"
                  >
                    <Search className="w-3.5 h-3.5" /> Try this search
                  </button>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E9C7B7] shadow-sm">
                  <div className="text-xs font-bold text-[#542747] mb-2">Natural Language Query Processing:</div>
                  <div className="bg-[#FFF5EB] p-3 rounded-lg text-xs space-y-1 font-mono text-[#38302F]">
                    <div><strong>Input:</strong> "black oversized vintage jacket under 2k"</div>
                    <div><strong>Understood:</strong> [Jacket, Black, Oversized, Vintage, Under ৳2,000]</div>
                  </div>
                </div>
              </div>
            )}

            {activeAiTab === 'swap' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Smart Exchange & Escrow</span>
                  <h3 className="text-xl font-bold text-[#542747]">AI Swap Matchmaker & Escrow State Machine</h3>
                  <p className="text-xs sm:text-sm text-[#38302F]/80">
                    Matches compatible closets between students based on wishlist preferences, garment sizes, and credit valuations. Generates negotiation rationale and protects items in escrow so no double-swapping occurs!
                  </p>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#542747]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Calculates 4-factor compatibility score + manages swap escrow state</span>
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => handleOpenSwapStudio(listings[0])}
                      className="px-4 py-2 bg-[#542747] hover:bg-[#A94F2C] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#E58B51]" />
                      <span>Open SmartSwap Studio</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-[#E9C7B7] shadow-sm">
                  <div className="text-xs font-bold text-[#542747] mb-2">Escrow & Settlement Engine:</div>
                  <div className="bg-[#FFF5EB] p-3 rounded-lg text-xs space-y-1 font-mono text-[#38302F]">
                    <div><strong>States:</strong> PROPOSED &gt; ACCEPTED &gt; ESCROW_LOCKED &gt; COMPLETED</div>
                    <div><strong>Stripe Gateway:</strong> Card Tokenization & Payment Intent Verified</div>
                    <div><strong>Cancellation:</strong> 2-Hour Grace Period & Instant Refund Flow</div>
                  </div>
                </div>
              </div>
            )}

            {activeAiTab === 'coach' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">Garment Care & Longevity</span>
                  <h3 className="text-xl font-bold text-[#542747]">AI Circular Fashion & Garment Care Coach</h3>
                  <p className="text-xs sm:text-sm text-[#38302F]/80">
                    Ask how to remove coffee stains, patch frayed denim seams, or upcycle old college tees with fabric safety cautions.
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-[#E9C7B7] shadow-sm">
                  <div className="text-xs font-bold text-[#542747] mb-2">Care Coach Assistant Example:</div>
                  <div className="bg-[#FFF5EB] p-3 rounded-lg text-xs space-y-1 font-mono text-[#38302F]">
                    <div><strong>Prompt:</strong> "How do I remove ink stains from cotton?"</div>
                    <div><strong>AI Advice:</strong> "Dab with isopropyl alcohol; do not rub vigorously."</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Member 2: AI Visual & Natural-Language Search */}
      <AiSearchPanel
        search={aiSearch}
        wishlist={wishlist}
        onToggleSave={(listing) => toggleWishlist(listing.id, listing.title)}
        onBuy={withCard(buyCard)}
        onSwap={withCard(swapCard)}
        onOutfit={withCard(outfitCard)}
        onRefine={refineWithFilters}
      />

      {/* Member 2: Personalized Fashion Discovery Feed */}
      <DiscoveryFeed
        key={shopper ?? 'signed-out'}
        feed={feed}
        wishlist={wishlist}
        shopperName={shopper ? currentUser.name : null}
        onToggleSave={(listing) => toggleWishlist(listing.id, listing.title)}
        onBuy={withCard(buyCard)}
        onSwap={withCard(swapCard)}
        onOutfit={withCard(outfitCard)}
        onSignIn={openSignIn}
      />

      {/* 5. FEATURED MARKETPLACE LISTINGS */}
      <section id="listings-grid" className="scroll-mt-28 py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs font-bold text-[#A94F2C] uppercase tracking-wider">
              {activeMode === 'all' ? 'Featured Collection' : `Mode Filter: ${activeMode.toUpperCase()}`}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#542747] mt-1">
              Curated Pre-Owned Garments
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#38302F]/70 font-medium">Showing {filteredListings.length} circular items</span>
          </div>
        </div>

        {/* Member 2: Advanced Multi-Filter Search */}
        <MarketplaceFilterPanel
          search={marketplaceSearch}
          keyword={searchQuery}
          onKeywordChange={setSearchQuery}
          mode={activeMode}
          onModeChange={setActiveMode}
          onClearAll={clearMarketplaceFilters}
        />

        {/* Listings Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredListings.map((item) => {
            const listingId = marketplaceSearch.backendIdFor(item);
            const isSaved = wishlist.isSaved(listingId);
            return (
            <div
              key={item.id}
              className="group bg-white rounded-2xl overflow-hidden border border-[#E9C7B7] shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col"
            >
              {/* Product Image & Badges */}
              <div className="relative aspect-4/5 bg-[#FFF5EB] overflow-hidden">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {/* Condition & Status Badges */}
                <div className="absolute top-3 left-3 flex flex-col gap-1 items-start">
                  <span className="bg-[#542747] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xs">
                    {item.condition}
                  </span>
                  {item.status === 'RESERVED' && (
                    <span className="bg-amber-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                      <Lock className="w-3 h-3" /> In Escrow
                    </span>
                  )}
                  {(item.status === 'SOLD' || item.status === 'RENTED') && (
                    <span className="bg-purple-800 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                      {item.status}
                    </span>
                  )}
                  {marketplaceSearch.provenance.get(item.id) === 'local-only' && (
                    <span className="bg-white/95 text-amber-800 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md" title="Exists only in this browser session; not confirmed on the server">
                      Local only
                    </span>
                  )}
                </div>

                {/* Wishlist Heart Button */}
                <button
                  onClick={() => toggleWishlist(listingId, item.title)}
                  disabled={wishlist.isPending(listingId)}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-[#542747] hover:text-[#A94F2C] transition-colors shadow-xs"
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#A94F2C] text-[#A94F2C]' : ''}`} />
                </button>

                {/* Environmental Impact Tag */}
                <div className="absolute bottom-3 left-3 right-3">
                  <div className="bg-[#FFF5EB]/95 backdrop-blur-xs border border-[#E9C7B7] rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#542747] flex items-center justify-between">
                    <span className="flex items-center gap-1 text-emerald-700">
                      <Droplets className="w-3.5 h-3.5 text-emerald-600" /> Saves {item.waterSaved}L Water
                    </span>
                    <span className="text-[#A94F2C]">-{item.carbonSaved}kg CO₂</span>
                  </div>
                </div>
              </div>

              {/* Card Details */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#38302F]/60">
                    <span>{item.brand}</span>
                    <span className="font-bold text-[#542747] bg-[#E9C7B7]/40 px-2 py-0.5 rounded">Size {item.size}</span>
                  </div>
                  <h3 className="font-bold text-sm text-[#542747] mt-1 line-clamp-1 group-hover:text-[#A94F2C] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-[#38302F]/70 mt-1">
                    Seller: <span className="font-semibold text-[#542747]">{item.seller}</span>
                    {item.sellerId && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setMember4View({ tab: 'reviews', sellerId: item.sellerId }); }}
                        className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-[#E9C7B7]/50 px-2 py-0.5 text-[10px] font-bold text-[#542747] hover:bg-[#E58B51] hover:text-white"
                        title="See this seller's verified reviews"
                      >
                        ★ Trust
                      </button>
                    )}
                  </p>
                </div>

                {/* Defect Disclosure Teaser + Buyer Inspection Trigger */}
                <div className="bg-[#FFF5EB] p-2.5 rounded-lg border border-[#E9C7B7]/60 text-[11px] text-[#38302F]/80 space-y-1.5">
                  <div>
                    <span className="font-bold text-[#A94F2C]">Disclosure: </span>
                    {item.defectNote}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] font-semibold text-[#38302F]/60">
                      {Array.isArray(item.defects) && item.defects.length > 0
                        ? `${item.defects.length} defect${item.defects.length > 1 ? 's' : ''} logged`
                        : 'No defects logged'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectionItem(item)}
                      className="text-[10px] font-extrabold text-[#542747] hover:text-[#A94F2C] underline underline-offset-2"
                    >
                      Inspect Condition
                    </button>
                  </div>
                </div>

                {/* Pricing / Mode Badges */}
                <div className="pt-2 border-t border-[#E9C7B7]/60 flex items-center justify-between">
                  <div>
                    <div className="text-base font-black text-[#542747]">{item.price}</div>
                    <div className="text-[10px] text-[#38302F]/50 line-through">Orig {item.originalPrice}</div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-bold text-[#A94F2C] flex items-center gap-1 justify-end">
                      <RefreshCw className="w-3 h-3 text-[#E58B51]" /> {item.swapCredits} Credits
                    </div>
                    {item.rentPrice && (
                      <div className="text-[10px] font-semibold text-[#38302F]/70">
                        Rent: {item.rentPrice}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action - Prevents transacting unavailable items, otherwise provides Buy with Stripe & AI SmartSwap */}
                {item.status === 'RESERVED' ? (
                  <button
                    disabled
                    className="w-full py-2 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed opacity-90"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-700" />
                    <span>Locked in Escrow (Unavailable)</span>
                  </button>
                ) : (item.status === 'SOLD' || item.status === 'RENTED') ? (
                  <button
                    disabled
                    className="w-full py-2 bg-gray-200 text-gray-600 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <span>{item.status === 'SOLD' ? 'Sold Out' : 'Currently Rented Out'}</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => buyCard(item)}
                      className="py-2 px-2 bg-[#542747] hover:bg-[#A94F2C] text-white rounded-lg font-bold text-[11px] transition-colors flex items-center justify-center gap-1 shadow-2xs"
                      title="Pay with Stripe Card or Swap Credits"
                    >
                      <CreditCard className="w-3 h-3 text-[#E58B51]" />
                      <span>Buy (Stripe)</span>
                    </button>

                    <button
                      onClick={() => swapCard(item)}
                      className="py-2 px-2 bg-white hover:bg-[#E9C7B7]/40 text-[#542747] border border-[#E9C7B7] rounded-lg font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                      title="Trade with AI Compatibility Matchmaker"
                    >
                      <RefreshCw className="w-3 h-3 text-[#A94F2C]" />
                      <span>AI SmartSwap</span>
                    </button>

                    {(item.rentPrice || item.modes?.includes('rent')) && (
                      <button
                        type="button"
                        onClick={() => handleOpenRental(item)}
                        className="col-span-2 py-1.5 px-2 bg-[#38302F] hover:bg-[#542747] text-white rounded-lg font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        title="Check rental calendar availability & deposit"
                      >
                        <Calendar className="w-3 h-3 text-[#E58B51]" />
                        <span>Rent Dates ({item.rentPrice || 'Check Rate'})</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Member 2: add this garment to an outfit / lookbook */}
                <button
                  type="button"
                  onClick={() => outfitCard(item)}
                  className="w-full py-1.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 text-[#542747] border border-[#E9C7B7] rounded-lg font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                >
                  <Layers className="w-3 h-3 text-[#A94F2C]" />
                  <span>Add to Outfit</span>
                </button>
              </div>
            </div>
            );
          })}
        </div>
      </section>

      {/* 6. INTERACTIVE SUSTAINABILITY IMPACT CALCULATOR */}
      <section className="py-14 bg-[#542747] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-6 space-y-4">
              <span className="text-xs font-bold text-[#E58B51] uppercase tracking-wider">
                Circularity Impact Metrics
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-[#FFF5EB]">
                Calculate Your Circular Wardrobe Impact
              </h2>
              <p className="text-sm text-[#E9C7B7] leading-relaxed">
                Every garment purchased second-hand, swapped, or rented prevents virgin cotton cultivation, chemical dyeing runoff, and unnecessary textile waste.
              </p>

              {/* Interactive Slider */}
              <div className="bg-[#38302F] p-5 rounded-2xl border border-[#E58B51]/30 space-y-3 mt-4">
                <div className="flex justify-between items-center text-sm font-bold">
                  <span>Pre-Owned Garments Rescued:</span>
                  <span className="text-2xl text-[#E58B51]">{itemsReused} Items</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="15"
                  value={itemsReused}
                  onChange={(e) => setItemsReused(parseInt(e.target.value))}
                  className="w-full accent-[#E58B51] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#E9C7B7]/70 font-semibold">
                  <span>1 Item (Single Swap)</span>
                  <span>7 Items (Semester Wardrobe)</span>
                  <span>15 Items (Full Year Circular)</span>
                </div>
              </div>
            </div>

            {/* Impact Metric Outputs */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#38302F]/80 p-5 rounded-2xl border border-[#E9C7B7]/20 text-center space-y-1">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#E58B51]/20 flex items-center justify-center text-[#E58B51]">
                  <Droplets className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-[#FFF5EB]">
                  {(itemsReused * 2700).toLocaleString()}L
                </div>
                <div className="text-xs text-[#E9C7B7] font-semibold">Drinking Water Saved</div>
                <div className="text-[10px] text-white/50">≈ {Math.round(itemsReused * 2700 / 250)} days of hydration</div>
              </div>

              <div className="bg-[#38302F]/80 p-5 rounded-2xl border border-[#E9C7B7]/20 text-center space-y-1">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#A94F2C]/30 flex items-center justify-center text-[#A94F2C]">
                  <Wind className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-[#FFF5EB]">
                  {(itemsReused * 3.8).toFixed(1)} kg
                </div>
                <div className="text-xs text-[#E9C7B7] font-semibold">CO₂ Emissions Avoided</div>
                <div className="text-[10px] text-white/50">Industrial dyeing reduction</div>
              </div>

              <div className="bg-[#38302F]/80 p-5 rounded-2xl border border-[#E9C7B7]/20 text-center space-y-1">
                <div className="w-10 h-10 mx-auto rounded-full bg-[#E9C7B7]/20 flex items-center justify-center text-[#E9C7B7]">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-[#FFF5EB]">
                  {(itemsReused * 0.85).toFixed(1)} kg
                </div>
                <div className="text-xs text-[#E9C7B7] font-semibold">Textile Waste Diverted</div>
                <div className="text-[10px] text-white/50">Diverted from city landfills</div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="mt-auto bg-[#38302F] text-[#FFF5EB] border-t border-[#E9C7B7]/20 pt-12 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            
            {/* Brand column */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#542747] flex items-center justify-center text-[#E58B51]">
                  <Leaf className="w-4 h-4" />
                </div>
                <span className="text-xl font-black tracking-tight text-[#FFF5EB]">Re<span className="text-[#A94F2C]">Wear</span></span>
              </div>
              <p className="text-xs text-[#E9C7B7]/70 leading-relaxed">
                Circular fashion platform built for university campuses. Buy, sell, swap with credit points, and rent conscious clothing.
              </p>
            </div>

            {/* Marketplace & Hub */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E58B51] uppercase tracking-wider">Marketplace & Hub</div>
              <ul className="text-xs text-[#E9C7B7]/80 space-y-1">
                <li>• Buy Pre-Owned Campus Clothing</li>
                <li>• SmartSwap Algorithmic Exchange</li>
                <li>• Occasion & Formal Rentals</li>
                <li>• Campus Drop-off & Pickups</li>
              </ul>
            </div>

            {/* Trust & Safety */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E58B51] uppercase tracking-wider">Trust & Safety</div>
              <ul className="text-xs text-[#E9C7B7]/80 space-y-1">
                <li>• Stripe Verified Payment Processing</li>
                <li>• SmartSwap Escrow Security</li>
                <li>• 2-Hour Order Cancellation Window</li>
                <li>• Quality & Authenticity Standards</li>
              </ul>
            </div>

            {/* About & Community */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#E58B51] uppercase tracking-wider">About ReWear</div>
              <p className="text-xs text-[#E9C7B7]/80 leading-relaxed">
                Empowering university students to build sustainable, circular wardrobes while drastically cutting textile waste and water footprints across campuses.
              </p>
            </div>

          </div>

          <div className="pt-6 border-t border-[#E9C7B7]/10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#E9C7B7]/50 gap-2">
            <div>© 2026 ReWear Inc. • Sustainable Campus Circular Fashion Marketplace</div>
            <div>Stripe Verified • Escrow Protected • Carbon Conscious</div>
          </div>
        </div>
      </footer>

      {/* 8. CHECKOUT & STRIPE PAYMENT MODAL */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        item={checkoutItem}
        currentUser={currentUser}
        onOrderSuccess={handleOrderSuccess}
        onOrderCancelled={(orderId) =>
          setOrdersList(prev =>
            prev.map(ord =>
              ord.id === orderId
                ? {
                    ...ord,
                    orderStatus: 'CANCELLED',
                    paymentStatus: ord.paymentStatus === 'PAID' ? 'REFUNDED' : 'PENDING',
                  }
                : ord,
            ),
          )
        }
        onTrackOrder={(draft) => {
          setIsCheckoutOpen(false);
          handleOpenTracking(draft);
        }}
      />

      {/* 9. AI SMARTSWAP STUDIO & ESCROW MODAL */}
      <SmartSwapStudioModal
        isOpen={isSwapStudioOpen}
        onClose={() => setIsSwapStudioOpen(false)}
        targetItem={swapTargetItem}
        listings={listings}
        currentUser={currentUser}
        onArrangeDelivery={(draft) => {
          setIsSwapStudioOpen(false);
          handleOpenTracking(draft);
        }}
      />

      {/* 10. ORDER HISTORY & STRIPE RECEIPTS MODAL */}
      <OrderHistoryModal
        isOpen={isOrderHistoryOpen}
        onClose={() => setIsOrderHistoryOpen(false)}
        orders={ordersList}
        onCancelOrder={handleCancelOrder}
        onTrackOrder={(order) => {
          setIsOrderHistoryOpen(false);
          handleOpenTracking({
            referenceType: 'ORDER',
            referenceId: order.orderNumber,
            itemTitle: order.itemTitle,
            recipientName: order.deliveryAddress?.fullName,
            recipientLocation: `${order.deliveryAddress?.campus || ''}, ${order.deliveryAddress?.hallOrBuilding || ''}`.trim(),
          });
        }}
        onDisputeOrder={(order) => {
          setIsOrderHistoryOpen(false);
          handleOpenDispute({
            referenceType: 'ORDER',
            referenceId: order.orderNumber,
            itemTitle: order.itemTitle,
            transactionAmountBDT: order.totalAmount,
            againstPartyName: 'Seller',
            category: 'CONDITION_MISMATCH',
          });
        }}
      />

      {/* 10b. RENTAL BOOKING & DEPOSIT MANAGEMENT MODAL */}
      <RentalBookingModal
        isOpen={isRentalOpen}
        onClose={() => setIsRentalOpen(false)}
        item={rentalItem}
        currentUser={currentUser}
        onScheduleReturn={(draft) => {
          setIsRentalOpen(false);
          handleOpenTracking(draft);
        }}
        onReportDispute={(draft) => {
          setIsRentalOpen(false);
          handleOpenDispute(draft);
        }}
      />

      {/* 10c. DELIVERY, PICKUP & RETURN TRACKING MODAL */}
      <TrackingModal
        isOpen={isTrackingOpen}
        onClose={() => setIsTrackingOpen(false)}
        initialDraft={trackingDraft}
        currentUser={currentUser}
      />

      {/* 10d. TRANSACTION PROTECTION & DISPUTE RESOLUTION MODAL */}
      <DisputeCenterModal
        isOpen={isDisputeOpen}
        onClose={() => setIsDisputeOpen(false)}
        initialDraft={disputeDraft}
        currentUser={currentUser}
      />

      {/* 11. SELLER STUDIO & AI COPILOT / INVENTORY / PRICE ADVISOR / ANALYTICS MODAL */}
      <SellerStudioModal
        isOpen={isSellerStudioOpen}
        onClose={() => setIsSellerStudioOpen(false)}
        currentUser={currentUser}
        listings={listings}
        onListingCreated={handleListingCreated}
        onListingUpdated={handleListingUpdated}
        onListingDeleted={handleListingDeleted}
        onListingPriceChange={handleListingPriceChange}
        backendIdFor={marketplaceSearch.backendIdFor}
        initialTab={sellerStudioTab}
      />

      {/* 11b. BUYER CONDITION & DEFECT INSPECTION MODAL */}
      <ConditionInspectionModal
        isOpen={Boolean(inspectionItem)}
        onClose={() => setInspectionItem(null)}
        item={inspectionItem}
        onBuy={(target) => handleOpenCheckout(target)}
        onSwap={(target) => handleOpenSwapStudio(target)}
        onRent={(target) => handleOpenRental(target)}
      />

      {/* Member 2: Wishlist & alerts window, and messages */}
      {wishlistTab && shopper && (
        <WishlistModal
          wishlist={wishlist}
          initialTab={wishlistTab}
          onClose={closeWishlist}
          onBuy={withCard(buyCard)}
          onSwap={withCard(swapCard)}
          onOutfit={withCard(outfitCard)}
          onNotice={showNotice}
        />
      )}
      <NoticeToast notice={notice} onClose={closeNotice} />

      {/* 12. AUTHENTICATION & LOGIN MODAL */}
      {isAuthOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-[#FFF5EB] w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-[#E9C7B7] relative">
            
            {/* Close Button */}
            <button
              onClick={() => setIsAuthOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-[#E9C7B7]/60 text-[#542747] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="text-center mb-6">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#542747] flex items-center justify-center text-[#E58B51] shadow-md mb-3">
                <Leaf className="w-6 h-6" />
              </div>
              <h3 className="text-2xl font-black text-[#542747]">
                {authMode === 'login' ? 'Welcome Back to ReWear' : 'Join the Circular Movement'}
              </h3>
              <p className="text-xs text-[#38302F]/70 mt-1">
                Sign in with your university email to buy, swap, rent, and manage your wardrobe.
              </p>
            </div>

            {/* Quick Access Accounts */}
            <div className="mb-5 bg-white p-3.5 rounded-2xl border border-[#E9C7B7] space-y-2">
              <div className="text-[11px] font-bold text-[#A94F2C] uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Quick Access Accounts:</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('student', 'buyer@bracu.ac.bd')}
                  className="py-2 px-2.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 border border-[#E9C7B7] rounded-lg text-xs font-bold text-[#542747] text-left transition-colors"
                >
                  Student Buyer & Swapper
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('seller', 'seller.wardrobe@du.ac.bd')}
                  className="py-2 px-2.5 bg-[#FFF5EB] hover:bg-[#E9C7B7]/50 border border-[#E9C7B7] rounded-lg text-xs font-bold text-[#A94F2C] text-left transition-colors"
                >
                  Campus Fashion Curator
                </button>
              </div>
            </div>

            {/* Role Switcher */}
            <div className="flex rounded-xl bg-[#E9C7B7]/40 p-1 mb-5">
              <button
                type="button"
                onClick={() => setUserRole('student')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  userRole === 'student' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
                }`}
              >
                Student / Buyer
              </button>
              <button
                type="button"
                onClick={() => setUserRole('seller')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  userRole === 'seller' ? 'bg-[#542747] text-white shadow-xs' : 'text-[#38302F]'
                }`}
              >
                Fashion Curator / Seller
              </button>
            </div>

            {/* Main Form */}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                  {authError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-[#542747] mb-1">
                  University Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. yourname@g.bracu.ac.bd"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9C7B7] text-xs sm:text-sm text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                />
                <span className="text-[10px] text-[#A94F2C] font-medium mt-1 block">
                  * .edu / .ac.bd emails receive 50 instant bonus Swap Credits.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#542747] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E9C7B7] text-xs sm:text-sm text-[#38302F] focus:outline-none focus:ring-2 focus:ring-[#A94F2C]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#A94F2C] hover:bg-[#8c3e20] text-white font-bold text-sm shadow-md transition-colors"
              >
                {authMode === 'login' ? 'Sign In to ReWear' : 'Create Student Account'}
              </button>
            </form>

            {/* Toggle Mode */}
            <div className="mt-5 text-center text-xs text-[#38302F]/70">
              {authMode === 'login' ? (
                <>
                  Don't have an account?{' '}
                  <button
                    onClick={() => setAuthMode('signup')}
                    className="font-bold text-[#542747] underline hover:text-[#A94F2C]"
                  >
                    Join with University ID
                  </button>
                </>
              ) : (
                <>
                  Already registered?{' '}
                  <button
                    onClick={() => setAuthMode('login')}
                    className="font-bold text-[#542747] underline hover:text-[#A94F2C]"
                  >
                    Log In
                  </button>
                </>
              )}
              <div className="mt-3 pt-3 border-t border-[#E9C7B7]/60">
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(false)}
                  className="text-[11px] font-semibold text-[#38302F]/70 hover:text-[#542747] underline"
                >
                  Continue browsing as Guest
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
