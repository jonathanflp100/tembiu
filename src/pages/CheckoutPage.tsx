import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bike,
  Store,
  UtensilsCrossed,
  Clock,
  Banknote,
  Landmark,
  CreditCard,
  Copy,
  Check,
  Upload,
  AlertCircle,
  MapPin,
  FileText,
} from 'lucide-react';
import type { Customer, FulfillmentType, LatLng, PaymentMethod } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { RestaurantBrandProvider } from '../components/storefront/RestaurantBrandProvider';
import { DeliveryMapPicker } from '../components/storefront/DeliveryMapPicker';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Checkbox } from '../components/ui/checkbox';
import { formatGs, formatGsDigits, parseGsInput } from '../lib/currency';
import { cleanPhonePY, formatPhonePY, isValidPhonePY } from '../lib/phone';
import { buildOrderItemsFromCatalog } from '../lib/pricing';
import { resolveRestaurantDeliveryQuote } from '../lib/geo';
import { getRestaurantOpenStatus, getScheduledSlots } from '../lib/datetime';
import { evaluateAutoPromos, evaluateLoyaltyReward } from '../lib/promos';
import {
  createOrder,
  evaluateSubscriptionRules,
  findCustomerByPhone,
  uploadImage,
  validateCoupon,
  type CouponValidationResult,
} from '../services';

export const CheckoutPage: React.FC = () => {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const tableNumber = searchParams.get('mesa');

  const restaurant = useTembiuStore((s) =>
    s.restaurants.find((r) => r.slug.toLowerCase() === slug.toLowerCase())
  );
  const products = useTembiuStore((s) =>
    restaurant ? s.products.filter((p) => p.restaurantId === restaurant.id) : []
  );
  const reusableOptionGroups = useTembiuStore((s) => s.reusableOptionGroups);
  const allAutoPromos = useTembiuStore((s) => s.autoPromos);
  const subscription = useTembiuStore((s) =>
    restaurant ? s.subscriptions.find((sub) => sub.restaurantId === restaurant.id) : undefined
  );
  const cart = useTembiuStore((s) => (restaurant ? s.cartsByRestaurant[restaurant.id] : undefined));
  const setCartFulfillment = useTembiuStore((s) => s.setCartFulfillment);
  const authPhone = useTembiuStore((s) => s.authenticatedCustomerPhone);

  const openStatus = useMemo(
    () => (restaurant ? getRestaurantOpenStatus(restaurant) : null),
    [restaurant]
  );

  const scheduledSlots = useMemo(
    () => (restaurant ? getScheduledSlots(restaurant) : []),
    [restaurant]
  );

  // Form State
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    tableNumber ? 'dine_in' : cart?.fulfillmentType || 'delivery'
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState(authPhone ? formatPhonePY(authPhone) : '');
  const [matchedCustomer, setMatchedCustomer] = useState<Customer | null>(null);

  // Delivery address
  const [coords, setCoords] = useState<LatLng | null>(
    restaurant ? { ...restaurant.location } : null
  );
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [reference, setReference] = useState('');

  // Scheduling
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashPayWithRaw, setCashPayWithRaw] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMeta, setReceiptMeta] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  // Invoice (optional)
  const [showInvoice, setShowInvoice] = useState(false);
  const [invoiceRuc, setInvoiceRuc] = useState('');
  const [invoiceBusinessName, setInvoiceBusinessName] = useState('');

  // Marketing opt-in (UNCHECKED by default!)
  const [marketingOptIn, setMarketingOptIn] = useState(false);

  // Coupon validation
  const [couponResult, setCouponResult] = useState<CouponValidationResult | null>(null);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Keep selected payment method valid if restaurant toggles acceptedPayments
  useEffect(() => {
    if (!restaurant) return;
    const accepted = restaurant.acceptedPayments ?? { cash: true, transfer: true, pos: true };
    if (!accepted[paymentMethod]) {
      const fallback = (['cash', 'transfer', 'pos'] as const).find((m) => accepted[m]);
      if (fallback) setPaymentMethod(fallback);
    }
  }, [restaurant, paymentMethod]);

  // Default scheduling to "Programar" if restaurant is currently closed and allows scheduling
  useEffect(() => {
    if (!restaurant) return;
    if (restaurant.allowScheduling === false) {
      setIsScheduled(false);
      return;
    }
    if (openStatus && !openStatus.isOpen && scheduledSlots.length > 0) {
      setIsScheduled(true);
      setScheduledFor((prev) => prev || scheduledSlots[0].iso);
    }
  }, [restaurant, openStatus, scheduledSlots]);

  // Customer phone auto-fill lookup
  useEffect(() => {
    if (!restaurant) return;
    const cleaned = cleanPhonePY(customerPhone);
    if (!isValidPhonePY(cleaned)) {
      setMatchedCustomer(null);
      return;
    }
    let cancelled = false;
    findCustomerByPhone(restaurant.id, cleaned).then((cust) => {
      if (cancelled) return;
      setMatchedCustomer(cust);
      if (cust) {
        setCustomerName((prev) => (prev.trim() ? prev : cust.name));
        if (cust.savedAddresses.length > 0 && !street.trim()) {
          const first = cust.savedAddresses[0];
          setStreet(first.street);
          setNumber(first.number);
          setNeighborhood(first.neighborhood);
          setReference(first.reference);
          setCoords({ lat: first.lat, lng: first.lng });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [customerPhone, restaurant]);

  const cartItems = cart?.items ?? [];
  const { items: resolvedItems, subtotalGs } = useMemo(
    () => buildOrderItemsFromCatalog(cartItems, products, reusableOptionGroups),
    [cartItems, products, reusableOptionGroups]
  );

  // Re-validate coupon with customer phone too (so firstOrderOnly is accurate!)
  useEffect(() => {
    if (!restaurant || !cart?.couponCode) {
      setCouponResult(null);
      return;
    }
    let cancelled = false;
    validateCoupon({
      restaurantId: restaurant.id,
      code: cart.couponCode,
      subtotalGs,
      customerPhone: cleanPhonePY(customerPhone),
    }).then((res) => {
      if (!cancelled) setCouponResult(res);
    });
    return () => {
      cancelled = true;
    };
  }, [restaurant, cart?.couponCode, subtotalGs, customerPhone]);

  const activeZone = useMemo(() => {
    if (!restaurant || fulfillmentType !== 'delivery' || !coords) return null;
    return resolveRestaurantDeliveryQuote(restaurant, coords, subtotalGs);
  }, [restaurant, fulfillmentType, coords, subtotalGs]);

  if (!restaurant) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">Local no encontrado</h1>
          <Link to="/" className="mt-4 inline-block text-sm font-semibold text-[#E8590C] underline">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const effectiveSubscription = subscription ? evaluateSubscriptionRules(subscription) : null;
  if (
    effectiveSubscription?.status === 'suspended' ||
    effectiveSubscription?.status === 'cancelled'
  ) {
    return (
      <RestaurantBrandProvider restaurant={restaurant}>
        <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-4xl shadow-sm border border-neutral-200">
            {restaurant.logoEmoji}
          </div>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-neutral-950">
            {restaurant.name}
          </h1>
          <p className="mt-3 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700">
            Temporalmente fuera de servicio
          </p>
        </div>
      </RestaurantBrandProvider>
    );
  }

  if (resolvedItems.length === 0) {
    return (
      <RestaurantBrandProvider restaurant={restaurant}>
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
          <span className="text-5xl">{restaurant.logoEmoji}</span>
          <h1 className="mt-4 font-display text-xl font-bold text-neutral-950">
            Tu carrito está vacío
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Agregá algún producto del menú de {restaurant.name} para confirmar tu pedido.
          </p>
          <Button asChild className="mt-6">
            <Link to={`/${restaurant.slug}${tableNumber ? `?mesa=${tableNumber}` : ''}`}>
              Volver al menú
            </Link>
          </Button>
        </div>
      </RestaurantBrandProvider>
    );
  }

  const autoPromoEval = evaluateAutoPromos(
    resolvedItems,
    products,
    allAutoPromos.filter((p) => p.restaurantId === restaurant.id)
  );
  const loyaltyEval = evaluateLoyaltyReward(restaurant, matchedCustomer, products, resolvedItems);

  const couponDiscountGs = couponResult?.valid ? couponResult.discountGs : 0;
  const couponFreeDelivery = Boolean(couponResult?.valid && couponResult.freeDelivery);
  const autoPromoDiscountGs = autoPromoEval.totalDiscountGs;
  const loyaltyDiscountGs = loyaltyEval.eligible ? loyaltyEval.discountGs : 0;
  const discountGs = Math.min(
    subtotalGs,
    couponDiscountGs + autoPromoDiscountGs + loyaltyDiscountGs
  );
  const deliveryFeeGs =
    fulfillmentType === 'delivery' && activeZone
      ? couponFreeDelivery
        ? 0
        : activeZone.feeGs
      : 0;
  const totalGs = Math.max(0, subtotalGs - discountGs + deliveryFeeGs);
  const cashPayWithGs = parseGsInput(cashPayWithRaw);
  const cashChangeGs = cashPayWithGs > totalGs ? cashPayWithGs - totalGs : 0;

  const effectiveMinOrderGs =
    fulfillmentType === 'delivery' && activeZone
      ? Math.max(restaurant.minOrderGs, activeZone.minOrderGs)
      : fulfillmentType === 'dine_in'
      ? 0
      : restaurant.minOrderGs;
  const missingMinGs = Math.max(0, effectiveMinOrderGs - subtotalGs);

  const handleFulfillmentChange = (next: FulfillmentType) => {
    setFulfillmentType(next);
    setCartFulfillment(restaurant.id, next);
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadImage(file, 'receipts');
      setReceiptUrl(uploaded.fullUrl);
      setReceiptMeta(`Comprobante WebP listo (${uploaded.fullSizeKb} KB)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No pudimos procesar la imagen.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleCopyAlias = async () => {
    try {
      await navigator.clipboard.writeText(restaurant.bankTransferInfo.alias);
      setCopiedBank(true);
      setTimeout(() => setCopiedBank(false), 2000);
    } catch {
      // Fallback ignored safely
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fulfillmentType === 'delivery' && !coords) {
      setErrorMsg('Marcá tu ubicación en el mapa antes de confirmar.');
      return;
    }

    if (fulfillmentType === 'delivery' && !activeZone) {
      setErrorMsg('No llegamos a tu zona, podés retirar en el local.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOrder({
        restaurantId: restaurant.id,
        items: cartItems,
        customerName,
        customerPhone,
        fulfillmentType,
        tableNumber: tableNumber || undefined,
        deliveryAddress:
          fulfillmentType === 'delivery' && coords
            ? {
                street,
                number,
                neighborhood,
                reference,
                lat: coords.lat,
                lng: coords.lng,
              }
            : undefined,
        isScheduled,
        scheduledFor: isScheduled ? scheduledFor || scheduledSlots[0]?.iso : undefined,
        paymentMethod,
        cashPayWithGs: paymentMethod === 'cash' && cashPayWithGs > 0 ? cashPayWithGs : undefined,
        transferReceiptUrl: paymentMethod === 'transfer' ? receiptUrl || undefined : undefined,
        invoiceRuc: showInvoice ? invoiceRuc : undefined,
        invoiceBusinessName: showInvoice ? invoiceBusinessName : undefined,
        couponCode: couponResult?.valid ? cart?.couponCode : undefined,
        marketingOptIn,
      });

      navigate(`/pedido/${created.trackingToken}`, { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al confirmar el pedido.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RestaurantBrandProvider restaurant={restaurant}>
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4 sm:px-6">
          <Link
            to={`/${restaurant.slug}${tableNumber ? `?mesa=${tableNumber}` : ''}`}
            aria-label="Volver al menú"
            className="flex h-11 w-11 -ml-2 items-center justify-center rounded-xl text-neutral-700 hover:bg-neutral-100 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-base font-extrabold text-neutral-950 truncate">
              Confirmar pedido
            </h1>
            <p className="text-xs text-neutral-500 truncate">{restaurant.name}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-32 pt-6 sm:px-6">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Customer, Fulfillment, Schedule, Payment */}
          <div className="space-y-6 lg:col-span-7">
            {/* 1. Customer Data */}
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-neutral-950">
                1. Tus datos
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="checkout-phone">WhatsApp *</Label>
                  <Input
                    id="checkout-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(formatPhonePY(e.target.value))}
                    placeholder="0981 123 456"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Probá con <span className="font-semibold">0981 123 456</span> para ver autocompletado.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="checkout-name">Tu nombre *</Label>
                  <Input
                    id="checkout-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej: Sofía Benítez"
                  />
                </div>
              </div>

              {matchedCustomer && (
                <div className="space-y-2">
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2.5 text-xs text-emerald-900">
                    ¡Hola de nuevo, <strong>{matchedCustomer.name}</strong>! Completamos tus datos automáticamente.
                  </div>
                  {restaurant.loyaltyEnabled !== false && (
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950">
                      {loyaltyEval.eligible ? (
                        <p>
                          <strong>¡Completaste {loyaltyEval.stampsRequired} sellos!</strong> Aplicamos automáticamente tu premio: <strong>{loyaltyEval.rewardLabel}</strong>.
                        </p>
                      ) : (
                        <p className="tabular-nums">
                          Tarjeta de sellos: tenés <strong>{loyaltyEval.stampsCurrent}/{loyaltyEval.stampsRequired}</strong>. Al completar ganás {restaurant.loyaltyRewardLabel}.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. Delivery / Retiro / Mesa */}
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-neutral-950">
                2. ¿Cómo lo recibís?
              </h2>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => handleFulfillmentChange('delivery')}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                    fulfillmentType === 'delivery'
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <Bike className="h-4 w-4" />
                  <span>Delivery</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFulfillmentChange('pickup')}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                    fulfillmentType === 'pickup'
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <Store className="h-4 w-4" />
                  <span>Retiro en local</span>
                </button>

                {tableNumber && (
                  <button
                    type="button"
                    onClick={() => handleFulfillmentChange('dine_in')}
                    className={`col-span-2 flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                      fulfillmentType === 'dine_in'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    <UtensilsCrossed className="h-4 w-4" />
                    <span>Comer aquí · Mesa {tableNumber}</span>
                  </button>
                )}
              </div>

              {fulfillmentType === 'delivery' && (
                <div className="space-y-4 pt-1">
                  {/* Saved addresses quick selector */}
                  {matchedCustomer && matchedCustomer.savedAddresses.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-neutral-700">Direcciones guardadas</p>
                      <div className="flex flex-wrap gap-2">
                        {matchedCustomer.savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setStreet(addr.street);
                              setNumber(addr.number);
                              setNeighborhood(addr.neighborhood);
                              setReference(addr.reference);
                              setCoords({ lat: addr.lat, lng: addr.lng });
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-800 hover:border-[var(--brand-primary)] cursor-pointer"
                          >
                            <MapPin className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                            <span>
                              {addr.street} {addr.number}, {addr.neighborhood}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <DeliveryMapPicker
                    restaurant={restaurant}
                    subtotalGs={subtotalGs}
                    value={coords}
                    onChange={setCoords}
                    onSwitchToPickup={() => handleFulfillmentChange('pickup')}
                  />

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2 space-y-1.5">
                      <Label htmlFor="addr-street">Calle *</Label>
                      <Input
                        id="addr-street"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Ej: Av. España"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-number">Número / Casa</Label>
                      <Input
                        id="addr-number"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="Ej: 1245"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-neighborhood">Barrio *</Label>
                      <Input
                        id="addr-neighborhood"
                        required
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="Ej: Las Mercedes"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="addr-reference">Referencia *</Label>
                      <Input
                        id="addr-reference"
                        required
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="Ej: Portón negro, frente a la farmacia"
                      />
                    </div>
                  </div>
                </div>
              )}

              {fulfillmentType === 'pickup' && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Dirección para retirar</p>
                  <p className="text-sm font-bold text-neutral-950">{restaurant.address}</p>
                  <p className="text-xs text-neutral-600">
                    Tiempo estimado de preparación: {restaurant.estimatedTimeMin} min. Sin costo de envío.
                  </p>
                </div>
              )}

              {fulfillmentType === 'dine_in' && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
                  <p className="text-xs font-semibold text-neutral-500">Pedido en salón</p>
                  <p className="text-sm font-bold text-neutral-950">
                    Mesa {tableNumber} · {restaurant.name}
                  </p>
                  <p className="text-xs text-neutral-600">
                    Te acercamos tu pedido directo a la mesa apenas salga de cocina.
                  </p>
                </div>
              )}
            </section>

            {/* 3. Scheduling */}
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-neutral-950">
                  3. ¿Para cuándo?
                </h2>
                <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                  <Clock className="h-3.5 w-3.5" />
                  Hora Paraguay
                </span>
              </div>

              {openStatus && !openStatus.isOpen && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  El local está cerrado en este momento ({openStatus.label}). Programá tu pedido para el próximo horario disponible.
                </p>
              )}

              <div className={`grid gap-2 ${restaurant.allowScheduling === false ? 'grid-cols-1' : 'grid-cols-2'}`}>
                <button
                  type="button"
                  disabled={openStatus ? !openStatus.isOpen : false}
                  onClick={() => setIsScheduled(false)}
                  className={`flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    !isScheduled
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  Lo antes posible
                </button>
                {restaurant.allowScheduling !== false && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsScheduled(true);
                      if (!scheduledFor && scheduledSlots.length > 0) {
                        setScheduledFor(scheduledSlots[0].iso);
                      }
                    }}
                    className={`flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                      isScheduled
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    Programar
                  </button>
                )}
              </div>

              {isScheduled && (
                <div className="space-y-1.5">
                  <Label htmlFor="scheduled-slot">Elegí el horario (cada 15 min)</Label>
                  <select
                    id="scheduled-slot"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
                  >
                    {scheduledSlots.map((slot) => (
                      <option key={slot.iso} value={slot.iso}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </section>

            {/* 4. Payment */}
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-neutral-950">
                4. ¿Cómo pagás?
              </h2>

              <div className="grid gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: 'cash', label: 'Efectivo', icon: Banknote },
                    { id: 'transfer', label: 'Transferencia', icon: Landmark },
                    { id: 'pos', label: 'POS en entrega', icon: CreditCard },
                  ] as const
                )
                  .filter((pm) => (restaurant.acceptedPayments ?? { cash: true, transfer: true, pos: true })[pm.id])
                  .map((pm) => {
                    const Icon = pm.icon;
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
              </div>

              {paymentMethod === 'cash' && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="cash-pay-with">¿Con cuánto pagás?</Label>
                    <Input
                      id="cash-pay-with"
                      inputMode="numeric"
                      value={cashPayWithRaw}
                      onChange={(e) => {
                        const parsed = parseGsInput(e.target.value);
                        setCashPayWithRaw(formatGsDigits(parsed));
                      }}
                      placeholder={`Ej: ${formatGsDigits(Math.ceil(totalGs / 50000) * 50000)}`}
                      className="tabular-nums"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCashPayWithRaw(formatGsDigits(totalGs))}
                      className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                    >
                      Monto exacto
                    </button>
                    {[50000, 100000].map((bill) =>
                      bill >= totalGs ? (
                        <button
                          key={bill}
                          type="button"
                          onClick={() => setCashPayWithRaw(formatGsDigits(bill))}
                          className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 tabular-nums cursor-pointer"
                        >
                          {formatGs(bill)}
                        </button>
                      ) : null
                    )}
                  </div>

                  {cashPayWithGs > 0 && (
                    <p
                      className={`text-xs font-semibold tabular-nums ${
                        cashPayWithGs < totalGs ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {cashPayWithGs < totalGs
                        ? `El monto debe ser al menos ${formatGs(totalGs)}.`
                        : cashChangeGs === 0
                        ? 'Pagás con el monto exacto.'
                        : `Llevamos tu vuelto: ${formatGs(cashChangeGs)}`}
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'transfer' && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 text-neutral-700">
                      <p className="font-bold text-neutral-950">
                        {restaurant.bankTransferInfo.bankName}
                      </p>
                      <p>Titular: {restaurant.bankTransferInfo.accountHolder}</p>
                      <p>Cuenta: {restaurant.bankTransferInfo.accountNumber}</p>
                      <p>
                        Alias: <strong>{restaurant.bankTransferInfo.alias}</strong>
                      </p>
                      <p>{restaurant.bankTransferInfo.documentId}</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={handleCopyAlias}>
                      {copiedBank ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedBank ? 'Copiado' : 'Copiar alias'}</span>
                    </Button>
                  </div>

                  <div className="border-t border-neutral-200 pt-3">
                    <Label htmlFor="receipt-upload" className="block mb-2 text-xs">
                      Subí tu comprobante (opcional, máx. 5 MB)
                    </Label>
                    <label
                      htmlFor="receipt-upload"
                      className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:border-[var(--brand-primary)]"
                    >
                      <Upload className="h-4 w-4 text-[var(--brand-primary)]" />
                      <span>
                        {uploadingReceipt
                          ? 'Comprimiendo comprobante...'
                          : receiptMeta || 'Adjuntar foto del comprobante'}
                      </span>
                    </label>
                    <input
                      id="receipt-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptChange}
                      className="sr-only"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'pos' && (
                <p className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-700">
                  Llevamos el POS para que pagues con tarjeta de débito, crédito o QR al recibir tu pedido.
                </p>
              )}

              {/* Optional RUC / Razón social */}
              <div className="border-t border-neutral-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowInvoice((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold text-neutral-700 hover:text-neutral-950 cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-neutral-400" />
                  <span>{showInvoice ? 'Ocultar datos de factura' : '¿Necesitás factura con RUC? (opcional)'}</span>
                </button>

                {showInvoice && (
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="inv-ruc">RUC o CI</Label>
                      <Input
                        id="inv-ruc"
                        value={invoiceRuc}
                        onChange={(e) => setInvoiceRuc(e.target.value)}
                        placeholder="Ej: 4512389-2"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="inv-name">Razón social</Label>
                      <Input
                        id="inv-name"
                        value={invoiceBusinessName}
                        onChange={(e) => setInvoiceBusinessName(e.target.value)}
                        placeholder="Nombre o empresa"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Opt-in checkbox UNCHECKED by default */}
              <div className="flex items-start gap-3 border-t border-neutral-100 pt-4">
                <Checkbox
                  id="marketing-opt-in"
                  checked={marketingOptIn}
                  onCheckedChange={(checked) => setMarketingOptIn(checked === true)}
                />
                <label
                  htmlFor="marketing-opt-in"
                  className="text-xs leading-relaxed text-neutral-600 cursor-pointer select-none"
                >
                  Acepto recibir promociones de <strong>{restaurant.name}</strong> por WhatsApp
                </label>
              </div>
            </section>
          </div>

          {/* Right Column: Order Summary */}
          <aside className="lg:col-span-5">
            <div className="sticky top-20 rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-neutral-950">
                Resumen de tu pedido
              </h2>

              <ul className="divide-y divide-neutral-100 text-sm">
                {resolvedItems.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
                    <div className="min-w-0">
                      <p className="font-medium text-neutral-900">
                        <span className="font-bold tabular-nums">{item.quantity}x</span>{' '}
                        {item.name_snapshot}
                      </p>
                      {item.options.length > 0 && (
                        <p className="text-xs text-neutral-500">
                          {item.options
                            .map((o) => (o.quantity > 1 ? `${o.quantity}x ${o.name}` : o.name))
                            .join(', ')}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold text-neutral-900 tabular-nums">
                      {formatGs(item.line_total)}
                    </span>
                  </li>
                ))}
                {loyaltyEval.eligible && loyaltyEval.mode === 'free_bonus_item' && loyaltyEval.rewardProduct && (
                  <li className="flex items-start justify-between gap-3 py-2.5 text-emerald-800">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        1x {loyaltyEval.rewardProduct.name}
                      </p>
                      <p className="text-xs text-emerald-700">
                        Premio fidelidad ({loyaltyEval.stampsRequired} sellos)
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums">Gratis</span>
                  </li>
                )}
              </ul>

              <div className="space-y-2 border-t border-neutral-100 pt-3 text-sm tabular-nums">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span>{formatGs(subtotalGs)}</span>
                </div>
                {autoPromoEval.appliedPromos.map((ap) => (
                  <div key={ap.promoId} className="flex justify-between text-emerald-700 font-medium">
                    <span>Promo ({ap.name})</span>
                    <span>-{formatGs(ap.discountGs)}</span>
                  </div>
                ))}
                {loyaltyEval.eligible && loyaltyEval.mode === 'discount_in_cart' && loyaltyDiscountGs > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Premio fidelidad</span>
                    <span>-{formatGs(loyaltyDiscountGs)}</span>
                  </div>
                )}
                {couponDiscountGs > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Descuento ({cart?.couponCode})</span>
                    <span>-{formatGs(couponDiscountGs)}</span>
                  </div>
                )}
                {couponResult && !couponResult.valid && cart?.couponCode && (
                  <p className="text-xs text-amber-700">
                    Cupón {cart.couponCode}: {couponResult.message}
                  </p>
                )}
                <div className="flex justify-between text-neutral-600">
                  <span>Envío</span>
                  <span>
                    {fulfillmentType === 'delivery'
                      ? activeZone
                        ? couponFreeDelivery
                          ? `${activeZone.zoneName} · Gratis (${cart?.couponCode})`
                          : activeZone.isFreeDelivery
                          ? `${activeZone.zoneName} · Gratis`
                          : `${activeZone.zoneName} · ${formatGs(deliveryFeeGs)}`
                        : 'Marcá tu ubicación'
                      : 'Gratis'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-neutral-200 pt-3 text-base font-extrabold text-neutral-950">
                  <span>Total a pagar</span>
                  <span>{formatGs(totalGs)}</span>
                </div>
              </div>

              {missingMinGs > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 tabular-nums">
                  Te faltan <strong>{formatGs(missingMinGs)}</strong> para el pedido mínimo de esta zona ({formatGs(effectiveMinOrderGs)}).
                </div>
              )}

              {/* Desktop Submit Button */}
              <div className="hidden lg:block pt-2">
                <Button
                  type="submit"
                  size="lg"
                  disabled={
                    submitting ||
                    missingMinGs > 0 ||
                    restaurant.isPaused ||
                    (fulfillmentType === 'delivery' && !activeZone)
                  }
                  className="w-full justify-between tabular-nums"
                >
                  <span>{submitting ? 'Confirmando...' : 'Confirmar pedido'}</span>
                  <span>{formatGs(totalGs)}</span>
                </Button>
              </div>
            </div>
          </aside>

          {/* Mobile Sticky Submit Bar */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 px-4 py-3 pb-safe backdrop-blur-md lg:hidden">
            <Button
              type="submit"
              size="lg"
              disabled={
                submitting ||
                missingMinGs > 0 ||
                restaurant.isPaused ||
                (fulfillmentType === 'delivery' && !activeZone)
              }
              className="w-full justify-between tabular-nums"
            >
              <span>{submitting ? 'Confirmando...' : 'Confirmar pedido'}</span>
              <span>{formatGs(totalGs)}</span>
            </Button>
          </div>
        </form>
      </main>
    </RestaurantBrandProvider>
  );
};
