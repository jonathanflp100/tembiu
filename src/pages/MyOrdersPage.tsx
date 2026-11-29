import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  MapPin,
  RotateCcw,
  LogOut,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import type { Order } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { RestaurantBrandProvider } from '../components/storefront/RestaurantBrandProvider';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { cleanPhonePY, formatPhonePY, isValidPhonePY } from '../lib/phone';
import { formatGs } from '../lib/currency';
import { formatAsuncionDateTime } from '../lib/datetime';
import { generateId } from '../lib/utils';
import { ORDER_STATUS_LABELS, verifyCustomerOtp } from '../services';

export const MyOrdersPage: React.FC = () => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();

  const restaurant = useTembiuStore((s) =>
    s.restaurants.find((r) => r.slug.toLowerCase() === slug.toLowerCase())
  );
  const authPhone = useTembiuStore((s) => s.authenticatedCustomerPhone);
  const setAuthPhone = useTembiuStore((s) => s.setAuthenticatedCustomerPhone);
  const customers = useTembiuStore((s) => s.customers);
  const allOrders = useTembiuStore((s) => s.orders);
  const allProducts = useTembiuStore((s) => s.products);
  const addToCart = useTembiuStore((s) => s.addToCart);

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneInput, setPhoneInput] = useState('0981 123 456');
  const [otpInput, setOtpInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const customer = useMemo(() => {
    if (!restaurant || !authPhone) return null;
    const cleaned = cleanPhonePY(authPhone);
    return (
      customers.find(
        (c) => c.restaurantId === restaurant.id && cleanPhonePY(c.phone) === cleaned
      ) ?? null
    );
  }, [customers, restaurant, authPhone]);

  const customerOrders = useMemo(() => {
    if (!restaurant || !authPhone) return [];
    const cleaned = cleanPhonePY(authPhone);
    return allOrders.filter(
      (o) => o.restaurantId === restaurant.id && cleanPhonePY(o.customerPhone) === cleaned
    );
  }, [allOrders, restaurant, authPhone]);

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

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleaned = cleanPhonePY(phoneInput);
    if (!isValidPhonePY(cleaned)) {
      setAuthError('Ingresá un número de WhatsApp válido (ej: 0981 123 456).');
      return;
    }
    setStep('otp');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await verifyCustomerOtp(phoneInput, otpInput);
    if (!res.verified) {
      setAuthError(res.message || 'Código inválido.');
      return;
    }
    setAuthPhone(cleanPhonePY(phoneInput));
  };

  const handleRepeatOrder = (order: Order) => {
    const restProducts = allProducts.filter((p) => p.restaurantId === restaurant.id);
    for (const item of order.items) {
      const prod = restProducts.find((p) => p.id === item.productId && p.isActive && !p.isSoldOut);
      if (!prod) continue;
      addToCart(restaurant.id, {
        cartItemId: generateId('ci'),
        productId: prod.id,
        quantity: item.quantity,
        selectedOptions: item.options.map((o) => ({
          optionGroupId: o.optionGroupId,
          optionId: o.optionId,
          quantity: o.quantity,
        })),
        note: item.note || '',
      });
    }
    navigate(`/${restaurant.slug}?carrito=1`);
  };

  const stampsRequired = restaurant.loyaltyStampsRequired || 8;
  const currentStamps = customer?.loyaltyStamps ?? 0;

  return (
    <RestaurantBrandProvider restaurant={restaurant}>
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to={`/${restaurant.slug}`}
            className="inline-flex min-h-[44px] -ml-2 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al menú</span>
          </Link>

          {authPhone && (
            <button
              type="button"
              onClick={() => {
                setAuthPhone(null);
                setStep('phone');
                setOtpInput('');
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 pb-16 sm:px-6">
        {!authPhone ? (
          <div className="mx-auto max-w-md rounded-2xl border border-neutral-200/80 bg-white p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl"
                style={{ backgroundColor: restaurant.primaryColor }}
              >
                {restaurant.logoEmoji}
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-neutral-950">
                  Mis pedidos en {restaurant.shortName}
                </h1>
                <p className="text-xs text-neutral-500">
                  Ingresá con tu WhatsApp para ver historial, direcciones y sellos.
                </p>
              </div>
            </div>

            {authError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {authError}
              </p>
            )}

            {step === 'phone' ? (
              <form onSubmit={handleRequestCode} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="myorders-phone">Tu número de WhatsApp</Label>
                  <Input
                    id="myorders-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(formatPhonePY(e.target.value))}
                    placeholder="0981 123 456"
                  />
                  <p className="text-xs text-neutral-500">
                    Cliente demo: <strong>0981 123 456</strong> (Sofía Benítez)
                  </p>
                </div>
                <Button type="submit" size="lg" className="w-full">
                  Enviar código por WhatsApp
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-xs text-neutral-700 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Te enviamos un código de 4 dígitos al <strong>{phoneInput}</strong>. (Demo: ingresá <strong>1234</strong>)
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="myorders-otp">Código de 4 dígitos</Label>
                  <Input
                    id="myorders-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    autoFocus
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1234"
                    className="text-center text-lg font-bold tracking-[0.4em] tabular-nums"
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setStep('phone');
                      setAuthError(null);
                    }}
                  >
                    Cambiar número
                  </Button>
                  <Button type="submit" className="flex-1">
                    Ingresar
                  </Button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-neutral-950">
                Hola, {customer?.name || formatPhonePY(authPhone)}
              </h1>
              <p className="text-sm text-neutral-500">
                WhatsApp {formatPhonePY(authPhone)}
              </p>
            </div>

            {/* Loyalty Stamps Card */}
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-neutral-950">
                    <Award className="h-5 w-5 text-[var(--brand-primary)]" />
                    <span>Sellos de fidelidad</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    Juntá {stampsRequired} pedidos y ganá: <strong>{restaurant.loyaltyRewardLabel}</strong>
                  </p>
                </div>
                <span className="text-sm font-extrabold text-[var(--brand-primary)] tabular-nums">
                  {currentStamps}/{stampsRequired}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
                {Array.from({ length: stampsRequired }).map((_, idx) => {
                  const earned = idx < currentStamps;
                  return (
                    <div
                      key={idx}
                      className={`flex h-12 items-center justify-center rounded-xl border text-lg transition-colors ${
                        earned
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]'
                          : 'border-dashed border-neutral-200 bg-neutral-50 opacity-45'
                      }`}
                    >
                      {earned ? restaurant.logoEmoji : idx + 1}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Saved Addresses */}
            {customer && customer.savedAddresses.length > 0 && (
              <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-neutral-950">
                  Direcciones guardadas
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {customer.savedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3.5 text-xs space-y-0.5"
                    >
                      <p className="flex items-center gap-1.5 font-bold text-neutral-900">
                        <MapPin className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                        <span>{addr.label} · {addr.neighborhood}</span>
                      </p>
                      <p className="text-neutral-700">
                        {addr.street} {addr.number}
                      </p>
                      <p className="text-neutral-500">Ref: {addr.reference}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Past Orders */}
            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-neutral-950">
                Pedidos anteriores ({customerOrders.length})
              </h2>

              {customerOrders.length === 0 ? (
                <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center">
                  <p className="text-sm text-neutral-600">
                    Todavía no hiciste pedidos en {restaurant.name} con este número.
                  </p>
                  <Button asChild className="mt-4">
                    <Link to={`/${restaurant.slug}`}>Hacer mi primer pedido</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {customerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-2xl border border-neutral-200/80 bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold text-neutral-950 tabular-nums">
                            {ord.orderNumber}
                          </span>
                          <span className="mx-2 text-neutral-300">·</span>
                          <span className="text-xs font-semibold text-neutral-700">
                            {ORDER_STATUS_LABELS[ord.status]}
                          </span>
                          <p className="text-xs text-neutral-500">
                            {formatAsuncionDateTime(ord.createdAt)}
                          </p>
                        </div>

                        <span className="text-base font-extrabold text-neutral-950 tabular-nums">
                          {formatGs(ord.totalGs)}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-600 line-clamp-2">
                        {ord.items
                          .map((i) => `${i.quantity}x ${i.name_snapshot}`)
                          .join(' · ')}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleRepeatOrder(ord)}
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span>Repetir pedido</span>
                        </Button>
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/pedido/${ord.trackingToken}`}>
                            <ExternalLink className="h-4 w-4" />
                            <span>Ver seguimiento</span>
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </RestaurantBrandProvider>
  );
};
