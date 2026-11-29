import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ChefHat,
  Bike,
  Store,
  UtensilsCrossed,
  LogOut,
  Flame,
} from 'lucide-react';
import type { Order, PanelUser, Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import { formatAsuncionTime } from '../../lib/datetime';
import { canAccessPanelSection } from '../../services/authService';
import { markKitchenOrderReady, updateOrderStatus } from '../../services/orderService';

interface PanelKitchenPageProps {
  restaurant: Restaurant;
  panelUser: PanelUser;
}

function formatPrepTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Fullscreen Kitchen Display System (/panel/cocina).
 * Strictly displays ZERO prices/monetary values.
 */
export const PanelKitchenPage: React.FC<PanelKitchenPageProps> = ({
  restaurant,
  panelUser,
}) => {
  const navigate = useNavigate();
  const allOrders = useTembiuStore((s) => s.orders);
  const setPanelUser = useTembiuStore((s) => s.setPanelUser);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
      useTembiuStore.persist.rehydrate();
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Orders in kitchen (confirmed & preparing), sorted oldest first (FIFO)
  const kitchenOrders = useMemo(() => {
    return allOrders
      .filter(
        (o) =>
          o.restaurantId === restaurant.id &&
          (o.status === 'confirmed' || o.status === 'preparing')
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [allOrders, restaurant.id]);

  const canGoBackToPanel = canAccessPanelSection(panelUser.role, 'pedidos');

  const handleStartPrep = async (order: Order) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, 'preparing', { actor: panelUser.name });
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkReady = async (order: Order) => {
    setBusyId(order.id);
    try {
      await markKitchenOrderReady(order.id, panelUser.name);
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = () => {
    setPanelUser(null);
    navigate('/panel', { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#12100E] text-white">
      {/* Fullscreen KDS Top Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/10 bg-[#1B1714] px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          {canGoBackToPanel && (
            <Link
              to="/panel/pedidos"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8 text-white hover:bg-white/15 transition-colors"
              title="Volver a Pedidos"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          )}
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8590C] text-xl">
            <ChefHat className="h-5 w-5 text-white" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-extrabold tracking-tight truncate">
              Cocina · {restaurant.name}
            </h1>
            <p className="text-xs text-neutral-400 tabular-nums">
              {kitchenOrders.length} {kitchenOrders.length === 1 ? 'comanda pendiente' : 'comandas pendientes'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-lg font-bold text-neutral-200 tabular-nums">
            {formatAsuncionTime(new Date(nowMs))} hs
          </span>

          {!canGoBackToPanel && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Comandas Grid */}
      <main className="flex-1 p-4 sm:p-6">
        {kitchenOrders.length === 0 ? (
          <div className="flex h-[70vh] flex-col items-center justify-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/6 text-neutral-400">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-extrabold text-white">
              Cocina despejada
            </h2>
            <p className="mt-1.5 text-sm text-neutral-400">
              Cuando se acepte un pedido aparecerá acá automáticamente.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 items-start">
            {kitchenOrders.map((order) => {
              const confirmedEntry = order.statusHistory.find((h) => h.status === 'confirmed');
              const startTs = confirmedEntry
                ? new Date(confirmedEntry.timestamp).getTime()
                : new Date(order.createdAt).getTime();
              const elapsedMs = Math.max(0, nowMs - startTs);
              const elapsedMin = elapsedMs / 60000;
              const isLate = elapsedMin >= 20;
              const isWarning = elapsedMin >= 12 && !isLate;

              const FulfillmentIcon =
                order.fulfillmentType === 'delivery'
                  ? Bike
                  : order.fulfillmentType === 'pickup'
                  ? Store
                  : UtensilsCrossed;

              const fulfillmentText =
                order.fulfillmentType === 'delivery'
                  ? 'DELIVERY'
                  : order.fulfillmentType === 'pickup'
                  ? 'RETIRO'
                  : `MESA ${order.tableNumber || ''}`;

              return (
                <article
                  key={order.id}
                  className={`flex flex-col rounded-2xl border-2 bg-[#1D1916] overflow-hidden ${
                    isLate
                      ? 'border-red-500'
                      : isWarning
                      ? 'border-amber-500'
                      : order.status === 'preparing'
                      ? 'border-[#E8590C]'
                      : 'border-white/15'
                  }`}
                >
                  {/* Card Header */}
                  <div
                    className={`flex items-center justify-between gap-2 px-4 py-3 ${
                      isLate
                        ? 'bg-red-600/25'
                        : isWarning
                        ? 'bg-amber-500/20'
                        : 'bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-2xl font-black tracking-tight tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white/12 px-2 py-1 text-xs font-bold">
                        <FulfillmentIcon className="h-3.5 w-3.5" />
                        {fulfillmentText}
                      </span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-mono text-base font-extrabold tabular-nums ${
                        isLate
                          ? 'bg-red-600 text-white'
                          : isWarning
                          ? 'bg-amber-400 text-black'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      <Clock className="h-4 w-4" />
                      {formatPrepTimer(elapsedMs)}
                    </div>
                  </div>

                  {/* Scheduled banner if applicable */}
                  {order.isScheduled && order.scheduledFor && (
                    <div className="bg-amber-400 px-4 py-1.5 text-xs font-black uppercase text-black tabular-nums">
                      PROGRAMADO PARA LAS {formatAsuncionTime(order.scheduledFor)} HS
                    </div>
                  )}

                  {/* Items (LARGE TEXT, NO PRICES!) */}
                  <div className="flex-1 divide-y divide-white/10 px-4 py-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="py-3 space-y-1.5">
                        <p className="text-xl font-extrabold leading-snug text-white">
                          <span className="mr-2 inline-block rounded-lg bg-[#E8590C] px-2 py-0.5 font-mono text-lg tabular-nums">
                            {item.quantity}x
                          </span>
                          {item.name_snapshot}
                        </p>

                        {item.options.length > 0 && (
                          <ul className="pl-11 space-y-1 text-base font-semibold text-neutral-300">
                            {item.options.map((opt) => (
                              <li key={`${opt.optionGroupId}_${opt.optionId}`}>
                                + {opt.quantity > 1 ? `${opt.quantity}x ` : ''}
                                {opt.name}
                              </li>
                            ))}
                          </ul>
                        )}

                        {item.note && (
                          <div className="mt-2 rounded-xl bg-amber-300 px-3 py-2 text-base font-black uppercase tracking-wide text-black">
                            {item.note}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Action Footer */}
                  <div className="border-t border-white/10 p-3 flex gap-2">
                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleStartPrep(order)}
                        className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 text-base font-extrabold text-black hover:bg-amber-400 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                      >
                        <Flame className="h-5 w-5" />
                        <span>Preparar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleMarkReady(order)}
                      className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-base font-extrabold text-black hover:bg-emerald-400 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <span>Listo</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
