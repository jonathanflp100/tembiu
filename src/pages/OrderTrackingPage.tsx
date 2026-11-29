import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ChefHat,
  PackageCheck,
  Bike,
  XCircle,
  MessageCircle,
  Star,
  MapPin,
  Store,
  UtensilsCrossed,
  ArrowLeft,
} from 'lucide-react';
import type { OrderStatus } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { ORDER_STATUS_LABELS, rateOrder } from '../services/orderService';
import { formatGs } from '../lib/currency';
import { formatAsuncionDateTime, formatAsuncionTime } from '../lib/datetime';
import { buildWhatsAppUrl } from '../lib/phone';
import { RestaurantBrandProvider } from '../components/storefront/RestaurantBrandProvider';
import { PWAInstallPrompt } from '../components/pwa/PWAInstallPrompt';
import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';

const DELIVERY_STEPS: Array<{ status: OrderStatus; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { status: 'pending', label: 'Recibido', icon: Clock },
  { status: 'confirmed', label: 'Confirmado', icon: CheckCircle2 },
  { status: 'preparing', label: 'En preparación', icon: ChefHat },
  { status: 'ready', label: 'Listo', icon: PackageCheck },
  { status: 'on_the_way', label: 'En camino', icon: Bike },
  { status: 'delivered', label: 'Entregado', icon: CheckCircle2 },
];

const PICKUP_STEPS: Array<{ status: OrderStatus; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { status: 'pending', label: 'Recibido', icon: Clock },
  { status: 'confirmed', label: 'Confirmado', icon: CheckCircle2 },
  { status: 'preparing', label: 'En preparación', icon: ChefHat },
  { status: 'ready', label: 'Listo', icon: PackageCheck },
  { status: 'delivered', label: 'Entregado', icon: CheckCircle2 },
];

export const OrderTrackingPage: React.FC = () => {
  const { token = '' } = useParams();

  const order = useTembiuStore((s) => s.orders.find((o) => o.trackingToken === token));
  const restaurant = useTembiuStore((s) =>
    order ? s.restaurants.find((r) => r.id === order.restaurantId) : undefined
  );
  const drivers = useTembiuStore((s) => s.drivers);
  const hasDismissedPwa = useTembiuStore((s) =>
    restaurant ? Boolean(s.dismissedPwaPromptSlugs[restaurant.slug]) : false
  );
  const dismissPwaPrompt = useTembiuStore((s) => s.dismissPwaPromptForSlug);

  // Periodic rehydration fallback to complement cross-tab 'storage' event
  useEffect(() => {
    const id = window.setInterval(() => {
      useTembiuStore.persist.rehydrate();
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  const [selectedStars, setSelectedStars] = useState<number>(order?.rating || 0);
  const [ratingComment, setRatingComment] = useState(order?.ratingComment || '');
  const [savingRating, setSavingRating] = useState(false);
  const [ratingSaved, setRatingSaved] = useState(Boolean(order?.rating));

  useEffect(() => {
    if (order?.rating) {
      setSelectedStars(order.rating);
      setRatingSaved(true);
    }
  }, [order?.rating]);

  if (!order || !restaurant) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8590C] text-2xl">
          🍲
        </span>
        <h1 className="mt-4 font-display text-xl font-extrabold text-neutral-950">
          No encontramos ese pedido
        </h1>
        <p className="mt-1 max-w-sm text-sm text-neutral-600">
          Revisá el enlace que recibiste o consultá tus pedidos desde el local.
        </p>
        <Button asChild className="mt-5">
          <Link to="/don-pepe">Ir a Lomitería Don Pepe</Link>
        </Button>
      </div>
    );
  }

  const isFailed = order.status === 'rejected' || order.status === 'cancelled';
  const steps = order.fulfillmentType === 'delivery' ? DELIVERY_STEPS : PICKUP_STEPS;
  const currentStepIndex = steps.findIndex((s) => s.status === order.status);
  const assignedDriver = order.driverId
    ? drivers.find((d) => d.id === order.driverId)
    : undefined;

  const whatsappUrl = buildWhatsAppUrl(
    restaurant.whatsapp,
    `Hola ${restaurant.name}! Te escribo por mi pedido ${order.orderNumber}.`
  );

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStars < 1) return;
    setSavingRating(true);
    try {
      await rateOrder(order.trackingToken, selectedStars, ratingComment);
      setRatingSaved(true);
    } finally {
      setSavingRating(false);
    }
  };

  return (
    <RestaurantBrandProvider restaurant={restaurant}>
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            to={`/${restaurant.slug}`}
            className="inline-flex min-h-[44px] -ml-2 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{restaurant.name}</span>
          </Link>
          <span className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
            {order.orderNumber}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 pb-16 sm:px-6 space-y-5">
        {/* Status Hero Card */}
        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">
                Pedido {order.orderNumber} · {formatAsuncionDateTime(order.createdAt)}
              </p>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
                {ORDER_STATUS_LABELS[order.status]}
              </h1>
            </div>

            {!isFailed && order.status !== 'delivered' && (
              <div className="rounded-xl bg-neutral-100 px-3.5 py-2 text-right tabular-nums">
                <p className="text-[11px] font-medium text-neutral-500">
                  {order.isScheduled ? 'Programado para' : 'Hora estimada'}
                </p>
                <p className="text-base font-extrabold text-neutral-950">
                  {formatAsuncionTime(order.estimatedDeliveryTime)} hs
                </p>
              </div>
            )}
          </div>

          {/* Rejected / Cancelled state with reason and Re-order CTA */}
          {isFailed ? (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-red-900">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <p className="text-sm font-bold">
                    {order.status === 'rejected'
                      ? 'El local no pudo aceptar este pedido'
                      : 'Este pedido fue cancelado'}
                  </p>
                  <p className="mt-1 text-sm text-red-800">
                    Motivo: {order.rejectionReason || order.cancellationReason || 'Sin detalle especificado.'}
                  </p>
                </div>
              </div>

              <Button asChild className="w-full sm:w-auto">
                <Link to={`/${restaurant.slug}`}>Volver a pedir</Link>
              </Button>
            </div>
          ) : (
            /* Live Timeline */
            <ol className="mt-6 space-y-4">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                const isDone = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                const historyMatch = order.statusHistory.find((h) => h.status === step.status);

                return (
                  <li key={step.status} className="relative flex items-start gap-3.5">
                    {idx < steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[17px] top-9 h-6 w-[2px] ${
                          idx < currentStepIndex ? 'bg-[var(--brand-primary)]' : 'bg-neutral-200'
                        }`}
                      />
                    )}
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isCurrent
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-sm'
                          : isDone
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className={`text-sm font-bold ${
                            isDone ? 'text-neutral-950' : 'text-neutral-400'
                          }`}
                        >
                          {step.label}
                        </p>
                        {historyMatch && (
                          <span className="text-xs text-neutral-500 tabular-nums">
                            {formatAsuncionTime(historyMatch.timestamp)} hs
                          </span>
                        )}
                      </div>
                      {step.status === 'on_the_way' && isDone && assignedDriver && (
                        <p className="mt-0.5 text-xs text-neutral-600">
                          Repartidor asignado: <strong>{assignedDriver.name}</strong>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Green WhatsApp CTA */}
          <div className="mt-6 pt-5 border-t border-neutral-100">
            <Button asChild variant="whatsapp" size="lg" className="w-full">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5" />
                <span>Hablar con el local</span>
              </a>
            </Button>
          </div>
        </section>

        {/* Post-delivery 1-5 Star Rating */}
        {order.status === 'delivered' && (
          <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6">
            {ratingSaved ? (
              <div className="text-center space-y-2">
                <div className="flex justify-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-6 w-6 ${
                        star <= selectedStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-neutral-200'
                      }`}
                    />
                  ))}
                </div>
                <h2 className="font-display text-base font-bold text-neutral-950">
                  ¡Gracias por tu calificación!
                </h2>
                <p className="text-xs text-neutral-500">
                  Tu opinión ayuda a {restaurant.name} a mejorar cada día.
                </p>
              </div>
            ) : (
              <form onSubmit={handleRatingSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-neutral-950">
                    ¿Cómo estuvo tu pedido?
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Calificá del 1 al 5 tu experiencia con {restaurant.name}.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedStars(star)}
                      aria-label={`${star} estrellas`}
                      className="flex h-12 w-12 items-center justify-center rounded-xl hover:bg-neutral-50 cursor-pointer"
                    >
                      <Star
                        className={`h-8 w-8 transition-colors ${
                          star <= selectedStars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-neutral-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <Textarea
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value.slice(0, 240))}
                  placeholder="Contanos qué te pareció (opcional)"
                />

                <Button type="submit" disabled={selectedStars < 1 || savingRating}>
                  {savingRating ? 'Enviando...' : 'Enviar calificación'}
                </Button>
              </form>
            )}
          </section>
        )}

        {/* Post-first-order PWA Install Invite */}
        {!hasDismissedPwa && (
          <PWAInstallPrompt
            restaurant={restaurant}
            onDismiss={() => dismissPwaPrompt(restaurant.slug)}
          />
        )}

        {/* Order Details Summary */}
        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-neutral-950">
            Detalle del pedido
          </h2>

          {/* Fulfillment summary */}
          <div className="flex items-start gap-2.5 rounded-xl bg-neutral-50 p-3.5 text-xs text-neutral-700">
            {order.fulfillmentType === 'delivery' ? (
              <>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                <div>
                  <p className="font-bold text-neutral-900">
                    Delivery · Zona {order.deliveryAddress?.zoneName}
                  </p>
                  <p>
                    {order.deliveryAddress?.street} {order.deliveryAddress?.number},{' '}
                    {order.deliveryAddress?.neighborhood}
                  </p>
                  {order.deliveryAddress?.reference && (
                    <p className="text-neutral-500">Ref: {order.deliveryAddress.reference}</p>
                  )}
                </div>
              </>
            ) : order.fulfillmentType === 'pickup' ? (
              <>
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                <div>
                  <p className="font-bold text-neutral-900">Retiro en local</p>
                  <p>{restaurant.address}</p>
                </div>
              </>
            ) : (
              <>
                <UtensilsCrossed className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                <div>
                  <p className="font-bold text-neutral-900">
                    Comer aquí · Mesa {order.tableNumber}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Items */}
          <ul className="divide-y divide-neutral-100 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0">
                <div>
                  <p className="font-semibold text-neutral-900">
                    <span className="tabular-nums">{item.quantity}x</span> {item.name_snapshot}
                  </p>
                  {item.options.length > 0 && (
                    <p className="text-xs text-neutral-500">
                      {item.options
                        .map((o) => (o.quantity > 1 ? `${o.quantity}x ${o.name}` : o.name))
                        .join(', ')}
                    </p>
                  )}
                  {item.note && (
                    <p className="text-xs italic text-neutral-500">“{item.note}”</p>
                  )}
                </div>
                <span className="shrink-0 font-semibold text-neutral-900 tabular-nums">
                  {formatGs(item.line_total)}
                </span>
              </li>
            ))}
          </ul>

          {/* Totals */}
          <div className="space-y-1.5 border-t border-neutral-100 pt-3 text-sm tabular-nums">
            <div className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span>{formatGs(order.subtotalGs)}</span>
            </div>
            {order.discountGs > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Descuento {order.couponCode ? `(${order.couponCode})` : ''}</span>
                <span>-{formatGs(order.discountGs)}</span>
              </div>
            )}
            <div className="flex justify-between text-neutral-600">
              <span>Envío</span>
              <span>{order.deliveryFeeGs > 0 ? formatGs(order.deliveryFeeGs) : 'Gratis'}</span>
            </div>
            <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-base font-extrabold text-neutral-950">
              <span>Total</span>
              <span>{formatGs(order.totalGs)}</span>
            </div>
            <p className="pt-1 text-xs text-neutral-500">
              Pago:{' '}
              {order.paymentMethod === 'cash'
                ? order.cashPayWithGs
                  ? `Efectivo (pagás con ${formatGs(order.cashPayWithGs)}, vuelto ${formatGs(order.cashChangeGs || 0)})`
                  : 'Efectivo'
                : order.paymentMethod === 'transfer'
                ? 'Transferencia bancaria'
                : 'POS en la entrega'}
            </p>
          </div>
        </section>
      </main>
    </RestaurantBrandProvider>
  );
};
