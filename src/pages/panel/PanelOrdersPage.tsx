import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Plus,
  PauseCircle,
  PlayCircle,
  Radio,
  Printer,
  BellRing,
  Sun,
} from 'lucide-react';
import type { Order, PanelUser, Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import { getAsuncionParts } from '../../lib/datetime';
import { cleanPhonePY } from '../../lib/phone';
import { formatGs } from '../../lib/currency';
import {
  panelAlarm,
  requestBrowserNotifications,
  requestScreenWakeLock,
  showNewOrderNotification,
  type WakeLockController,
} from '../../lib/alarm';
import {
  acceptOrderWithEta,
  pauseRestaurantForMinutes,
  resumeRestaurantOrders,
  simulateDemoOrder,
  updateOrderStatus,
} from '../../services';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { OrderCard } from '../../components/panel/OrderCard';
import { OrderDetailDrawer } from '../../components/panel/OrderDetailDrawer';
import { ManualOrderModal } from '../../components/panel/ManualOrderModal';
import { ThermalTicket, type ThermalTicketType } from '../../components/panel/ThermalTicket';

interface PanelOrdersPageProps {
  restaurant: Restaurant;
  panelUser: PanelUser;
}

type KanbanTab = 'new' | 'preparing' | 'ready' | 'delivered';

export const PanelOrdersPage: React.FC<PanelOrdersPageProps> = ({
  restaurant,
  panelUser,
}) => {
  const allOrders = useTembiuStore((s) => s.orders);
  const allProducts = useTembiuStore((s) => s.products);
  const allDrivers = useTembiuStore((s) => s.drivers);
  const acknowledgedOrderIds = useTembiuStore((s) => s.acknowledgedOrderIds);
  const acknowledgeOrder = useTembiuStore((s) => s.acknowledgeOrder);
  const printerSettings = useTembiuStore((s) => s.printerSettings);
  const setPrinterSettings = useTembiuStore((s) => s.setPrinterSettings);

  // Shift state (audio unlock + Wake Lock)
  const [shiftActive, setShiftActive] = useState(() => panelAlarm.getIsUnlocked());
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockController | null>(null);

  // Demo mode (1 new order every 40s)
  const [demoMode, setDemoMode] = useState(false);
  const [demoCountdown, setDemoCountdown] = useState(40);

  // UI state
  const [mobileTab, setMobileTab] = useState<KanbanTab>('new');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [printJob, setPrintJob] = useState<{
    order: Order;
    type: ThermalTicketType;
  } | null>(null);

  // Periodic clock tick for pause countdown & cross-tab sync safety net
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
      useTembiuStore.persist.rehydrate();
    }, 2500);
    return () => window.clearInterval(id);
  }, []);

  // Auto-resume restaurant if 30-min pause timer expired
  useEffect(() => {
    if (restaurant.isPaused && restaurant.pausedUntil) {
      if (nowTick >= new Date(restaurant.pausedUntil).getTime()) {
        resumeRestaurantOrders(restaurant.id);
      }
    }
  }, [nowTick, restaurant.id, restaurant.isPaused, restaurant.pausedUntil]);

  const restaurantOrders = useMemo(
    () => allOrders.filter((o) => o.restaurantId === restaurant.id),
    [allOrders, restaurant.id]
  );

  const restaurantProducts = useMemo(
    () => allProducts.filter((p) => p.restaurantId === restaurant.id),
    [allProducts, restaurant.id]
  );

  const restaurantDrivers = useMemo(
    () => allDrivers.filter((d) => d.restaurantId === restaurant.id),
    [allDrivers, restaurant.id]
  );

  // Customer order count map (for "Cliente nuevo" vs "5º pedido")
  const orderCountByPhone = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of restaurantOrders) {
      if (o.status === 'rejected' || o.status === 'cancelled') continue;
      const phone = cleanPhonePY(o.customerPhone);
      counts[phone] = (counts[phone] || 0) + 1;
    }
    return counts;
  }, [restaurantOrders]);

  // Split into 4 Kanban columns
  const todayAsuncion = getAsuncionParts(new Date(nowTick)).dateStr;

  const columns = useMemo(() => {
    const pending: Order[] = [];
    const preparing: Order[] = [];
    const readyOrWay: Order[] = [];
    const deliveredToday: Order[] = [];

    for (const o of restaurantOrders) {
      if (o.status === 'pending') {
        pending.push(o);
      } else if (o.status === 'confirmed' || o.status === 'preparing') {
        preparing.push(o);
      } else if (o.status === 'ready' || o.status === 'on_the_way') {
        readyOrWay.push(o);
      } else if (
        o.status === 'delivered' &&
        getAsuncionParts(new Date(o.createdAt)).dateStr === todayAsuncion
      ) {
        deliveredToday.push(o);
      }
    }

    return {
      new: pending,
      preparing,
      ready: readyOrWay,
      delivered: deliveredToday,
    };
  }, [restaurantOrders, todayAsuncion]);

  // Unacknowledged pending orders -> drive alarm loop + flashing tab title + notifications
  const unacknowledgedPending = useMemo(
    () => columns.new.filter((o) => !acknowledgedOrderIds[o.id]),
    [columns.new, acknowledgedOrderIds]
  );

  const seenPendingIdsRef = useRef<Set<string>>(new Set(columns.new.map((o) => o.id)));

  // Trigger browser notification for brand-new pending orders (including cross-tab!)
  useEffect(() => {
    for (const o of columns.new) {
      if (!seenPendingIdsRef.current.has(o.id)) {
        seenPendingIdsRef.current.add(o.id);
        showNewOrderNotification(o.orderNumber, o.customerName, formatGs(o.totalGs));
      }
    }
  }, [columns.new]);

  // Manage looping Web Audio alarm
  useEffect(() => {
    if (shiftActive && unacknowledgedPending.length > 0) {
      panelAlarm.startLoop();
    } else {
      panelAlarm.stopLoop();
    }
    return () => {
      panelAlarm.stopLoop();
    };
  }, [shiftActive, unacknowledgedPending.length]);

  // Flashing tab title "(1) Nuevo pedido"
  useEffect(() => {
    const baseTitle = `${restaurant.name} · Panel de pedidos`;
    if (unacknowledgedPending.length === 0) {
      document.title = baseTitle;
      return;
    }

    let flash = true;
    const alertTitle = `(${unacknowledgedPending.length}) Nuevo pedido`;
    document.title = alertTitle;
    const id = window.setInterval(() => {
      flash = !flash;
      document.title = flash ? alertTitle : baseTitle;
    }, 900);

    return () => {
      window.clearInterval(id);
      document.title = baseTitle;
    };
  }, [unacknowledgedPending.length, restaurant.name]);

  // Re-acquire Wake Lock when returning to tab during active shift
  useEffect(() => {
    const handleVisibility = async () => {
      if (document.visibilityState === 'visible' && shiftActive) {
        const wl = await requestScreenWakeLock();
        wakeLockRef.current = wl;
        setWakeLockActive(wl.active);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [shiftActive]);

  // Demo mode: simulate a new pending order every 40 seconds
  useEffect(() => {
    if (!demoMode) {
      setDemoCountdown(40);
      return;
    }

    // Countdown tick every second
    const secTimer = window.setInterval(() => {
      setDemoCountdown((prev) => {
        if (prev <= 1) {
          simulateDemoOrder(restaurant.id);
          return 40;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(secTimer);
  }, [demoMode, restaurant.id]);

  const handleToggleShift = async () => {
    if (shiftActive) {
      panelAlarm.stopLoop();
      await wakeLockRef.current?.release();
      wakeLockRef.current = null;
      setWakeLockActive(false);
      setShiftActive(false);
      return;
    }

    await panelAlarm.unlockAudio();
    await requestBrowserNotifications();
    const wl = await requestScreenWakeLock();
    wakeLockRef.current = wl;
    setWakeLockActive(wl.active);
    setShiftActive(true);
  };

  const triggerPrint = useCallback((order: Order, type: ThermalTicketType) => {
    setPrintJob({ order, type });
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  const handleAcknowledgeAndOpen = (order: Order) => {
    if (order.status === 'pending' && !acknowledgedOrderIds[order.id]) {
      acknowledgeOrder(order.id);
    }
    setSelectedOrderId(order.id);
  };

  const handleAcceptOrder = async (order: Order, eta: 20 | 30 | 45 | 60) => {
    const updated = await acceptOrderWithEta(order.id, eta, panelUser.name);
    if (printerSettings.autoPrintOnAccept) {
      triggerPrint(updated, 'kitchen');
    }
  };

  const handleRejectOrder = async (order: Order, reason: string) => {
    acknowledgeOrder(order.id);
    await updateOrderStatus(order.id, 'rejected', {
      reason,
      actor: panelUser.name,
    });
  };

  const handleToggleDemo = async () => {
    if (!demoMode) {
      setDemoMode(true);
      setDemoCountdown(40);
      // Immediately inject one demo order so user experiences the alarm & flow right away
      await simulateDemoOrder(restaurant.id);
    } else {
      setDemoMode(false);
    }
  };

  const selectedOrder = selectedOrderId
    ? restaurantOrders.find((o) => o.id === selectedOrderId) ?? null
    : null;

  const pauseMinutesLeft =
    restaurant.isPaused && restaurant.pausedUntil
      ? Math.max(1, Math.ceil((new Date(restaurant.pausedUntil).getTime() - nowTick) / 60000))
      : null;

  const columnDefs: Array<{
    key: KanbanTab;
    title: string;
    orders: Order[];
    accent: string;
  }> = [
    { key: 'new', title: 'Nuevos', orders: columns.new, accent: 'text-red-700' },
    { key: 'preparing', title: 'En preparación', orders: columns.preparing, accent: 'text-amber-700' },
    { key: 'ready', title: 'Listos / En camino', orders: columns.ready, accent: 'text-blue-700' },
    { key: 'delivered', title: 'Entregados hoy', orders: columns.delivered, accent: 'text-emerald-700' },
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top Operations Header */}
      <div className="border-b border-neutral-200 bg-white px-4 py-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
              Pedidos en vivo
            </h1>
            <p className="text-xs text-neutral-500">
              {restaurant.name} ·{' '}
              {unacknowledgedPending.length > 0 ? (
                <span className="font-bold text-red-600">
                  {unacknowledgedPending.length} sin leer (tocá la tarjeta para silenciar)
                </span>
              ) : (
                <span>Todo al día</span>
              )}
            </p>
          </div>

          {/* Primary Operations Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Big Iniciar Turno Button */}
            <Button
              type="button"
              size="lg"
              onClick={handleToggleShift}
              className={
                shiftActive
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-[#E8590C] hover:bg-[#C94A07] text-white'
              }
            >
              {shiftActive ? (
                <>
                  <Volume2 className="h-5 w-5" />
                  <span>Turno activo</span>
                </>
              ) : (
                <>
                  <BellRing className="h-5 w-5" />
                  <span>Iniciar turno</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => setManualModalOpen(true)}
            >
              <Plus className="h-4 w-4 text-[#E8590C]" />
              <span>Nuevo pedido</span>
            </Button>

            {restaurant.isPaused ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => resumeRestaurantOrders(restaurant.id)}
                className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              >
                <PlayCircle className="h-4 w-4 text-amber-700" />
                <span>
                  Reanudar{pauseMinutesLeft ? ` (${pauseMinutesLeft}m)` : ''}
                </span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => pauseRestaurantForMinutes(restaurant.id, 30)}
              >
                <PauseCircle className="h-4 w-4 text-amber-600" />
                <span>Pausar pedidos 30 min</span>
              </Button>
            )}

            <Button
              type="button"
              variant={demoMode ? 'destructive' : 'secondary'}
              onClick={handleToggleDemo}
              className="tabular-nums"
            >
              <Radio className="h-4 w-4" />
              <span>
                {demoMode ? `Modo demo (${demoCountdown}s)` : 'Modo demo'}
              </span>
            </Button>
          </div>
        </div>

        {/* Secondary Compact Bar: Shift Audio/WakeLock status + Thermal Printer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-neutral-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              {shiftActive ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-neutral-400" />
              )}
              {shiftActive
                ? 'Alarma sonora activada'
                : 'Tocá “Iniciar turno” para activar sonido y pantalla siempre encendida'}
            </span>
            {shiftActive && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <Sun className="h-3.5 w-3.5" />
                {wakeLockActive ? 'Wake Lock activo' : 'Turno iniciado'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="auto-print-toggle"
                checked={printerSettings.autoPrintOnAccept}
                onCheckedChange={(checked) =>
                  setPrinterSettings({ autoPrintOnAccept: checked === true })
                }
              />
              <label
                htmlFor="auto-print-toggle"
                className="font-medium text-neutral-700 cursor-pointer select-none"
              >
                Imprimir automático al aceptar
              </label>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 p-0.5">
              <Printer className="ml-1.5 h-3.5 w-3.5 text-neutral-500" />
              {(['58mm', '80mm'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setPrinterSettings({ paperWidth: w })}
                  className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    printerSettings.paperWidth === w
                      ? 'bg-white text-neutral-950 shadow-sm'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Tabs with Counter */}
      <div className="border-b border-neutral-200 bg-white px-3 py-2 lg:hidden">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-neutral-100 p-1">
          {columnDefs.map((col) => {
            const active = mobileTab === col.key;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => setMobileTab(col.key)}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg px-1 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  active ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
                }`}
              >
                <span className="truncate max-w-full">{col.title.split(' ')[0]}</span>
                <span className={`text-xs font-extrabold tabular-nums ${col.accent}`}>
                  {col.orders.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kanban Board (4 cols on desktop, active tab on mobile) */}
      <div className="flex-1 p-4 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-4 items-start">
          {columnDefs.map((col) => {
            const hiddenOnMobile = mobileTab !== col.key ? 'hidden lg:block' : 'block';
            return (
              <section
                key={col.key}
                className={`${hiddenOnMobile} rounded-2xl border border-neutral-200/80 bg-neutral-100/70 p-3 space-y-3`}
              >
                <header className="flex items-center justify-between px-1">
                  <h2 className="font-display text-sm font-extrabold text-neutral-900">
                    {col.title}
                  </h2>
                  <span className={`text-xs font-extrabold tabular-nums ${col.accent}`}>
                    {col.orders.length}
                  </span>
                </header>

                {col.orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-300/80 bg-white/50 px-3 py-8 text-center text-xs text-neutral-500">
                    Sin pedidos en esta columna
                  </div>
                ) : (
                  <div className="space-y-3">
                    {col.orders.map((order) => (
                      <OrderCard
                        key={order.id}
                        order={order}
                        customerOrderCount={
                          orderCountByPhone[cleanPhonePY(order.customerPhone)] || 1
                        }
                        isUnacknowledged={
                          order.status === 'pending' && !acknowledgedOrderIds[order.id]
                        }
                        onAcknowledgeAndOpen={handleAcknowledgeAndOpen}
                        onAcceptWithEta={handleAcceptOrder}
                        onRejectWithReason={handleRejectOrder}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Order Detail Drawer */}
      <OrderDetailDrawer
        order={selectedOrder}
        restaurant={restaurant}
        drivers={restaurantDrivers}
        products={restaurantProducts}
        panelUser={panelUser}
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
        onPrint={triggerPrint}
      />

      {/* Manual Phone/Counter Order Modal */}
      <ManualOrderModal
        open={manualModalOpen}
        onOpenChange={setManualModalOpen}
        restaurant={restaurant}
        products={restaurantProducts}
        panelUser={panelUser}
        onOrderCreated={(created) => {
          setSelectedOrderId(created.id);
          if (printerSettings.autoPrintOnAccept) {
            triggerPrint(created, 'kitchen');
          }
        }}
      />

      {/* Hidden Thermal Print Container */}
      <ThermalTicket
        order={printJob?.order ?? null}
        restaurant={restaurant}
        type={printJob?.type ?? 'kitchen'}
        paperWidth={printerSettings.paperWidth}
      />
    </div>
  );
};
