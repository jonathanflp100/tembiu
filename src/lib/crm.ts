import type { Customer, Order } from '../types';
import { DAY_NAMES_ES, getAsuncionParts } from './datetime';
import { cleanPhonePY } from './phone';

export type CustomerSegment =
  | 'vip'
  | 'frecuente'
  | 'en_riesgo'
  | 'perdido'
  | 'nuevo'
  | 'regular';

export interface SegmentMeta {
  id: CustomerSegment;
  label: string;
  shortDesc: string;
  textClass: string;
  dotClass: string;
}

export const SEGMENT_META: Record<CustomerSegment, SegmentMeta> = {
  vip: {
    id: 'vip',
    label: 'VIP',
    shortDesc: 'Top 10% que más gasta',
    textClass: 'text-amber-800',
    dotClass: 'bg-amber-500',
  },
  frecuente: {
    id: 'frecuente',
    label: 'Frecuente',
    shortDesc: '4+ pedidos en los últimos 60 días',
    textClass: 'text-emerald-700',
    dotClass: 'bg-emerald-600',
  },
  en_riesgo: {
    id: 'en_riesgo',
    label: 'En riesgo',
    shortDesc: 'Pedía cada semana y hace 21+ días no pide',
    textClass: 'text-orange-700',
    dotClass: 'bg-orange-500',
  },
  perdido: {
    id: 'perdido',
    label: 'Perdido',
    shortDesc: '60+ días sin pedir',
    textClass: 'text-red-700',
    dotClass: 'bg-red-500',
  },
  nuevo: {
    id: 'nuevo',
    label: 'Nuevo',
    shortDesc: '1 pedido en los últimos 30 días',
    textClass: 'text-sky-700',
    dotClass: 'bg-sky-500',
  },
  regular: {
    id: 'regular',
    label: 'Habitual',
    shortDesc: 'Cliente activo',
    textClass: 'text-neutral-600',
    dotClass: 'bg-neutral-400',
  },
};

export interface CustomerInsight {
  customer: Customer;
  validOrders: Order[];
  totalOrders: number;
  totalSpentGs: number;
  avgTicketGs: number;
  lastOrderAt?: string;
  daysSinceLastOrder: number | null;
  segments: CustomerSegment[];
  primarySegment: CustomerSegment;
  favoriteProducts: Array<{
    productId: string;
    name: string;
    emoji?: string;
    quantity: number;
    totalGs: number;
  }>;
  peakPattern: {
    dayLabel: string;
    hourRange: string;
    count: number;
  } | null;
}

/**
 * Computes rich CRM insights and automatic segments for all customers of a single restaurant.
 * Each restaurant's customers are completely isolated by restaurantId + normalized phone.
 */
export function computeCustomerInsights(
  restaurantId: string,
  customers: Customer[],
  orders: Order[],
  now: Date = new Date()
): CustomerInsight[] {
  const nowMs = now.getTime();
  const restCustomers = customers.filter((c) => c.restaurantId === restaurantId);
  const restOrders = orders.filter(
    (o) => o.restaurantId === restaurantId && o.status !== 'rejected' && o.status !== 'cancelled'
  );

  // Group valid orders by customerId or normalized phone
  const ordersByPhone = new Map<string, Order[]>();
  for (const order of restOrders) {
    const phoneKey = cleanPhonePY(order.customerPhone);
    const list = ordersByPhone.get(phoneKey) ?? [];
    list.push(order);
    ordersByPhone.set(phoneKey, list);
  }

  // First pass: base metrics
  const baseRows = restCustomers.map((customer) => {
    const phoneKey = cleanPhonePY(customer.phone);
    const validOrders = (ordersByPhone.get(phoneKey) ?? []).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalOrders = validOrders.length > 0 ? validOrders.length : customer.totalOrders;
    const totalSpentGs =
      validOrders.length > 0
        ? validOrders.reduce((sum, o) => sum + o.totalGs, 0)
        : customer.totalSpentGs;
    const avgTicketGs = totalOrders > 0 ? Math.round(totalSpentGs / totalOrders) : 0;
    const lastOrderAt = validOrders[0]?.createdAt ?? customer.lastOrderAt;
    const daysSinceLastOrder = lastOrderAt
      ? Math.max(0, Math.floor((nowMs - new Date(lastOrderAt).getTime()) / 86400000))
      : null;

    // Favorite products
    const prodMap = new Map<
      string,
      { productId: string; name: string; emoji?: string; quantity: number; totalGs: number }
    >();
    const dayHourMap = new Map<string, { dayOfWeek: number; hour: number; count: number }>();

    for (const o of validOrders) {
      const p = getAsuncionParts(new Date(o.createdAt));
      const dhKey = `${p.dayOfWeek}_${p.hour}`;
      const existingDH = dayHourMap.get(dhKey);
      if (existingDH) {
        existingDH.count += 1;
      } else {
        dayHourMap.set(dhKey, { dayOfWeek: p.dayOfWeek, hour: p.hour, count: 1 });
      }

      for (const item of o.items) {
        const prev = prodMap.get(item.productId);
        if (prev) {
          prev.quantity += item.quantity;
          prev.totalGs += item.line_total;
        } else {
          prodMap.set(item.productId, {
            productId: item.productId,
            name: item.name_snapshot,
            emoji: item.emoji,
            quantity: item.quantity,
            totalGs: item.line_total,
          });
        }
      }
    }

    const favoriteProducts = Array.from(prodMap.values())
      .sort((a, b) => b.quantity - a.quantity || b.totalGs - a.totalGs)
      .slice(0, 5);

    let peakPattern: CustomerInsight['peakPattern'] = null;
    if (dayHourMap.size > 0) {
      const topDH = Array.from(dayHourMap.values()).sort((a, b) => b.count - a.count)[0];
      const dayName = DAY_NAMES_ES[topDH.dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6];
      const hStart = String(topDH.hour).padStart(2, '0');
      const hEnd = String((topDH.hour + 1) % 24).padStart(2, '0');
      peakPattern = {
        dayLabel: dayName,
        hourRange: `${hStart}:00–${hEnd}:00`,
        count: topDH.count,
      };
    }

    return {
      customer,
      validOrders,
      totalOrders,
      totalSpentGs,
      avgTicketGs,
      lastOrderAt,
      daysSinceLastOrder,
      favoriteProducts,
      peakPattern,
    };
  });

  // VIP threshold: top 10% by totalSpentGs among customers who have spent > 0
  const spenders = baseRows
    .filter((r) => r.totalSpentGs > 0)
    .sort((a, b) => b.totalSpentGs - a.totalSpentGs);
  const vipCount = spenders.length > 0 ? Math.max(1, Math.ceil(spenders.length * 0.1)) : 0;
  const vipIds = new Set(spenders.slice(0, vipCount).map((r) => r.customer.id));

  return baseRows.map((row) => {
    const segments: CustomerSegment[] = [];

    const ordersLast30d = row.validOrders.filter(
      (o) => nowMs - new Date(o.createdAt).getTime() <= 30 * 86400000
    ).length;
    const ordersLast60d = row.validOrders.filter(
      (o) => nowMs - new Date(o.createdAt).getTime() <= 60 * 86400000
    ).length;
    const ordersPrev21To75d = row.validOrders.filter((o) => {
      const ageDays = (nowMs - new Date(o.createdAt).getTime()) / 86400000;
      return ageDays >= 21 && ageDays <= 75;
    });

    // 1. VIP: top 10% spenders
    if (vipIds.has(row.customer.id)) {
      segments.push('vip');
    }

    // 2. Perdidos: 60+ days without ordering
    if (row.daysSinceLastOrder !== null && row.daysSinceLastOrder >= 60) {
      segments.push('perdido');
    }

    // 3. En riesgo: ordered ~weekly (>= 3 orders in prior 21..75d window) and silent for 21..59 days
    if (
      row.daysSinceLastOrder !== null &&
      row.daysSinceLastOrder >= 21 &&
      row.daysSinceLastOrder < 60 &&
      ordersPrev21To75d.length >= 3
    ) {
      segments.push('en_riesgo');
    }

    // 4. Frecuentes: 4+ orders in 60 days
    if (ordersLast60d >= 4) {
      segments.push('frecuente');
    }

    // 5. Nuevos: 1 order in 30 days (first-time buyer)
    if (row.totalOrders === 1 && ordersLast30d === 1) {
      segments.push('nuevo');
    }

    if (segments.length === 0) {
      segments.push('regular');
    }

    // Priority order for single primary display label
    const priority: CustomerSegment[] = [
      'vip',
      'en_riesgo',
      'perdido',
      'frecuente',
      'nuevo',
      'regular',
    ];
    const primarySegment = priority.find((p) => segments.includes(p)) ?? 'regular';

    return {
      ...row,
      segments,
      primarySegment,
    };
  });
}

export function buildCampaignMessage(
  template: string,
  customerName: string,
  couponCode?: string
): string {
  const firstName = customerName.trim().split(/\s+/)[0] || customerName;
  return template
    .replace(/\{nombre\}/gi, firstName)
    .replace(/\{cupon\}/gi, couponCode?.trim().toUpperCase() || '');
}
