import type { Customer, Order, Restaurant } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { cleanPhonePY, formatPhonePY } from '../lib/phone';
import { computeCustomerInsights, SEGMENT_META } from '../lib/crm';
import { formatAsuncionDate } from '../lib/datetime';
import { downloadCsv } from '../lib/exportFiles';

export async function getCustomers(restaurantId: string): Promise<Customer[]> {
  return useTembiuStore
    .getState()
    .customers.filter((c) => c.restaurantId === restaurantId);
}

export async function findCustomerByPhone(
  restaurantId: string,
  phone: string
): Promise<Customer | null> {
  const cleaned = cleanPhonePY(phone);
  if (cleaned.length < 10) return null;
  return (
    useTembiuStore
      .getState()
      .customers.find(
        (c) => c.restaurantId === restaurantId && cleanPhonePY(c.phone) === cleaned
      ) ?? null
  );
}

/**
 * Updates internal CRM fields (notes, manual tags, or loyalty stamps) for a customer.
 */
export async function updateCustomerCrm(
  customerId: string,
  patch: {
    notes?: string;
    tags?: string[];
    loyaltyStamps?: number;
  }
): Promise<Customer> {
  const state = useTembiuStore.getState();
  const existing = state.customers.find((c) => c.id === customerId);
  if (!existing) {
    throw new Error('Cliente no encontrado.');
  }

  const safePatch: Partial<Customer> = {};
  if (patch.notes !== undefined) {
    safePatch.notes = patch.notes.trim().slice(0, 800);
  }
  if (patch.tags !== undefined) {
    const unique = Array.from(
      new Set(
        patch.tags
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12)
      )
    );
    safePatch.tags = unique;
  }
  if (patch.loyaltyStamps !== undefined) {
    safePatch.loyaltyStamps = Math.max(0, Math.round(patch.loyaltyStamps));
  }

  state._updateCustomer(customerId, safePatch);
  return { ...existing, ...safePatch };
}

/**
 * Exports a restaurant's customers (with computed segments, ticket avg, opt-in, tags, notes) to UTF-8 CSV.
 */
export function exportCustomersToCsv(
  restaurant: Restaurant,
  customers: Customer[],
  orders: Order[]
): void {
  const insights = computeCustomerInsights(restaurant.id, customers, orders);
  const headers = [
    'Nombre',
    'WhatsApp',
    'Pedidos',
    'Total gastado (Gs)',
    'Ticket promedio (Gs)',
    'Último pedido',
    'Segmentos',
    'Acepta promos',
    'Sellos fidelidad',
    'Tags',
    'Notas internas',
    'Dirección principal',
  ];

  const rows = insights.map((item) => {
    const addr = item.customer.savedAddresses[0];
    const addrText = addr ? `${addr.street} ${addr.number}, ${addr.neighborhood}` : '';
    return [
      item.customer.name,
      formatPhonePY(item.customer.phone),
      item.totalOrders,
      item.totalSpentGs,
      item.avgTicketGs,
      item.lastOrderAt ? formatAsuncionDate(item.lastOrderAt) : '',
      item.segments.map((s) => SEGMENT_META[s].label).join(' · '),
      item.customer.marketingOptIn ? 'Sí' : 'No',
      item.customer.loyaltyStamps,
      (item.customer.tags ?? []).join(', '),
      item.customer.notes ?? '',
      addrText,
    ];
  });

  downloadCsv(`clientes-${restaurant.slug}.csv`, headers, rows);
}

/**
 * Simulated 4-digit WhatsApp OTP verification (accepts "1234").
 */
export async function verifyCustomerOtp(
  _phone: string,
  code: string
): Promise<{ verified: boolean; message?: string }> {
  const cleanedCode = code.trim();
  if (cleanedCode === '1234') {
    return { verified: true };
  }
  return {
    verified: false,
    message: 'Código incorrecto. Probá con 1234 para ingresar.',
  };
}
