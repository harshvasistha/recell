import { useAdminAccess } from './lib/adminAccess';
import { signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { useSellModelPhotos } from './lib/sellModelPhotos';
import { PayuReturn } from './components/PayuReturn';
import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { parseRouteFromLocation, syncUrlWithRoute, buildRouteUrl } from './utils/routing';
import {
  DEFAULT_PRICING_RULES
} from './data/initialData';
import {
  CatalogProduct,
  BuyQuoteRequest,
  Order,
  RepairJob,
  PricingRules,
  ReturnRequest,
  WarrantyClaim
} from './types';
import { Header, TabType } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { SellPhoneWizard } from './components/SellPhoneWizard';
import { Storefront } from './components/Storefront';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CheckoutModal } from './components/CheckoutModal';
import { AgentFieldView } from './components/AgentFieldView';
import { AdminDashboard } from './components/AdminDashboard';
import { TrackOrderAndWarranty } from './components/TrackOrderAndWarranty';
import { CapacitorAppWrapper } from './components/CapacitorAppWrapper';
import { AboutUs } from './components/Pages/AboutUs';
import { HowItWorks } from './components/Pages/HowItWorks';
import { DoorstepRepair } from './components/Pages/DoorstepRepair';
import { EWasteRecycle } from './components/Pages/EWasteRecycle';
import { ContactUs } from './components/Pages/ContactUs';
import { OpenBoxMobiles } from './components/Pages/OpenBoxMobiles';
import { ProductDetailsPage } from './components/Pages/ProductDetailsPage';
import { AuthModal } from './components/AuthModal';
import { ProfilePage } from './components/Pages/ProfilePage';
import {
  saveSellRequestToDB,
  getUserProfile,
  fetchCatalogFromDB,
  saveCatalogToDB,
  watchCatalog,
  resolveUserProfile,
  fetchOrdersFromDB,
  fetchSellRequestsFromDB,
  fetchRepairBookingsFromDB,
  saveRepairBookingToDB,
  fetchReturnRequestsFromDB,
  saveReturnRequestToDB,
  fetchWarrantyClaimsFromDB,
  saveWarrantyClaimToDB,
  touchPresence
} from './lib/dbService';
import { isEmailSignInLink, completeEmailSignIn, getPendingEmailAuth, clearPendingEmailAuth, PendingEmailAuth } from './lib/emailLinkAuth';
import { MegaMenu } from './components/MegaMenu';
import { LegalModal } from './components/Legal/LegalModal';
import { WhatsAppChatWidget } from './components/WhatsAppChatWidget';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PRODUCT_IMAGE_FALLBACK } from './utils/productImageFallback';
import { RecellLogo } from './components/RecellLogo';
import { MAJOR_MOBILE_BRANDS } from './data/brandsData';
import { ShoppingBag, X, Trash2, ArrowRight, ShieldCheck, MapPin, Smartphone, Wrench, Leaf, PhoneCall } from 'lucide-react';

export default function App() {
  const initialRoute = parseRouteFromLocation();
  const [currentTab, setCurrentTab] = useState<TabType>(initialRoute.tab);
  const [isAppFrame, setIsAppFrame] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>(initialRoute.searchQuery || '');
  const [currentProductId, setCurrentProductId] = useState<string | undefined>(initialRoute.productId);

  const access = useAdminAccess();
  const sellModels = useSellModelPhotos();
  // User & Auth State
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [profileUser, setUser] = useState<{ uid?: string; name: string; phone: string; role: string; email?: string; pincode?: string; address?: string; photoURL?: string } | null>(null);
  const currentProfile = profileUser?.uid === access.user?.uid ? profileUser : null;
  const user = access.user ? {
    name: currentProfile?.name || access.user.displayName || 'Customer',
    phone: currentProfile?.phone || access.user.phoneNumber || '',
    email: currentProfile?.email || access.user.email || undefined,
    address: currentProfile?.address,
    photoURL: currentProfile?.photoURL,
    pincode: currentProfile?.pincode,
    role: access.admin ? 'admin' : 'customer'
  } : null;

  useEffect(() => {
    if (user) {
      localStorage.setItem('recellUser', JSON.stringify(user));
    } else {
      localStorage.removeItem('recellUser');
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    setUser(null);
    if (access.user) {
      getUserProfile(access.user.uid).then(profile => {
        if (!cancelled && profile) setUser(profile);
      });
    }
    return () => { cancelled = true; };
  }, [access.user?.uid]);

  // Completes the email-link (passwordless) sign-in flow: clicking the link
  // Firebase emailed reloads the app on whatever page the user originally
  // signed up/in from (see emailLinkAuth.ts's actionCodeSettings.url) with
  // Firebase's own sign-in params attached. This runs once on mount,
  // finishes the login the same way AuthModal's phone-OTP flow does, then
  // strips only those params back off - keeping the actual path intact, so
  // the user lands back on the same page instead of always being bounced
  // home.
  const [emailAuthError, setEmailAuthError] = useState('');
  // Set only when the sign-in link was opened somewhere with no local
  // record of which email it's for (e.g. a different browser/device, or a
  // mobile mail app that opens links in its own in-app browser). Firebase's
  // own guidance is to just re-ask for the email - this used to do that via
  // a blocking window.prompt(), which several mobile in-app/WebView
  // browsers silently no-op (the prompt never appears and the call returns
  // null), making the whole signup look broken with no visible error. An
  // in-page form works everywhere a normal <input> works.
  const [pendingEmailConfirm, setPendingEmailConfirm] = useState(false);
  const [confirmEmailInput, setConfirmEmailInput] = useState('');
  const [isConfirmingEmail, setIsConfirmingEmail] = useState(false);

  const completeEmailLinkSignIn = async (emailToUse: string, pending: PendingEmailAuth | null) => {
    try {
      await completeEmailSignIn(emailToUse, window.location.href);
      const displayName = pending?.fullName?.trim() || emailToUse.split('@')[0];
      const profile = await resolveUserProfile(emailToUse, pending?.isNewSignup ?? false, {
        uid: emailToUse,
        name: displayName,
        phone: '',
        email: emailToUse,
        pincode: pending?.pincode?.trim() || '250101'
      });
      setUser({
        uid: auth.currentUser?.uid,
        name: profile.name,
        phone: profile.phone,
        role: profile.role,
        email: profile.email,
        pincode: profile.pincode,
        address: profile.address,
        photoURL: profile.photoURL
      });
      clearPendingEmailAuth();
      setPendingEmailConfirm(false);
    } catch (err: any) {
      setEmailAuthError(
        err?.code === 'auth/invalid-action-code' || err?.code === 'auth/expired-action-code'
          ? 'This sign-in link has expired or was already used. Please request a new one.'
          : err?.code === 'auth/invalid-email'
          ? 'That email doesn’t match this sign-in link. Please re-check and try again.'
          : (err?.message || 'Could not complete email sign-in. Please try again.')
      );
      setPendingEmailConfirm(false);
    } finally {
      setIsConfirmingEmail(false);
      // Strip Firebase's oobCode/apiKey/mode query params regardless of
      // outcome, but keep the current path - so a reload doesn't try to
      // replay the same (now spent) link again, without also bouncing the
      // user's URL back to home.
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  useEffect(() => {
    // Profile linking must preserve the current UID, not sign into another account.
    if (new URLSearchParams(window.location.search).get('linkAccountEmail') === '1') return;
    if (!isEmailSignInLink(window.location.href)) return;

    const pending = getPendingEmailAuth();
    if (pending?.email) {
      completeEmailLinkSignIn(pending.email, pending);
    } else {
      setPendingEmailConfirm(true);
    }
    // Deliberately runs once on mount only - this is a one-time landing
    // action for whatever URL the page happened to load with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Modals
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState<boolean>(false);
  const [isLegalOpen, setIsLegalOpen] = useState<boolean>(!!initialRoute.legalTab);
  const [legalTab, setLegalTab] = useState<'privacy' | 'terms' | 'warranty' | 'returns'>(initialRoute.legalTab || 'privacy');

  // Sync window URL when tab, searchQuery, or legalTab changes
  
  useEffect(() => {
    const handleAdminNav = () => setCurrentTab('admin');
    const handleHomeNav = () => setCurrentTab('landing');
    document.addEventListener('NAVIGATE_ADMIN', handleAdminNav);
    document.addEventListener('NAVIGATE_HOME', handleHomeNav);
    return () => {
      document.removeEventListener('NAVIGATE_ADMIN', handleAdminNav);
      document.removeEventListener('NAVIGATE_HOME', handleHomeNav);
    };
  }, []);

  useEffect(() => {
    syncUrlWithRoute(currentTab, searchQuery, isLegalOpen ? legalTab : undefined, currentProductId);
    window.scrollTo(0, 0);
  }, [currentTab, searchQuery, isLegalOpen, legalTab, currentProductId]);

  // Wait for Firebase to restore its session before deciding this route needs login.
  useEffect(() => {
    if (currentTab === 'profile' && access.ready && !access.user) {
      setIsAuthOpen(true);
    }
  }, [currentTab, access.ready, access.user?.uid]);

  // Listen to hash and popstate changes (e.g. browser Back/Forward or new tab navigation)
  useEffect(() => {
    const handleRouteChanged = () => {
      const route = parseRouteFromLocation();
      setCurrentTab(route.tab);
      if (route.searchQuery !== undefined) {
        setSearchQuery(route.searchQuery);
      }
      if (route.productId !== undefined) {
        setCurrentProductId(route.productId);
      } else {
        setCurrentProductId(undefined);
      }
      if (route.legalTab) {
        setLegalTab(route.legalTab);
        setIsLegalOpen(true);
      }
    };

    window.addEventListener('hashchange', handleRouteChanged);
    window.addEventListener('popstate', handleRouteChanged);
    return () => {
      window.removeEventListener('hashchange', handleRouteChanged);
      window.removeEventListener('popstate', handleRouteChanged);
    };
  }, []);

  // App Master Data State
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  // Public stock is shown only after the server catalog has loaded.
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const catalogRef = useRef(catalog);
  const catalogWrites = useRef(Promise.resolve());
  const [catalogSaveError, setCatalogSaveError] = useState(false);
  useEffect(() => { catalogRef.current = catalog; }, [catalog]);
  useEffect(() => watchCatalog(products => {
    catalogRef.current = products;
    setCatalog(products);
    setCatalogLoaded(true);
  }, () => { setCatalogSaveError(true); setCatalogLoaded(false); }), []);
  useEffect(() => {
    if (catalogLoaded) localStorage.setItem('recellCatalog', JSON.stringify(catalog));
  }, [catalog, catalogLoaded]);
  const updateCatalog: React.Dispatch<React.SetStateAction<CatalogProduct[]>> = update => {
    if (!catalogLoaded) { setCatalogSaveError(true); return; }
    const before = catalogRef.current;
    const next = typeof update === 'function' ? update(before) : update;
    catalogRef.current = next;
    setCatalog(next);
    // Persistence is explicit, not an effect on server snapshots. A listener
    // update must never write an old catalog back over a completed sale.
    catalogWrites.current = catalogWrites.current.then(async () => {
      const saved = await saveCatalogToDB(next, before);
      setCatalogSaveError(!saved);
      if (!saved) {
        const latest = await fetchCatalogFromDB();
        if (latest.status === 'ok') { catalogRef.current = latest.products; setCatalog(latest.products); }
      }
    });
  };
  const availableCatalog = catalogLoaded ? catalog.filter(product => product.inStock && product.stockCount > 0) : [];

  const [buyRequests, setBuyRequests] = useState<BuyQuoteRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [repairJobs, setRepairJobs] = useState<RepairJob[]>([]);
  const [pricingRules, setPricingRules] = useState<PricingRules>(DEFAULT_PRICING_RULES);
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>([]);
  const [warrantyClaims, setWarrantyClaims] = useState<WarrantyClaim[]>([]);

  useEffect(() => {
    let cancelled = false;
    setOrders([]); setBuyRequests([]); setRepairJobs([]); setReturnRequests([]); setWarrantyClaims([]);
    if (access.ready && access.user) {
      fetchOrdersFromDB(access.admin).then(data => { if (!cancelled) setOrders(data); });
      fetchSellRequestsFromDB(access.admin).then(data => { if (!cancelled) setBuyRequests(data); });
      fetchRepairBookingsFromDB(access.admin).then(data => { if (!cancelled) setRepairJobs(data); });
      fetchReturnRequestsFromDB(access.admin).then(data => { if (!cancelled) setReturnRequests(data); });
      fetchWarrantyClaimsFromDB(access.admin).then(data => { if (!cancelled) setWarrantyClaims(data); });
    }
    return () => { cancelled = true; };
  }, [access.ready, access.user?.uid, access.admin]);

  // Live "active visitors" heartbeat - one lightweight write roughly every
  // 45s per open tab, keyed by a sessionId persisted in sessionStorage so
  // repeated heartbeats update the same doc instead of creating a new one
  // each time. The Admin Dashboard polls the resulting presence collection
  // to show an approximate live visitor count.
  useEffect(() => {
    let sessionId = sessionStorage.getItem('recellSessionId');
    if (!sessionId) {
      sessionId = `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('recellSessionId', sessionId);
    }
    touchPresence(sessionId);
    const interval = setInterval(() => touchPresence(sessionId as string), 45000);
    return () => clearInterval(interval);
  }, []);

  // Cart State
  const [cart, setCart] = useState<CatalogProduct[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<CatalogProduct[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);

  // Open Legal Policy Helper
  const openLegalModal = (tab: 'privacy' | 'terms' | 'warranty' | 'returns' = 'privacy') => {
    setLegalTab(tab);
    setIsLegalOpen(true);
  };

  // Select Brand from MegaMenu or Landing Page
  const handleSelectProduct = (product: CatalogProduct) => {
    setCurrentTab('product');
    setCurrentProductId(product.id);
  };

  const handleSelectBrand = (brandName: string) => {
    setSearchQuery(brandName);
    setCurrentTab('buy');
  };

  // Cart operations
  const handleAddToCart = (product: CatalogProduct) => {
    if (!product.inStock || product.stockCount < 1) return;
    if (!cart.some(item => item.id === product.id)) {
      setCart([...cart, product]);
    }
    setIsCartOpen(true);
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const handleQuickBuy = (product: CatalogProduct) => {
    // Checkout writes an order document, which Firestore rules only allow
    // for a signed-in user (see firestore.rules: orders/create requires
    // isSignedIn()). Prompt login first instead of letting the customer
    // hit a silent "could not create your order" failure at payment time.
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    if (!product.inStock || product.stockCount < 1) return;
    setCheckoutItems([product]);
    setIsCheckoutOpen(true);
  };

  const handleCartCheckout = () => {
    if (!user) {
      setIsCartOpen(false);
      setIsAuthOpen(true);
      return;
    }
    const available = cart.filter(item => availableCatalog.some(p => p.id === item.id));
    setCart(available);
    if (!available.length) return;
    setCheckoutItems(available);
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  // Handlers for data updates
  const handleNewBuyRequest = async (req: BuyQuoteRequest): Promise<boolean> => {
    // Firestore rules require a signed-in user to create a sell_requests
    // doc - SellPhoneWizard now enforces that before ever calling this,
    // but this only updates the visible (local + Admin Dashboard) list
    // once the database write is actually confirmed, instead of always
    // showing the request as booked even when the save silently failed.
    const success = await saveSellRequestToDB(req);
    if (success) {
      setBuyRequests([req, ...buyRequests]);
    }
    return success;
  };

  const handleUpdateBuyRequest = (updatedReq: BuyQuoteRequest, sendToRepair: boolean) => {
    setBuyRequests(buyRequests.map(r => r.id === updatedReq.id ? updatedReq : r));

    if (sendToRepair) {
      const newJob: RepairJob = {
        id: `REP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        source: 'Buy Request',
        referenceId: updatedReq.id,
        deviceName: updatedReq.modelName,
        serialImei: `35${Math.floor(1000000000000 + Math.random() * 900000000000)}`,
        defectSummary: updatedReq.agentNotes || 'Physical inspection refurbishment required',
        technician: 'Ramesh Tech (L2 Specialist)',
        status: 'Booked',
        estimatedCost: 1500,
        sparePartsUsed: ['General Cleaning & Refurbishment Module'],
        createdDate: new Date().toISOString().split('T')[0],
        qcChecklist: {
          displayOk: true,
          touchOk: true,
          batteryOk: true,
          cameraOk: true,
          chargingOk: true,
          speakersOk: true
        }
      };
      setRepairJobs([newJob, ...repairJobs]);
      saveRepairBookingToDB(newJob);
    } else if (updatedReq.finalAgreedPrice) {
      if (catalog.length < 500) {
        const newCatProduct: CatalogProduct = {
          id: `cat-${Date.now()}`,
          title: `${updatedReq.modelName} - Refurbished`,
          brand: updatedReq.brand,
          model: updatedReq.modelName,
          storage: '128GB',
          color: 'Black / Assorted',
          originalPrice: Math.round(updatedReq.finalAgreedPrice * 1.5),
          refurbPrice: Math.round(updatedReq.finalAgreedPrice * 1.25),
          conditionGrade: 'Superb',
          warrantyMonths: 3,
          batteryHealthPercent: 88,
          // If the seller didn't upload photos during the trade-in flow, this
          // listing used to silently get a random stock photo as its "real"
          // catalog image once approved - showing up later on the storefront
          // as an image with nothing to do with the actual phone. Falling
          // back to the shared placeholder instead makes it obvious a real
          // photo still needs to be added for this listing.
          images: updatedReq.photos.length > 0 ? updatedReq.photos : [PRODUCT_IMAGE_FALLBACK],
          inStock: true,
          stockCount: 1,
          serialImei: `35${Math.floor(1000000000000 + Math.random() * 900000000000)}`,
          inspectionPassed: true,
          description: 'Doorstep certified trade-in phone. Sanitized, original battery verified, backed by RePhone 3-Month warranty.',
          boxChargerIncluded: true,
          specs: {
            screen: 'OLED Display',
            processor: 'High Performance Chip',
            ram: '6GB RAM',
            camera: 'Multi Camera System'
          }
        };
        updateCatalog([newCatProduct, ...catalog]);
      }
    }
  };

  const handleOrderCreated = (order: Order) => {
    setOrders([order, ...orders]);
    setCart([]); // Checkout has already saved the order; avoid a duplicate client write.
  };

  const handleNewReturn = (req: ReturnRequest) => {
    setReturnRequests([req, ...returnRequests]);
    saveReturnRequestToDB(req);
  };

  const handleNewWarranty = (claim: WarrantyClaim) => {
    setWarrantyClaims([claim, ...warrantyClaims]);
    saveWarrantyClaimToDB(claim);

    const newJob: RepairJob = {
      id: `REP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      source: 'Warranty Claim',
      referenceId: claim.orderId,
      deviceName: claim.itemTitle || 'Customer Warranty Device',
      serialImei: claim.serialImei,
      defectSummary: `${claim.issueType}: ${claim.issueDetails}`,
      technician: 'Vikram Tech (Audio & Board Lead)',
      status: 'Diagnosing',
      estimatedCost: 1200,
      sparePartsUsed: ['Replacement Component'],
      createdDate: new Date().toISOString().split('T')[0],
      qcChecklist: {
        displayOk: true,
        touchOk: true,
        batteryOk: true,
        cameraOk: true,
        chargingOk: true,
        speakersOk: false
      }
    };
    setRepairJobs([newJob, ...repairJobs]);
    saveRepairBookingToDB(newJob);
  };

  // Render Inner Content View
  const renderMainContent = () => (
    <main className="pb-16">
      {currentTab === 'landing' && (
        <LandingPage catalog={availableCatalog}
          onSelectProduct={handleSelectProduct}
          onStartSell={() => setCurrentTab('sell')}
          onStartBuy={() => setCurrentTab('buy')}
          onStartTrack={() => setCurrentTab('track')}
          onOpenRepair={() => setCurrentTab('repair')}
          onOpenBrand={handleSelectBrand}
          onOpenLegal={openLegalModal}
        />
      )}

      {currentTab === 'sell' && (
        <SellPhoneWizard
          deviceModels={sellModels}
          pricingRules={pricingRules}
          onSubmitBuyRequest={handleNewBuyRequest}
          onNavigateToAgent={() => setCurrentTab('agent')}
          user={user}
          onRequireAuth={() => setIsAuthOpen(true)}
        />
      )}

      {currentTab === 'buy' && (
        <Storefront
          catalog={availableCatalog}
          searchQuery={searchQuery}
          onSelectProduct={handleSelectProduct}
          onAddToCart={handleAddToCart}
          onQuickBuy={handleQuickBuy}
        />
      )}

      {currentTab === 'open-box' && (
        <OpenBoxMobiles
          catalog={availableCatalog}
          onSelectProduct={handleSelectProduct}
             

          onOpenAuth={() => setIsAuthOpen(true)}
        />
      )}

      {currentTab === 'track' && (
        <TrackOrderAndWarranty
          orders={orders}
          onSubmitReturn={handleNewReturn}
          onSubmitWarranty={handleNewWarranty}
          user={user}
          onOpenProfile={() => { setIsAuthOpen(false); setCurrentTab('profile'); }}
        />
      )}

      {currentTab === 'repair' && <DoorstepRepair />}

      {currentTab === 'about' && (
        <AboutUs onStartSelling={() => setCurrentTab('sell')} />
      )}

      {currentTab === 'how-it-works' && (
        <HowItWorks onNavigate={(t) => setCurrentTab(t as any)} />
      )}

      {currentTab === 'recycle' && <EWasteRecycle />}

      {currentTab === 'contact' && <ContactUs />}

      {currentTab === 'agent' && access.ready && access.admin && (
        <AgentFieldView
          buyRequests={buyRequests}
          onUpdateBuyRequest={handleUpdateBuyRequest}
        />
      )}

      {currentTab === 'product' && currentProductId && !catalogLoaded && (
        // Reloading or navigating Back straight onto a product URL used to
        // crash here: catalog starts as an EMPTY seed array before the
        // Firestore fetch resolves, so `catalog.find(...) || catalog[0]`
        // evaluated to undefined, and the page immediately read
        // `product.originalPrice` etc. on an undefined product. Show a
        // simple loading state instead of rendering the page at all until
        // the real catalog has actually loaded.
        <div className="min-h-screen flex items-center justify-center pt-24">
          <div className="text-stone-400 text-sm font-medium animate-pulse">Loading product...</div>
        </div>
      )}

      {currentTab === 'product' && currentProductId && catalogLoaded && (() => {
        const viewedProduct = availableCatalog.find(p => p.id === currentProductId);
        if (!viewedProduct) {
          // Genuinely missing (bad/stale link) - never silently fall back
          // to catalog[0], which showed a random, wrong product.
          return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-4 pt-24 text-center px-6">
              <p className="text-stone-600 font-semibold">This product could not be found.</p>
              <button
                onClick={() => { setCurrentTab('landing'); setCurrentProductId(undefined); }}
                className="text-orange-600 font-bold text-sm hover:underline"
              >
                Back to Home
              </button>
            </div>
          );
        }
        return (
          <ProductDetailsPage
            product={viewedProduct}
            catalog={availableCatalog}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onBuyNow={handleQuickBuy}
            onBack={() => {
              setCurrentTab(viewedProduct.conditionGrade === 'Open Box' ? 'open-box' : 'buy');
              setCurrentProductId(undefined);
            }}
            onNavigateHome={() => {
              setCurrentTab('landing');
              setCurrentProductId(undefined);
            }}
            onNavigateCategory={() => {
              setCurrentTab(viewedProduct.conditionGrade === 'Open Box' ? 'open-box' : 'buy');
              setCurrentProductId(undefined);
            }}
          />
        );
      })()}

      {(currentTab === 'admin' || currentTab === 'agent') && (!access.ready || !access.admin) && (
        <section className="max-w-xl mx-auto my-12 bg-white rounded-2xl p-8 text-center" role="status">
          <h1 className="text-2xl font-bold">{!access.ready ? 'Checking access…' : 'Restricted administrator access'}</h1>
          {access.ready && <><p className="my-4">Only the two approved accounts can access this panel.</p>{access.user && <div className="my-4 text-sm text-stone-600"><p>Current sign-in: {access.user.email || access.user.phoneNumber || 'Phone OTP account'}</p><p className="break-all mt-2">Firebase UID: {access.user.uid}</p><p className="mt-2">Use the same sign-in account whose UID is approved in Firebase. Phone OTP and email sign-in can use different accounts. Adding a profile email does not change administrator permissions.</p></div>}<button className="bg-orange-600 text-white rounded-xl px-5 py-3" onClick={async () => { await signOut(auth); setUser(null); setIsAuthOpen(true); }}>Sign in with an approved account</button></>}
        </section>
      )}
      {currentTab === 'admin' && access.ready && access.admin && (
        <AdminDashboard
          catalog={catalog}
          setCatalog={updateCatalog}
          buyRequests={buyRequests}
          orders={orders}
          repairJobs={repairJobs}
          setRepairJobs={setRepairJobs}
          pricingRules={pricingRules}
          setPricingRules={setPricingRules}
          returnRequests={returnRequests}
          warrantyClaims={warrantyClaims}
        />
      )}

      {currentTab === 'profile' && !user && <section className="max-w-xl mx-auto my-12 bg-white rounded-2xl p-8 text-center" role="status"><h1 className="text-2xl font-bold">{access.ready ? 'Sign in to view your profile' : 'Restoring your session…'}</h1></section>}
      {currentTab === 'profile' && user && (
        <ProfilePage
          key={access.user?.uid}
          user={user}
          onProfileSaved={profile => { if (auth.currentUser?.uid === profile.uid) setUser(profile); }}
          onSignOut={() => {
            void signOut(auth);
            setUser(null);
            setCurrentTab('landing');
          }}
          onBackHome={() => setCurrentTab('landing')}
        />
      )}
    </main>
  );

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-stone-900 font-sans selection:bg-[#C2410C] selection:text-white flex flex-col justify-between pb-20 lg:pb-0">
      {catalogSaveError && currentTab === 'admin' && (
        <div className="fixed top-0 inset-x-0 z-[200] bg-rose-600 text-white text-xs sm:text-sm font-bold text-center py-2 px-4">
          Your last catalog change failed to save to the database - it will be lost on reload. Check that you're still signed in as admin (reconnecting Google Drive can sign you out of admin) and try the edit again.
        </div>
      )}
      {emailAuthError && (
        <div className="fixed top-0 inset-x-0 z-[200] bg-rose-600 text-white text-xs sm:text-sm font-bold text-center py-2 px-4 flex items-center justify-center gap-3">
          <span>{emailAuthError}</span>
          <button onClick={() => setEmailAuthError('')} className="underline font-black shrink-0">Dismiss</button>
        </div>
      )}

      {/* Confirm-email step for a sign-in link opened on a different
          device/browser than it was requested from - replaces a blocking
          window.prompt(), which some mobile in-app browsers silently
          no-op. */}
      {pendingEmailConfirm && (
        <div className="fixed inset-0 z-[300] bg-stone-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const email = confirmEmailInput.trim();
              if (!email) return;
              setIsConfirmingEmail(true);
              completeEmailLinkSignIn(email, null);
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-stone-200"
          >
            <h3 className="text-base font-black text-stone-900 font-heading">Confirm Your Email</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              This sign-in link was opened somewhere Recell doesn't recognize. Please re-enter the email
              address you signed up with to finish signing in.
            </p>
            <input
              type="email"
              required
              autoFocus
              value={confirmEmailInput}
              onChange={(e) => setConfirmEmailInput(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:ring-2 focus:ring-[#C2410C] outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setPendingEmailConfirm(false); window.history.replaceState(null, '', window.location.pathname); }}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 font-bold text-xs hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isConfirmingEmail}
                className="flex-1 bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl text-xs font-heading"
              >
                {isConfirmingEmail ? 'Confirming...' : 'Confirm & Sign In'}
              </button>
            </div>
          </form>
        </div>
      )}
      <div>
        {isAppFrame ? (
          <CapacitorAppWrapper onExit={() => setIsAppFrame(false)}>
            <Header
              currentTab={currentTab}
              setCurrentTab={setCurrentTab}
              cartCount={cart.length}
              openCart={() => setIsCartOpen(true)}
              isAppFrame={isAppFrame}
              setIsAppFrame={setIsAppFrame}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onOpenMegaMenu={() => setIsMegaMenuOpen(true)}
              onOpenLegal={openLegalModal}
              onOpenBrand={handleSelectBrand}
              onOpenAuth={() => setIsAuthOpen(true)}
              onOpenProfile={() => { setIsAuthOpen(false); setCurrentTab('profile'); }}
              user={user}
            />
            {renderMainContent()}
          </CapacitorAppWrapper>
        ) : (
          <>
            <Header
              currentTab={currentTab}
              setCurrentTab={setCurrentTab}
              cartCount={cart.length}
              openCart={() => setIsCartOpen(true)}
              isAppFrame={isAppFrame}
              setIsAppFrame={setIsAppFrame}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onOpenMegaMenu={() => setIsMegaMenuOpen(true)}
              onOpenLegal={openLegalModal}
              onOpenBrand={handleSelectBrand}
              onOpenAuth={() => setIsAuthOpen(true)}
              onOpenProfile={() => { setIsAuthOpen(false); setCurrentTab('profile'); }}
              user={user}
            />
            {renderMainContent()}
          </>
        )}
      </div>

      {/* Comprehensive Cashify-Style Footer */}
      <motion.footer 
        initial={{ opacity: 0, y: 35 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.5 }}
        className="bg-stone-950 text-white border-t border-stone-800 text-xs sm:text-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
            {/* Col 1: Brand Info */}
            <div className="lg:col-span-2 space-y-4">
              <RecellLogo variant="mark" />
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-sm font-sans font-medium">
                India's transparent mobile ReCommerce platform. Get 60-second AI trade-in quotes, instant doorstep spot UPI cash, 32-point diagnostic checks, and 3-Month warranted certified pre-owned devices.
              </p>
              <div className="flex flex-col gap-1 text-orange-400 font-mono text-xs font-black drop-shadow-xs">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-orange-400 animate-pulse shrink-0" />
                  <span>Recell store, Pathsala road, Khekra, Baghpat, U.P., 250101</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400">
                  <PhoneCall className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Customer Helpline: +91 9310552055</span>
                </div>
              </div>
            </div>

            {/* Col 2: Services & Pages */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-white text-xs uppercase tracking-wider font-mono drop-shadow-sm">Platform Services</h4>
              <ul className="space-y-2 text-stone-300 text-xs sm:text-sm font-medium">
                <li><a href="/sell" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('sell'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> Sell Phone (60s Quote)</a></li>
                <li><a href="/buy" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('buy'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> Buy Certified Pre-Owned</a></li>
                <li><a href="/repair" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('repair'); } }} className="hover:text-amber-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-amber-400">&bull;</span> 30-Min Doorstep Repair</a></li>
                <li><a href="/track" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('track'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> Track Order &amp; Warranty</a></li>
                <li><a href="/how-it-works" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('how-it-works'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> How Recell Works</a></li>
                <li><a href="/about" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('about'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> About Us</a></li>
                <li><a href="/recycle" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('recycle'); } }} className="hover:text-emerald-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-emerald-400">&bull;</span> E-Waste Recycle</a></li>
                <li><a href="/contact" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('contact'); } }} className="hover:text-orange-400 transition-colors cursor-pointer flex items-center gap-1.5"><span className="text-[#C2410C]">&bull;</span> Contact Support</a></li>
              </ul>
            </div>

            {/* Col 3: 15 Mobile Brands */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-white text-xs uppercase tracking-wider font-mono drop-shadow-sm">15 Mobile Brands</h4>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-stone-300 font-medium">
                {MAJOR_MOBILE_BRANDS.slice(0, 10).map((b) => (
                  <a 
                    key={b.id} 
                    href={`/buy?brand=${encodeURIComponent(b.name)}`}
                    onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); handleSelectBrand(b.name); } }}
                    className="hover:text-orange-400 text-left transition-colors truncate cursor-pointer py-0.5 block"
                  >
                    {b.name}
                  </a>
                ))}
                <button 
                  onClick={() => setIsMegaMenuOpen(true)}
                  className="text-orange-400 font-black col-span-2 text-left hover:underline mt-1 cursor-pointer text-xs"
                >
                  View All 15 Brands &rarr;
                </button>
              </div>
            </div>

            {/* Col 4: Legal & Policies */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-white text-xs uppercase tracking-wider font-mono drop-shadow-sm">Legal &amp; Trust Policies</h4>
              <ul className="space-y-2 text-stone-300 text-xs sm:text-sm font-medium">
                <li><a href="/privacy" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); openLegalModal('privacy'); } }} className="hover:text-amber-400 transition-colors cursor-pointer block">Privacy &amp; Data Wipe Policy</a></li>
                <li><a href="/terms" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); openLegalModal('terms'); } }} className="hover:text-amber-400 transition-colors cursor-pointer block">Terms &amp; Trade-In Guidelines</a></li>
                <li><a href="/warranty" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); openLegalModal('warranty'); } }} className="hover:text-amber-400 transition-colors cursor-pointer block">3-Month Recell Warranty</a></li>
                <li><a href="/returns" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); openLegalModal('returns'); } }} className="hover:text-amber-400 transition-colors cursor-pointer block">7-Day Easy Return Policy</a></li>
                <li><a href="/recycle" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && e.button !== 1) { e.preventDefault(); setCurrentTab('recycle'); } }} className="hover:text-emerald-400 transition-colors cursor-pointer block">Green E-Waste Disposal</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-stone-800 pt-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-stone-300 font-semibold">
            <div className="flex flex-wrap items-center gap-4">
              <span>PayU Payments</span>
              <span className="text-stone-600">&bull;</span>
              <span>Delhivery Express</span>
              <span className="text-stone-600">&bull;</span>
              <span>Shiprocket Partner</span>
            </div>
            <div className="text-stone-300 font-mono">
              &copy; 2026 Recell Mobile Solutions by ALM_TECH &bull; Recell store, Pathsala road, Khekra, Baghpat, U.P., 250101 &bull; Helpline: 9310552055
            </div>
          </div>
        </div>
      </motion.footer>

      {/* Directory Mega Menu */}
      <MegaMenu
        isOpen={isMegaMenuOpen}
        onClose={() => setIsMegaMenuOpen(false)}
        onSelectBrand={handleSelectBrand}
        onNavigateTab={(tab) => setCurrentTab(tab as any)}
      />

      {/* Legal & Compliance Modal */}
      <LegalModal
        isOpen={isLegalOpen}
        onClose={() => setIsLegalOpen(false)}
        initialTab={legalTab}
      />

      {/* Product Detail Modal */}

      {/* Checkout Modal */}
      <PayuReturn />
      <CheckoutModal
        items={checkoutItems}
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onOrderCreated={handleOrderCreated}
      />

      {/* User Authentication Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={(userData) => {
          const uid = auth.currentUser?.uid;
          setUser({...userData, uid});
          if (uid) void getUserProfile(uid).then(profile => {
            if (profile && auth.currentUser?.uid === uid) setUser(profile);
          });
          setIsAuthOpen(false);
        }}
        user={user}
        onSignOut={() => { void signOut(auth); setUser(null); }}
        onNavigateToTrack={() => { setIsAuthOpen(false); setCurrentTab('profile'); }}
      />

      {/* Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-sm flex justify-end">
          <div className="bg-white border-l border-stone-200 w-full max-w-md h-full p-6 text-stone-900 flex flex-col justify-between shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-orange-600" />
                  <h2 className="font-bold text-lg text-stone-900">Your Shopping Cart ({cart.length})</h2>
                </div>
                <button onClick={() => setIsCartOpen(false)} className="p-1 text-stone-400 hover:text-stone-900 rounded-full hover:bg-stone-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="text-center py-16 space-y-2">
                  <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto" />
                  <p className="text-sm font-semibold text-stone-500">Your cart is currently empty.</p>
                  <p className="text-xs text-stone-400">Browse live listings to add certified refurbished devices.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {cart.map(item => (
                    <div key={item.id} className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between gap-3 text-xs">
                      <img src={item.images[0]} alt="" className="w-12 h-12 object-cover rounded-xl" />
                      <div className="flex-1">
                        <p className="font-bold text-stone-900 line-clamp-1">{item.title}</p>
                        <p className="text-orange-600 font-mono font-bold mt-0.5">₹{item.refurbPrice.toLocaleString('en-IN')}</p>
                      </div>
                      <button
                        onClick={() => handleRemoveFromCart(item.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <div className="flex justify-between font-bold text-sm text-stone-900">
                  <span>Total Payable:</span>
                  <span className="text-orange-600 font-mono text-base">
                    ₹{cart.reduce((acc, item) => acc + item.refurbPrice, 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  onClick={handleCartCheckout}
                  className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold py-3.5 rounded-2xl shadow-md shadow-orange-600/20 flex items-center justify-center gap-2 text-sm transition-all"
                >
                  Checkout with Razorpay
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile App-Style Bottom Navigation Bar */}
      <MobileBottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        cartCount={cart.length}
        openCart={() => setIsCartOpen(true)}
        onOpenMegaMenu={() => setIsMegaMenuOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenProfile={() => { setIsAuthOpen(false); setCurrentTab('profile'); }}
        user={user}
      />

      {/* Custom WhatsApp Floating Chatbox */}
      <WhatsAppChatWidget />
    </div>
  );
}
