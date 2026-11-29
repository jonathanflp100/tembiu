import type {
  Invoice,
  Order,
  PlatformPricing,
  Product,
  Restaurant,
  Subscription,
  SubscriptionStatus,
} from '../types';
import { getAsuncionParts } from './datetime';
import { evaluateSubscriptionRules, getRecurringTotalGs } from '../services/restaurantService';

const getAsuncionDateKey = (date: Date): string => getAsuncionParts(date).dateStr;

export interface ChurnRiskInfo {
  isAtRisk: boolean;
  reason: string;
  category: 'trial_inactive' | 'paying_low_volume' | null;
}

export interface AdminRestaurantRow {
  restaurant: Restaurant;
  subscription: Subscription | null;
  status: SubscriptionStatus;
  effectiveMonthlyGs: number;
  effectivePeriodGs: number;
  signupAt: string;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  ordersLast30d: number;
  ordersLast14d: number;
  ordersToday: number;
  totalOrdersAllTime: number;
  hasMenuUploaded: boolean;
  hasPaidInvoice: boolean;
  churnRisk: ChurnRiskInfo;
}

export interface OnboardingFunnelStep {
  id: 'registered' | 'menu_uploaded' | 'first_order' | 'paid';
  label: string;
  description: string;
  count: number;
  percentOfTotal: number;
  conversionFromPrev: number;
}

export interface DailyOrderVolumePoint {
  dateKey: string;
  label: string;
  orders: number;
  gmvGs: number;
}

export interface AdminDashboardMetrics {
  mrrGs: number;
  arrProjectedGs: number;
  statusCounts: Record<SubscriptionStatus, number>;
  newThisMonth: number;
  cancelledThisMonth: number;
  launchSlotsUsed: number;
  launchSlotsRemaining: number;
  launchMaxSlots: number;
  ordersToday: number;
  ordersThisMonth: number;
  gmvThisMonthGs: number;
  rows: AdminRestaurantRow[];
  atRiskRows: AdminRestaurantRow[];
  funnel: OnboardingFunnelStep[];
  dailyOrdersSeries: DailyOrderVolumePoint[];
}

export const SUBSCRIPTION_STATUS_META: Record<
  SubscriptionStatus,
  { label: string; shortLabel: string; colorClass: string; bgTintClass: string }
> = {
  trial_pending: {
    label: 'Esperando 1er pedido',
    shortLabel: 'Sin 1er pedido',
    colorClass: 'text-sky-700',
    bgTintClass: 'bg-sky-50',
  },
  trial: {
    label: 'En prueba gratis',
    shortLabel: 'Prueba',
    colorClass: 'text-amber-700',
    bgTintClass: 'bg-amber-50',
  },
  active: {
    label: 'Activo',
    shortLabel: 'Activos',
    colorClass: 'text-emerald-700',
    bgTintClass: 'bg-emerald-50',
  },
  past_due: {
    label: 'Pago pendiente (gracia)',
    shortLabel: 'Pago pendiente',
    colorClass: 'text-orange-700',
    bgTintClass: 'bg-orange-50',
  },
  suspended: {
    label: 'Suspendido',
    shortLabel: 'Suspendidos',
    colorClass: 'text-red-700',
    bgTintClass: 'bg-red-50',
  },
  cancelled: {
    label: 'Cancelado',
    shortLabel: 'Cancelados',
    colorClass: 'text-neutral-600',
    bgTintClass: 'bg-neutral-100',
  },
};

export function computeAdminDashboardMetrics(params: {
  restaurants: Restaurant[];
  subscriptions: Subscription[];
  orders: Order[];
  products: Product[];
  invoices: Invoice[];
  pricing: PlatformPricing;
  now?: Date;
}): AdminDashboardMetrics {
  const { restaurants, subscriptions, orders, products, invoices, pricing } = params;
  const now = params.now ?? new Date();
  const nowMs = now.getTime();
  const todayKey = getAsuncionDateKey(now);
  const currentMonthPrefix = todayKey.slice(0, 7); // "YYYY-MM"
  const thirtyDaysAgoMs = nowMs - 30 * 86400000;
  const fourteenDaysAgoMs = nowMs - 14 * 86400000;

  // Filter valid (non-rejected, non-cancelled) orders
  const validOrders = orders.filter(
    (o) => o.status !== 'rejected' && o.status !== 'cancelled'
  );

  const ordersByRest = new Map<string, Order[]>();
  let ordersToday = 0;
  let ordersThisMonth = 0;
  let gmvThisMonthGs = 0;

  for (const o of validOrders) {
    const list = ordersByRest.get(o.restaurantId) ?? [];
    list.push(o);
    ordersByRest.set(o.restaurantId, list);

    const oDateKey = getAsuncionDateKey(new Date(o.createdAt));
    if (oDateKey === todayKey) ordersToday++;
    if (oDateKey.startsWith(currentMonthPrefix)) {
      ordersThisMonth++;
      gmvThisMonthGs += o.totalGs;
    }
  }

  const productCountByRest = new Map<string, number>();
  for (const p of products) {
    if (p.isActive) {
      productCountByRest.set(p.restaurantId, (productCountByRest.get(p.restaurantId) ?? 0) + 1);
    }
  }

  const paidInvoiceByRest = new Set<string>();
  for (const inv of invoices) {
    if (inv.status === 'paid') {
      paidInvoiceByRest.add(inv.restaurantId);
    }
  }

  const statusCounts: Record<SubscriptionStatus, number> = {
    trial_pending: 0,
    trial: 0,
    active: 0,
    past_due: 0,
    suspended: 0,
    cancelled: 0,
  };

  let mrrGs = 0;
  let newThisMonth = 0;
  let cancelledThisMonth = 0;
  let launchSlotsUsed = 0;

  const rows: AdminRestaurantRow[] = restaurants.map((restaurant) => {
    const rawSub = subscriptions.find((s) => s.restaurantId === restaurant.id) ?? null;
    const subscription = rawSub ? evaluateSubscriptionRules(rawSub, now) : null;
    const status: SubscriptionStatus = subscription?.status ?? 'trial_pending';

    statusCounts[status]++;

    const signupAt = subscription?.signup_at ?? restaurant.createdAt;
    if (getAsuncionDateKey(new Date(signupAt)).startsWith(currentMonthPrefix)) {
      newThisMonth++;
    }
    if (
      subscription?.cancelled_at &&
      getAsuncionDateKey(new Date(subscription.cancelled_at)).startsWith(currentMonthPrefix)
    ) {
      cancelledThisMonth++;
    }

    const occupiesLaunchSlot = Boolean(
      subscription &&
        subscription.status !== 'cancelled' &&
        (subscription.is_launch_offer ||
          (subscription.launch_price_until &&
            new Date(subscription.launch_price_until).getTime() > nowMs))
    );
    if (occupiesLaunchSlot) {
      launchSlotsUsed++;
    }

    const effectivePeriodGs = subscription
      ? getRecurringTotalGs(subscription, now, pricing)
      : pricing.monthlyPriceGs;
    const effectiveMonthlyGs =
      subscription?.billingCycle === 'annual'
        ? Math.round(effectivePeriodGs / 12)
        : effectivePeriodGs;

    if (status === 'active') {
      mrrGs += effectiveMonthlyGs;
    }

    const restOrders = ordersByRest.get(restaurant.id) ?? [];
    let firstOrderAt: string | null = null;
    let lastOrderAt: string | null = null;
    let ordersLast30d = 0;
    let ordersLast14d = 0;
    let restOrdersToday = 0;

    for (const o of restOrders) {
      const ts = new Date(o.createdAt).getTime();
      if (!firstOrderAt || ts < new Date(firstOrderAt).getTime()) {
        firstOrderAt = o.createdAt;
      }
      if (!lastOrderAt || ts > new Date(lastOrderAt).getTime()) {
        lastOrderAt = o.createdAt;
      }
      if (ts >= thirtyDaysAgoMs) ordersLast30d++;
      if (ts >= fourteenDaysAgoMs) ordersLast14d++;
      if (getAsuncionDateKey(new Date(o.createdAt)) === todayKey) restOrdersToday++;
    }

    // Churn risk rules:
    // 1) Restaurante en prueba (trial) sin pedidos hace >= 3 días
    // 2) Pagante (active o past_due) con menos de 10 pedidos en 14 días
    let churnRisk: ChurnRiskInfo = { isAtRisk: false, reason: '', category: null };
    if (status === 'trial') {
      const refIso = lastOrderAt ?? subscription?.trial_started_at ?? signupAt;
      const daysSince = Math.floor((nowMs - new Date(refIso).getTime()) / 86400000);
      if (daysSince >= 3) {
        churnRisk = {
          isAtRisk: true,
          category: 'trial_inactive',
          reason: `En prueba sin pedidos hace ${daysSince} días`,
        };
      }
    } else if (status === 'active' || status === 'past_due') {
      if (ordersLast14d < 10) {
        churnRisk = {
          isAtRisk: true,
          category: 'paying_low_volume',
          reason: `Pagante con solo ${ordersLast14d} ${
            ordersLast14d === 1 ? 'pedido' : 'pedidos'
          } en 14 días`,
        };
      }
    }

    return {
      restaurant,
      subscription,
      status,
      effectiveMonthlyGs,
      effectivePeriodGs,
      signupAt,
      firstOrderAt,
      lastOrderAt,
      ordersLast30d,
      ordersLast14d,
      ordersToday: restOrdersToday,
      totalOrdersAllTime: restOrders.length,
      hasMenuUploaded: (productCountByRest.get(restaurant.id) ?? 0) > 0,
      hasPaidInvoice: paidInvoiceByRest.has(restaurant.id),
      churnRisk,
    };
  });

  const atRiskRows = rows.filter((r) => r.churnRisk.isAtRisk);

  // Onboarding Funnel: Se registró -> Subió el menú -> Primer pedido -> Pagó
  const totalRegistered = rows.length;
  const menuUploadedCount = rows.filter((r) => r.hasMenuUploaded).length;
  const firstOrderCount = rows.filter((r) => r.totalOrdersAllTime > 0).length;
  const paidCount = rows.filter((r) => r.hasPaidInvoice).length;

  const pct = (n: number, denom: number) => (denom > 0 ? Math.round((n / denom) * 100) : 0);

  const funnel: OnboardingFunnelStep[] = [
    {
      id: 'registered',
      label: 'Se registró',
      description: 'Creó cuenta en Tembiú',
      count: totalRegistered,
      percentOfTotal: 100,
      conversionFromPrev: 100,
    },
    {
      id: 'menu_uploaded',
      label: 'Subió el menú',
      description: 'Al menos 1 producto activo',
      count: menuUploadedCount,
      percentOfTotal: pct(menuUploadedCount, totalRegistered),
      conversionFromPrev: pct(menuUploadedCount, totalRegistered),
    },
    {
      id: 'first_order',
      label: 'Primer pedido',
      description: 'Recibió 1+ pedido real',
      count: firstOrderCount,
      percentOfTotal: pct(firstOrderCount, totalRegistered),
      conversionFromPrev: pct(firstOrderCount, menuUploadedCount),
    },
    {
      id: 'paid',
      label: 'Pagó su plan',
      description: 'Al menos 1 factura abonada',
      count: paidCount,
      percentOfTotal: pct(paidCount, totalRegistered),
      conversionFromPrev: pct(paidCount, firstOrderCount),
    },
  ];

  // Last 14 days daily platform orders volume
  const dailyMap = new Map<string, { orders: number; gmvGs: number }>();
  const dailyKeys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(nowMs - i * 86400000);
    const key = getAsuncionDateKey(d);
    dailyKeys.push(key);
    dailyMap.set(key, { orders: 0, gmvGs: 0 });
  }
  for (const o of validOrders) {
    const key = getAsuncionDateKey(new Date(o.createdAt));
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.orders++;
      bucket.gmvGs += o.totalGs;
    }
  }
  const dailyOrdersSeries: DailyOrderVolumePoint[] = dailyKeys.map((key) => {
    const [, mm, dd] = key.split('-');
    const bucket = dailyMap.get(key)!;
    return {
      dateKey: key,
      label: `${dd}/${mm}`,
      orders: bucket.orders,
      gmvGs: bucket.gmvGs,
    };
  });

  const launchMaxSlots = Math.max(1, pricing.launchMaxRestaurants);
  const launchSlotsRemaining = Math.max(0, launchMaxSlots - launchSlotsUsed);

  return {
    mrrGs,
    arrProjectedGs: mrrGs * 12,
    statusCounts,
    newThisMonth,
    cancelledThisMonth,
    launchSlotsUsed,
    launchSlotsRemaining,
    launchMaxSlots,
    ordersToday,
    ordersThisMonth,
    gmvThisMonthGs,
    rows,
    atRiskRows,
    funnel,
    dailyOrdersSeries,
  };
}
