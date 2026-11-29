import type { DayOfWeek, Order, PaymentMethod, OrderSource } from '../types';
import { getAsuncionParts } from './datetime';

export type ReportPeriodPreset = 'today' | '7d' | '30d' | 'this_month' | 'custom';

export interface DateRangeBounds {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  label: string;
}

/**
 * Computes inclusive period bounds and matching previous period bounds in America/Asuncion.
 */
export function resolveReportDateRange(
  preset: ReportPeriodPreset,
  customFrom?: string,
  customTo?: string,
  now: Date = new Date()
): DateRangeBounds {
  const parts = getAsuncionParts(now);
  // Construct midnight in America/Asuncion (UTC-3 / UTC-4 approximated cleanly using current offset from parts)
  const localMidnightToday = new Date(`${parts.dateStr}T00:00:00-03:00`).getTime();
  const localEndToday = new Date(`${parts.dateStr}T23:59:59.999-03:00`).getTime();

  let startMs = localMidnightToday;
  let endMs = localEndToday;
  let label = 'Hoy';

  if (preset === '7d') {
    startMs = localMidnightToday - 6 * 86400000;
    label = 'Últimos 7 días';
  } else if (preset === '30d') {
    startMs = localMidnightToday - 29 * 86400000;
    label = 'Últimos 30 días';
  } else if (preset === 'this_month') {
    const firstOfMonth = `${parts.year}-${String(parts.month).padStart(2, '0')}-01`;
    startMs = new Date(`${firstOfMonth}T00:00:00-03:00`).getTime();
    label = 'Este mes';
  } else if (preset === 'custom' && customFrom && customTo) {
    const f = new Date(`${customFrom}T00:00:00-03:00`).getTime();
    const t = new Date(`${customTo}T23:59:59.999-03:00`).getTime();
    if (!Number.isNaN(f) && !Number.isNaN(t) && t >= f) {
      startMs = f;
      endMs = t;
      label = `${customFrom} al ${customTo}`;
    }
  }

  const durationMs = Math.max(86400000, endMs - startMs + 1);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - durationMs + 1;

  return { startMs, endMs, prevStartMs, prevEndMs, label };
}

export function getOrderChannel(order: Order): OrderSource {
  if (order.orderSource) return order.orderSource;
  if (order.isManualOrder) return 'manual';
  if (order.fulfillmentType === 'dine_in' && order.tableNumber) return 'table_qr';
  return 'link';
}

export const CHANNEL_LABELS: Record<OrderSource, string> = {
  link: 'Link directo',
  table_qr: 'QR de mesa',
  manual: 'Pedido manual',
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  pos: 'POS / Tarjeta',
};

function computeAvgDeliveryMinutes(orders: Order[]): number | null {
  const durations: number[] = [];
  for (const o of orders) {
    if (o.status !== 'delivered') continue;
    const deliveredEntry = [...o.statusHistory]
      .reverse()
      .find((h) => h.status === 'delivered');
    if (!deliveredEntry) continue;
    const mins =
      (new Date(deliveredEntry.timestamp).getTime() - new Date(o.createdAt).getTime()) / 60000;
    if (mins > 0 && mins < 240) {
      durations.push(mins);
    }
  }
  if (durations.length === 0) return null;
  return Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
}

function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10; // 1 decimal
}

export interface PeriodReportAnalytics {
  validOrders: Order[];
  kpis: {
    salesGs: number;
    prevSalesGs: number;
    salesDeltaPct: number | null;
    orderCount: number;
    prevOrderCount: number;
    ordersDeltaPct: number | null;
    avgTicketGs: number;
    prevAvgTicketGs: number;
    ticketDeltaPct: number | null;
    avgDeliveryMinutes: number | null;
    prevAvgDeliveryMinutes: number | null;
    deliveryTimeDeltaMinutes: number | null;
  };
  dailySales: Array<{
    dateStr: string;
    label: string;
    salesGs: number;
    orders: number;
  }>;
  heatmap: {
    days: Array<{ dayOfWeek: DayOfWeek; label: string }>;
    hours: number[]; // e.g. 10..23 + 0
    cells: Record<string, { orders: number; salesGs: number }>;
    maxOrders: number;
  };
  topProducts: Array<{
    productId: string;
    name: string;
    quantity: number;
    salesGs: number;
  }>;
  salesByNeighborhood: Array<{
    neighborhood: string;
    orders: number;
    salesGs: number;
  }>;
  salesByPayment: Array<{
    method: PaymentMethod;
    label: string;
    orders: number;
    salesGs: number;
    sharePct: number;
  }>;
  salesByChannel: Array<{
    channel: OrderSource;
    label: string;
    orders: number;
    salesGs: number;
    sharePct: number;
  }>;
}

export function computeReportAnalytics(
  restaurantId: string,
  allOrders: Order[],
  bounds: DateRangeBounds
): PeriodReportAnalytics {
  const validAll = allOrders.filter(
    (o) => o.restaurantId === restaurantId && o.status !== 'rejected' && o.status !== 'cancelled'
  );

  const validOrders = validAll.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= bounds.startMs && t <= bounds.endMs;
  });

  const prevOrders = validAll.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return t >= bounds.prevStartMs && t <= bounds.prevEndMs;
  });

  // 1. KPIs
  const salesGs = validOrders.reduce((s, o) => s + o.totalGs, 0);
  const prevSalesGs = prevOrders.reduce((s, o) => s + o.totalGs, 0);
  const orderCount = validOrders.length;
  const prevOrderCount = prevOrders.length;
  const avgTicketGs = orderCount > 0 ? Math.round(salesGs / orderCount) : 0;
  const prevAvgTicketGs = prevOrderCount > 0 ? Math.round(prevSalesGs / prevOrderCount) : 0;
  const avgDeliveryMinutes = computeAvgDeliveryMinutes(validOrders);
  const prevAvgDeliveryMinutes = computeAvgDeliveryMinutes(prevOrders);
  const deliveryTimeDeltaMinutes =
    avgDeliveryMinutes !== null && prevAvgDeliveryMinutes !== null
      ? avgDeliveryMinutes - prevAvgDeliveryMinutes
      : null;

  // 2. Daily sales series (fill every calendar day in range)
  const dailyMap = new Map<string, { salesGs: number; orders: number }>();
  const dayCount = Math.min(90, Math.max(1, Math.round((bounds.endMs - bounds.startMs) / 86400000) + 1));
  for (let i = 0; i < dayCount; i++) {
    const p = getAsuncionParts(new Date(bounds.startMs + i * 86400000 + 43200000));
    if (!dailyMap.has(p.dateStr)) {
      dailyMap.set(p.dateStr, { salesGs: 0, orders: 0 });
    }
  }
  for (const o of validOrders) {
    const p = getAsuncionParts(new Date(o.createdAt));
    const entry = dailyMap.get(p.dateStr) ?? { salesGs: 0, orders: 0 };
    entry.salesGs += o.totalGs;
    entry.orders += 1;
    dailyMap.set(p.dateStr, entry);
  }
  const dailySales = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateStr, val]) => {
      const [, m, d] = dateStr.split('-');
      return {
        dateStr,
        label: `${d}/${m}`,
        salesGs: val.salesGs,
        orders: val.orders,
      };
    });

  // 3. Heatmap (Mon..Sun x hours 10..23, 00)
  const heatmapDays: Array<{ dayOfWeek: DayOfWeek; label: string }> = [
    { dayOfWeek: 1, label: 'Lun' },
    { dayOfWeek: 2, label: 'Mar' },
    { dayOfWeek: 3, label: 'Mié' },
    { dayOfWeek: 4, label: 'Jue' },
    { dayOfWeek: 5, label: 'Vie' },
    { dayOfWeek: 6, label: 'Sáb' },
    { dayOfWeek: 0, label: 'Dom' },
  ];
  const heatmapHours = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0];
  const cells: Record<string, { orders: number; salesGs: number }> = {};
  let maxOrders = 0;
  for (const o of validOrders) {
    const p = getAsuncionParts(new Date(o.createdAt));
    const key = `${p.dayOfWeek}_${p.hour}`;
    const prev = cells[key] ?? { orders: 0, salesGs: 0 };
    prev.orders += 1;
    prev.salesGs += o.totalGs;
    cells[key] = prev;
    if (prev.orders > maxOrders) maxOrders = prev.orders;
  }

  // 4. Top products
  const prodMap = new Map<string, { productId: string; name: string; quantity: number; salesGs: number }>();
  for (const o of validOrders) {
    for (const item of o.items) {
      const prev = prodMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.name_snapshot,
        quantity: 0,
        salesGs: 0,
      };
      prev.quantity += item.quantity;
      prev.salesGs += item.line_total;
      prodMap.set(item.productId, prev);
    }
  }
  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.quantity - a.quantity || b.salesGs - a.salesGs)
    .slice(0, 8);

  // 5. Sales by neighborhood
  const nbMap = new Map<string, { neighborhood: string; orders: number; salesGs: number }>();
  for (const o of validOrders) {
    const nbName =
      o.fulfillmentType === 'delivery'
        ? o.deliveryAddress?.neighborhood?.trim() || 'Sin barrio'
        : o.fulfillmentType === 'pickup'
        ? 'Retiro en local'
        : 'Salón / Mesa';
    const prev = nbMap.get(nbName) ?? { neighborhood: nbName, orders: 0, salesGs: 0 };
    prev.orders += 1;
    prev.salesGs += o.totalGs;
    nbMap.set(nbName, prev);
  }
  const salesByNeighborhood = Array.from(nbMap.values())
    .sort((a, b) => b.salesGs - a.salesGs)
    .slice(0, 8);

  // 6. Sales by payment method
  const methods: PaymentMethod[] = ['cash', 'transfer', 'pos'];
  const salesByPayment = methods.map((method) => {
    const list = validOrders.filter((o) => o.paymentMethod === method);
    const total = list.reduce((s, o) => s + o.totalGs, 0);
    return {
      method,
      label: PAYMENT_LABELS[method],
      orders: list.length,
      salesGs: total,
      sharePct: salesGs > 0 ? Math.round((total / salesGs) * 100) : 0,
    };
  });

  // 7. Sales by channel
  const channels: OrderSource[] = ['link', 'table_qr', 'manual'];
  const salesByChannel = channels.map((channel) => {
    const list = validOrders.filter((o) => getOrderChannel(o) === channel);
    const total = list.reduce((s, o) => s + o.totalGs, 0);
    return {
      channel,
      label: CHANNEL_LABELS[channel],
      orders: list.length,
      salesGs: total,
      sharePct: orderCount > 0 ? Math.round((list.length / orderCount) * 100) : 0,
    };
  });

  return {
    validOrders,
    kpis: {
      salesGs,
      prevSalesGs,
      salesDeltaPct: computeDeltaPercent(salesGs, prevSalesGs),
      orderCount,
      prevOrderCount,
      ordersDeltaPct: computeDeltaPercent(orderCount, prevOrderCount),
      avgTicketGs,
      prevAvgTicketGs,
      ticketDeltaPct: computeDeltaPercent(avgTicketGs, prevAvgTicketGs),
      avgDeliveryMinutes,
      prevAvgDeliveryMinutes,
      deliveryTimeDeltaMinutes,
    },
    dailySales,
    heatmap: {
      days: heatmapDays,
      hours: heatmapHours,
      cells,
      maxOrders,
    },
    topProducts,
    salesByNeighborhood,
    salesByPayment,
    salesByChannel,
  };
}

export type CashShiftType = 'all' | 'lunch' | 'dinner';

export interface CashClosingSummary {
  dateStr: string;
  shift: CashShiftType;
  totalOrders: number;
  grossSalesGs: number;
  discountsGs: number;
  deliveryFeesGs: number;
  byPayment: Array<{
    method: PaymentMethod;
    label: string;
    orders: number;
    totalGs: number;
  }>;
}

/**
 * Computes shift cash closing (Cierre de caja por turno) in America/Asuncion.
 * Lunch: 06:00–15:59 | Dinner: 16:00–05:59
 */
export function computeCashClosing(
  restaurantId: string,
  allOrders: Order[],
  dateStr: string,
  shift: CashShiftType
): CashClosingSummary {
  const matching = allOrders.filter((o) => {
    if (o.restaurantId !== restaurantId) return false;
    if (o.status === 'rejected' || o.status === 'cancelled') return false;
    const p = getAsuncionParts(new Date(o.createdAt));
    if (p.dateStr !== dateStr) return false;
    if (shift === 'lunch') return p.hour >= 6 && p.hour < 16;
    if (shift === 'dinner') return p.hour >= 16 || p.hour < 6;
    return true;
  });

  const methods: PaymentMethod[] = ['cash', 'transfer', 'pos'];
  const byPayment = methods.map((method) => {
    const sub = matching.filter((o) => o.paymentMethod === method);
    return {
      method,
      label: PAYMENT_LABELS[method],
      orders: sub.length,
      totalGs: sub.reduce((s, o) => s + o.totalGs, 0),
    };
  });

  return {
    dateStr,
    shift,
    totalOrders: matching.length,
    grossSalesGs: matching.reduce((s, o) => s + o.totalGs, 0),
    discountsGs: matching.reduce((s, o) => s + o.discountGs, 0),
    deliveryFeesGs: matching.reduce((s, o) => s + o.deliveryFeeGs, 0),
    byPayment,
  };
}
