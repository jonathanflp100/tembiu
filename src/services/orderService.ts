import type {
  CartItem,
  Customer,
  FulfillmentType,
  Order,
  OrderStatus,
  PaymentMethod,
} from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { buildOrderItemsFromCatalog, resolveProductOptionGroups } from '../lib/pricing';
import { resolveRestaurantDeliveryQuote } from '../lib/geo';
import { isProductSoldOutNow } from '../lib/datetime';
import { evaluateAutoPromos, evaluateLoyaltyReward } from '../lib/promos';
import { cleanPhonePY, isValidPhonePY } from '../lib/phone';
import { generateId, generateTrackingToken } from '../lib/utils';
import { formatGs } from '../lib/currency';
import { validateCoupon } from './couponService';
import { getSubscription, startTrialOnFirstOrderIfPending } from './restaurantService';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Recibido',
  confirmed: 'Confirmado',
  preparing: 'En preparación',
  ready: 'Listo',
  on_the_way: 'En camino',
  delivered: 'Entregado',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
};

export function getAllowedNextStatuses(order: Order): OrderStatus[] {
  switch (order.status) {
    case 'pending':
      return ['confirmed', 'rejected'];
    case 'confirmed':
      return ['preparing', 'cancelled'];
    case 'preparing':
      return ['ready', 'cancelled'];
    case 'ready':
      // Retiro y mesa saltan "on_the_way"
      return order.fulfillmentType === 'delivery'
        ? ['on_the_way', 'cancelled']
        : ['delivered', 'cancelled'];
    case 'on_the_way':
      return ['delivered', 'cancelled'];
    case 'delivered':
    case 'rejected':
    case 'cancelled':
      return [];
  }
}

export interface CreateOrderInput {
  restaurantId: string;
  items: CartItem[]; // Only productIds, selectedOptions, quantities, notes are read; totals are NEVER trusted
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  deliveryAddress?: {
    street: string;
    number: string;
    neighborhood: string;
    reference: string;
    lat: number;
    lng: number;
  };
  isScheduled: boolean;
  scheduledFor?: string;
  paymentMethod: PaymentMethod;
  cashPayWithGs?: number;
  transferReceiptUrl?: string;
  invoiceRuc?: string;
  invoiceBusinessName?: string;
  couponCode?: string;
  marketingOptIn: boolean;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === input.restaurantId);
  if (!restaurant) {
    throw new Error('No encontramos el restaurante seleccionado.');
  }

  const subscription = await getSubscription(restaurant.id);
  if (subscription?.status === 'suspended' || subscription?.status === 'cancelled') {
    throw new Error('Temporalmente fuera de servicio.');
  }

  if (restaurant.isPaused) {
    throw new Error(restaurant.pausedMessage || 'Estamos con mucha demanda, volvé en un rato.');
  }

  if (!input.customerName.trim()) {
    throw new Error('Ingresá tu nombre para confirmar el pedido.');
  }

  const cleanedPhone = cleanPhonePY(input.customerPhone);
  if (!isValidPhonePY(cleanedPhone)) {
    throw new Error('Ingresá un número de WhatsApp válido de Paraguay (ej: 0981 123 456).');
  }

  // Validate payment method enabled
  const accepted = restaurant.acceptedPayments ?? { cash: true, transfer: true, pos: true };
  if (!accepted[input.paymentMethod]) {
    throw new Error('Ese medio de pago no está habilitado en este local.');
  }

  if (input.isScheduled && restaurant.allowScheduling === false) {
    throw new Error('Este local no permite pedidos programados en este momento.');
  }

  // 1. Authoritative price recalculation from catalog (NEVER trust cart totals)
  const restaurantProducts = state.products.filter((p) => p.restaurantId === restaurant.id);
  const { items: snapshotItems, subtotalGs } = buildOrderItemsFromCatalog(
    input.items,
    restaurantProducts,
    state.reusableOptionGroups
  );

  if (snapshotItems.length === 0) {
    throw new Error('Tu pedido está vacío o los productos ya no están disponibles.');
  }

  // 2. Delivery zone / per-km & minimum order validation (+ free delivery threshold)
  let deliveryFeeGs = 0;
  let resolvedAddress: Order['deliveryAddress'] | undefined;
  let effectiveMinOrderGs = restaurant.minOrderGs;
  let estMinutesMax = restaurant.estimatedTimeMax;

  if (input.fulfillmentType === 'delivery') {
    if (!input.deliveryAddress) {
      throw new Error('Marcá tu ubicación en el mapa y completá tu dirección.');
    }
    const { street, number, neighborhood, reference, lat, lng } = input.deliveryAddress;
    if (!street.trim() || !neighborhood.trim() || !reference.trim()) {
      throw new Error('Completá calle, barrio y referencia para que el repartidor llegue rápido.');
    }

    const quote = resolveRestaurantDeliveryQuote(restaurant, { lat, lng }, subtotalGs);
    if (!quote) {
      throw new Error('No llegamos a tu zona, podés retirar en el local.');
    }

    deliveryFeeGs = Math.round(quote.feeGs);
    effectiveMinOrderGs = Math.max(restaurant.minOrderGs, quote.minOrderGs);
    estMinutesMax = quote.estimatedMinutesMax;
    resolvedAddress = {
      street: street.trim(),
      number: number.trim() || 'S/N',
      neighborhood: neighborhood.trim(),
      reference: reference.trim(),
      lat,
      lng,
      zoneId: quote.zoneId,
      zoneName: quote.zoneName,
    };
  }

  if (input.fulfillmentType !== 'dine_in' && subtotalGs < effectiveMinOrderGs) {
    throw new Error(
      `Te faltan ${formatGs(effectiveMinOrderGs - subtotalGs)} para alcanzar el pedido mínimo (${formatGs(effectiveMinOrderGs)}).`
    );
  }

  // 3. Authoritative automatic promos, coupon, and automatic loyalty stamp reward
  const restaurantAutoPromos = state.autoPromos.filter((p) => p.restaurantId === restaurant.id);
  const autoPromoEval = evaluateAutoPromos(snapshotItems, restaurantProducts, restaurantAutoPromos);
  const autoPromoDiscountGs = autoPromoEval.totalDiscountGs;
  const autoPromoNames = autoPromoEval.appliedPromos.map((p) => p.name);

  let couponDiscountGs = 0;
  let appliedCouponCode: string | undefined;
  let appliedCouponId: string | undefined;

  if (input.couponCode && input.couponCode.trim()) {
    const couponCheck = await validateCoupon({
      restaurantId: restaurant.id,
      code: input.couponCode,
      subtotalGs,
      customerPhone: cleanedPhone,
    });
    if (!couponCheck.valid) {
      throw new Error(couponCheck.message);
    }
    if (couponCheck.freeDelivery) {
      deliveryFeeGs = 0;
    }
    couponDiscountGs = couponCheck.discountGs;
    appliedCouponCode = couponCheck.coupon?.code;
    appliedCouponId = couponCheck.coupon?.id;
  }

  // Look up customer BEFORE total so we can automatically apply earned loyalty reward!
  const nowIso = new Date().toISOString();
  const existingCustomer = state.customers.find(
    (c) => c.restaurantId === restaurant.id && cleanPhonePY(c.phone) === cleanedPhone
  );

  const loyaltyEval = evaluateLoyaltyReward(
    restaurant,
    existingCustomer ?? null,
    restaurantProducts,
    snapshotItems
  );

  const finalItems = [...snapshotItems];
  let loyaltyRewardDiscountGs = 0;
  let loyaltyRewardApplied = false;
  let loyaltyRewardProductName: string | undefined;

  if (loyaltyEval.eligible) {
    loyaltyRewardApplied = true;
    loyaltyRewardProductName = loyaltyEval.rewardProduct?.name ?? loyaltyEval.rewardLabel;
    if (loyaltyEval.mode === 'discount_in_cart') {
      loyaltyRewardDiscountGs = loyaltyEval.discountGs;
    } else if (loyaltyEval.mode === 'free_bonus_item' && loyaltyEval.rewardProduct) {
      finalItems.push({
        id: generateId('oi_reward'),
        productId: loyaltyEval.rewardProduct.id,
        name_snapshot: `${loyaltyEval.rewardProduct.name} (Premio fidelidad)`,
        unit_price: 0,
        options: [],
        options_unit_total: 0,
        quantity: 1,
        line_total: 0,
        note: 'Premio fidelidad gratis',
        emoji: loyaltyEval.rewardProduct.emoji,
      });
    }
  }

  const discountGs = Math.min(
    subtotalGs,
    Math.round(couponDiscountGs + autoPromoDiscountGs + loyaltyRewardDiscountGs)
  );

  // 4. Final authoritative integer total
  const totalGs = Math.max(0, Math.round(subtotalGs - discountGs + deliveryFeeGs));

  // 5. Cash change validation
  let cashPayWithGs: number | undefined;
  let cashChangeGs: number | undefined;
  if (input.paymentMethod === 'cash' && input.cashPayWithGs && input.cashPayWithGs > 0) {
    cashPayWithGs = Math.round(input.cashPayWithGs);
    if (cashPayWithGs < totalGs) {
      throw new Error(
        `El monto con el que pagás (${formatGs(cashPayWithGs)}) es menor al total (${formatGs(totalGs)}).`
      );
    }
    cashChangeGs = cashPayWithGs - totalGs;
  }

  // 6. Never persist base64 in receipt URL
  const safeReceiptUrl =
    input.transferReceiptUrl && !input.transferReceiptUrl.startsWith('data:')
      ? input.transferReceiptUrl
      : undefined;

  // 7. Upsert customer record (unique per restaurantId + normalized WhatsApp)
  const requiredStamps = Math.max(1, restaurant.loyaltyStampsRequired || 8);
  let customer: Customer;
  if (existingCustomer) {
    const nextAddresses = [...existingCustomer.savedAddresses];
    if (resolvedAddress) {
      const alreadySaved = nextAddresses.some(
        (a) =>
          a.street.toLowerCase() === resolvedAddress!.street.toLowerCase() &&
          a.number.toLowerCase() === resolvedAddress!.number.toLowerCase()
      );
      if (!alreadySaved) {
        nextAddresses.unshift({
          id: generateId('addr'),
          label: resolvedAddress.neighborhood,
          street: resolvedAddress.street,
          number: resolvedAddress.number,
          neighborhood: resolvedAddress.neighborhood,
          reference: resolvedAddress.reference,
          lat: resolvedAddress.lat,
          lng: resolvedAddress.lng,
        });
      }
    }
    const nextStamps = loyaltyRewardApplied
      ? 0
      : Math.min(requiredStamps, existingCustomer.loyaltyStamps + 1);

    customer = {
      ...existingCustomer,
      name: input.customerName.trim(),
      savedAddresses: nextAddresses.slice(0, 5),
      marketingOptIn: input.marketingOptIn,
      totalOrders: existingCustomer.totalOrders + 1,
      totalSpentGs: existingCustomer.totalSpentGs + totalGs,
      loyaltyStamps: restaurant.loyaltyEnabled === false ? existingCustomer.loyaltyStamps : nextStamps,
      lastOrderAt: nowIso,
    };
  } else {
    customer = {
      id: generateId('cust'),
      restaurantId: restaurant.id,
      name: input.customerName.trim(),
      phone: cleanedPhone,
      savedAddresses: resolvedAddress
        ? [
            {
              id: generateId('addr'),
              label: 'Casa',
              street: resolvedAddress.street,
              number: resolvedAddress.number,
              neighborhood: resolvedAddress.neighborhood,
              reference: resolvedAddress.reference,
              lat: resolvedAddress.lat,
              lng: resolvedAddress.lng,
            },
          ]
        : [],
      loyaltyStamps: restaurant.loyaltyEnabled === false ? 0 : 1,
      marketingOptIn: input.marketingOptIn,
      notes: '',
      tags: [],
      totalOrders: 1,
      totalSpentGs: totalGs,
      lastOrderAt: nowIso,
      createdAt: nowIso,
    };
  }

  // 8. Sequential short display number + unguessable random tracking token
  const restOrderCount = state.orders.filter((o) => o.restaurantId === restaurant.id).length;
  const orderNumber = `#${String(restOrderCount + 1).padStart(4, '0')}`;
  const trackingToken = generateTrackingToken();

  const autoAccept = Boolean(restaurant.autoAcceptOrders);
  const defaultEta = restaurant.defaultEtaMinutes ?? 30;
  const estimatedTime =
    input.isScheduled && input.scheduledFor
      ? input.scheduledFor
      : new Date(Date.now() + (autoAccept ? defaultEta : estMinutesMax) * 60000).toISOString();

  const statusHistory: Order['statusHistory'] = [
    {
      id: generateId('sh'),
      status: 'pending',
      timestamp: nowIso,
      actor: 'Cliente',
    },
  ];
  if (autoAccept) {
    statusHistory.push({
      id: generateId('sh'),
      status: 'confirmed',
      timestamp: nowIso,
      actor: 'Aceptación automática',
    });
  }

  const newOrder: Order = {
    id: generateId('ord'),
    restaurantId: restaurant.id,
    restaurantSlug: restaurant.slug,
    orderNumber,
    trackingToken,
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    fulfillmentType: input.fulfillmentType,
    orderSource: input.fulfillmentType === 'dine_in' && input.tableNumber ? 'table_qr' : 'link',
    tableNumber: input.fulfillmentType === 'dine_in' ? input.tableNumber : undefined,
    deliveryAddress: resolvedAddress,
    isScheduled: input.isScheduled,
    scheduledFor: input.isScheduled ? input.scheduledFor : undefined,
    paymentMethod: input.paymentMethod,
    cashPayWithGs,
    cashChangeGs,
    transferReceiptUrl: safeReceiptUrl,
    invoiceRuc: input.invoiceRuc?.trim() || undefined,
    invoiceBusinessName: input.invoiceBusinessName?.trim() || undefined,
    marketingOptIn: input.marketingOptIn,
    items: finalItems,
    subtotalGs,
    discountGs,
    couponCode: appliedCouponCode,
    autoPromoDiscountGs: autoPromoDiscountGs > 0 ? autoPromoDiscountGs : undefined,
    autoPromoNames: autoPromoNames.length > 0 ? autoPromoNames : undefined,
    loyaltyRewardApplied: loyaltyRewardApplied || undefined,
    loyaltyRewardDiscountGs: loyaltyRewardDiscountGs > 0 ? loyaltyRewardDiscountGs : undefined,
    loyaltyRewardProductName,
    deliveryFeeGs,
    totalGs,
    status: autoAccept ? 'confirmed' : 'pending',
    acceptedEtaMinutes: autoAccept ? defaultEta : undefined,
    statusHistory,
    estimatedDeliveryTime: estimatedTime,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Persist changes
  state._upsertCustomer(customer);
  state._insertOrder(newOrder);
  if (appliedCouponId) {
    state._incrementCouponUse(appliedCouponId);
  }
  state.clearCart(restaurant.id);
  state.markOrderCompletedForSlug(restaurant.slug);

  // Start 7-day trial if this is the restaurant's first order
  await startTrialOnFirstOrderIfPending(restaurant.id);

  return newOrder;
}

export async function getOrders(restaurantId?: string): Promise<Order[]> {
  const orders = useTembiuStore.getState().orders;
  if (!restaurantId) return orders;
  return orders.filter((o) => o.restaurantId === restaurantId);
}

export async function getOrderByToken(token: string): Promise<Order | null> {
  return useTembiuStore.getState().orders.find((o) => o.trackingToken === token) ?? null;
}

export async function getOrdersByCustomerPhone(
  restaurantId: string,
  phone: string
): Promise<Order[]> {
  const cleaned = cleanPhonePY(phone);
  return useTembiuStore
    .getState()
    .orders.filter(
      (o) => o.restaurantId === restaurantId && cleanPhonePY(o.customerPhone) === cleaned
    );
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  options?: { reason?: string; driverId?: string; actor?: string }
): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) {
    throw new Error('Pedido no encontrado.');
  }

  const allowed = getAllowedNextStatuses(order);
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `No se puede pasar un pedido de "${ORDER_STATUS_LABELS[order.status]}" a "${ORDER_STATUS_LABELS[nextStatus]}".`
    );
  }

  if ((nextStatus === 'rejected' || nextStatus === 'cancelled') && !options?.reason?.trim()) {
    throw new Error('Debés indicar un motivo para rechazar o cancelar el pedido.');
  }

  const nowIso = new Date().toISOString();
  const historyEntry = {
    id: generateId('sh'),
    status: nextStatus,
    timestamp: nowIso,
    reason: options?.reason?.trim() || undefined,
    actor: options?.actor || 'Local',
  };

  let updatedOrder: Order | null = null;
  state._updateOrder(orderId, (current) => {
    updatedOrder = {
      ...current,
      status: nextStatus,
      statusHistory: [...current.statusHistory, historyEntry],
      rejectionReason: nextStatus === 'rejected' ? options?.reason?.trim() : current.rejectionReason,
      cancellationReason:
        nextStatus === 'cancelled' ? options?.reason?.trim() : current.cancellationReason,
      driverId: options?.driverId ?? current.driverId,
      updatedAt: nowIso,
    };
    return updatedOrder;
  });

  return updatedOrder!;
}

export async function rateOrder(
  trackingToken: string,
  rating: number,
  comment?: string
): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.trackingToken === trackingToken);
  if (!order) throw new Error('Pedido no encontrado.');
  if (order.status !== 'delivered') {
    throw new Error('Podés calificar el pedido una vez que haya sido entregado.');
  }
  const safeRating = Math.min(5, Math.max(1, Math.round(rating)));

  let updated: Order | null = null;
  state._updateOrder(order.id, (current) => {
    updated = {
      ...current,
      rating: safeRating,
      ratingComment: comment?.trim().slice(0, 240) || undefined,
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });

  return updated!;
}

/**
 * Accepts a pending order with chosen ETA (20, 30, 45, or 60 min).
 */
export async function acceptOrderWithEta(
  orderId: string,
  etaMinutes: 20 | 30 | 45 | 60,
  actor = 'Local'
): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido no encontrado.');
  if (order.status !== 'pending') {
    throw new Error('Solo se pueden aceptar pedidos en estado "Recibido".');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const estimatedDeliveryTime = order.isScheduled && order.scheduledFor
    ? order.scheduledFor
    : new Date(now.getTime() + etaMinutes * 60000).toISOString();

  let updated: Order | null = null;
  state._updateOrder(orderId, (current) => {
    updated = {
      ...current,
      status: 'confirmed',
      acceptedEtaMinutes: etaMinutes,
      estimatedDeliveryTime,
      statusHistory: [
        ...current.statusHistory,
        {
          id: generateId('sh'),
          status: 'confirmed',
          timestamp: nowIso,
          actor,
        },
      ],
      updatedAt: nowIso,
    };
    return updated;
  });

  state.acknowledgeOrder(orderId);
  return updated!;
}

/**
 * Kitchen quick transition: if confirmed -> preparing -> ready (recording both steps);
 * if preparing -> ready. Blocks invalid transitions.
 */
export async function markKitchenOrderReady(orderId: string, actor = 'Cocina'): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido no encontrado.');

  if (order.status === 'confirmed') {
    await updateOrderStatus(orderId, 'preparing', { actor });
    return updateOrderStatus(orderId, 'ready', { actor });
  }
  if (order.status === 'preparing') {
    return updateOrderStatus(orderId, 'ready', { actor });
  }

  throw new Error(
    `Cocina solo puede marcar como listo pedidos en preparación (actual: ${ORDER_STATUS_LABELS[order.status]}).`
  );
}

/**
 * Marks bank transfer payment as verified or not received.
 */
export async function setOrderPaymentVerification(
  orderId: string,
  status: 'verified' | 'not_received',
  actor = 'Local'
): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido no encontrado.');

  const nowIso = new Date().toISOString();
  let updated: Order | null = null;
  state._updateOrder(orderId, (current) => {
    updated = {
      ...current,
      paymentVerificationStatus: status,
      editHistory: [
        ...(current.editHistory ?? []),
        {
          id: generateId('ed'),
          timestamp: nowIso,
          actor,
          summary:
            status === 'verified'
              ? 'Marcó transferencia como Pago verificado'
              : 'Marcó transferencia como Pago no recibido',
        },
      ],
      updatedAt: nowIso,
    };
    return updated;
  });

  return updated!;
}

export async function assignOrderDriver(
  orderId: string,
  driverId: string,
  actor = 'Local'
): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pedido no encontrado.');

  const driver = state.drivers.find((d) => d.id === driverId);
  const nowIso = new Date().toISOString();
  let updated: Order | null = null;
  state._updateOrder(orderId, (current) => {
    updated = {
      ...current,
      driverId,
      editHistory: [
        ...(current.editHistory ?? []),
        {
          id: generateId('ed'),
          timestamp: nowIso,
          actor,
          summary: `Asignó repartidor: ${driver?.name || driverId}`,
        },
      ],
      updatedAt: nowIso,
    };
    return updated;
  });

  return updated!;
}

/**
 * Edits order items/notes/address BEFORE dispatch (only allowed in pending, confirmed, preparing, ready).
 * Recalculates totals authoritatively and logs who made the change.
 */
export async function editOrderBeforeDispatch(params: {
  orderId: string;
  items: Order['items'];
  deliveryAddress?: Order['deliveryAddress'];
  actor: string;
  summary: string;
}): Promise<Order> {
  const state = useTembiuStore.getState();
  const order = state.orders.find((o) => o.id === params.orderId);
  if (!order) throw new Error('Pedido no encontrado.');

  const editableStatuses: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready'];
  if (!editableStatuses.includes(order.status)) {
    throw new Error('No se puede editar un pedido que ya salió o finalizó.');
  }

  const validItems = params.items.filter((i) => i.quantity > 0);
  if (validItems.length === 0) {
    throw new Error('El pedido debe tener al menos un ítem.');
  }

  const recalculatedItems = validItems.map((item) => ({
    ...item,
    quantity: Math.max(1, Math.round(item.quantity)),
    line_total: Math.round((item.unit_price + item.options_unit_total) * Math.max(1, Math.round(item.quantity))),
  }));

  const subtotalGs = recalculatedItems.reduce((sum, i) => sum + i.line_total, 0);
  const totalGs = Math.max(0, Math.round(subtotalGs - order.discountGs + order.deliveryFeeGs));
  const cashChangeGs =
    order.paymentMethod === 'cash' && order.cashPayWithGs && order.cashPayWithGs >= totalGs
      ? order.cashPayWithGs - totalGs
      : order.cashChangeGs;

  const nowIso = new Date().toISOString();
  let updated: Order | null = null;
  state._updateOrder(order.id, (current) => {
    updated = {
      ...current,
      items: recalculatedItems,
      deliveryAddress: params.deliveryAddress ?? current.deliveryAddress,
      subtotalGs,
      totalGs,
      cashChangeGs,
      editHistory: [
        ...(current.editHistory ?? []),
        {
          id: generateId('ed'),
          timestamp: nowIso,
          actor: params.actor,
          summary: params.summary,
        },
      ],
      updatedAt: nowIso,
    };
    return updated;
  });

  return updated!;
}

/**
 * Manual phone / counter order creation from the restaurant panel.
 * Ignores paused status and minimum order so staff can take any walk-in or phone order.
 */
export async function createManualOrder(input: {
  restaurantId: string;
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  tableNumber?: string;
  deliveryAddress?: {
    street: string;
    number: string;
    neighborhood: string;
    reference: string;
    zoneId: string;
  };
  paymentMethod: PaymentMethod;
  cashPayWithGs?: number;
  invoiceRuc?: string;
  invoiceBusinessName?: string;
  actor: string;
}): Promise<Order> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === input.restaurantId);
  if (!restaurant) throw new Error('Restaurante no encontrado.');

  if (!input.customerName.trim()) throw new Error('Ingresá el nombre del cliente.');
  const cleanedPhone = cleanPhonePY(input.customerPhone);
  if (!isValidPhonePY(cleanedPhone)) {
    throw new Error('Ingresá un WhatsApp válido (ej: 0981 123 456).');
  }

  const restaurantProducts = state.products.filter((p) => p.restaurantId === restaurant.id);
  const { items: snapshotItems, subtotalGs } = buildOrderItemsFromCatalog(
    input.items,
    restaurantProducts,
    state.reusableOptionGroups
  );
  if (snapshotItems.length === 0) {
    throw new Error('Agregá al menos un producto al pedido.');
  }

  let deliveryFeeGs = 0;
  let resolvedAddress: Order['deliveryAddress'] | undefined;
  if (input.fulfillmentType === 'delivery') {
    const zone =
      restaurant.deliveryZones.find((z) => z.id === input.deliveryAddress?.zoneId) ||
      restaurant.deliveryZones[0];
    deliveryFeeGs = zone ? Math.round(zone.feeGs) : 0;
    resolvedAddress = {
      street: input.deliveryAddress?.street.trim() || 'Dirección por teléfono',
      number: input.deliveryAddress?.number.trim() || 'S/N',
      neighborhood: input.deliveryAddress?.neighborhood.trim() || zone?.name || 'Asunción',
      reference: input.deliveryAddress?.reference.trim() || 'Pedido telefónico',
      lat: restaurant.location.lat,
      lng: restaurant.location.lng,
      zoneId: zone?.id || 'manual',
      zoneName: zone?.name || 'Manual',
    };
  }

  const totalGs = Math.max(0, Math.round(subtotalGs + deliveryFeeGs));
  const cashPayWithGs =
    input.paymentMethod === 'cash' && input.cashPayWithGs && input.cashPayWithGs >= totalGs
      ? Math.round(input.cashPayWithGs)
      : undefined;
  const cashChangeGs = cashPayWithGs ? cashPayWithGs - totalGs : undefined;

  const nowIso = new Date().toISOString();
  const existingCustomer = state.customers.find(
    (c) => c.restaurantId === restaurant.id && cleanPhonePY(c.phone) === cleanedPhone
  );
  const customer: Customer = existingCustomer
    ? {
        ...existingCustomer,
        name: input.customerName.trim(),
        totalOrders: existingCustomer.totalOrders + 1,
        totalSpentGs: existingCustomer.totalSpentGs + totalGs,
        lastOrderAt: nowIso,
      }
    : {
        id: generateId('cust'),
        restaurantId: restaurant.id,
        name: input.customerName.trim(),
        phone: cleanedPhone,
        savedAddresses: resolvedAddress
          ? [
              {
                id: generateId('addr'),
                label: 'Teléfono',
                street: resolvedAddress.street,
                number: resolvedAddress.number,
                neighborhood: resolvedAddress.neighborhood,
                reference: resolvedAddress.reference,
                lat: resolvedAddress.lat,
                lng: resolvedAddress.lng,
              },
            ]
          : [],
        loyaltyStamps: 1,
        marketingOptIn: false,
        totalOrders: 1,
        totalSpentGs: totalGs,
        lastOrderAt: nowIso,
        createdAt: nowIso,
      };

  const restOrderCount = state.orders.filter((o) => o.restaurantId === restaurant.id).length;
  const orderNumber = `#${String(restOrderCount + 1).padStart(4, '0')}`;
  const trackingToken = generateTrackingToken();

  const newOrder: Order = {
    id: generateId('ord'),
    restaurantId: restaurant.id,
    restaurantSlug: restaurant.slug,
    orderNumber,
    trackingToken,
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    fulfillmentType: input.fulfillmentType,
    orderSource: 'manual',
    tableNumber: input.fulfillmentType === 'dine_in' ? input.tableNumber : undefined,
    deliveryAddress: resolvedAddress,
    isScheduled: false,
    paymentMethod: input.paymentMethod,
    paymentVerificationStatus: input.paymentMethod === 'transfer' ? 'pending' : undefined,
    cashPayWithGs,
    cashChangeGs,
    invoiceRuc: input.invoiceRuc?.trim() || undefined,
    invoiceBusinessName: input.invoiceBusinessName?.trim() || undefined,
    marketingOptIn: false,
    items: snapshotItems,
    subtotalGs,
    discountGs: 0,
    deliveryFeeGs,
    totalGs,
    status: 'confirmed',
    acceptedEtaMinutes: 30,
    isManualOrder: true,
    statusHistory: [
      { id: generateId('sh'), status: 'pending', timestamp: nowIso, actor: input.actor },
      { id: generateId('sh'), status: 'confirmed', timestamp: nowIso, actor: input.actor },
    ],
    estimatedDeliveryTime: new Date(Date.now() + 30 * 60000).toISOString(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state._upsertCustomer(customer);
  state._insertOrder(newOrder);
  state.acknowledgeOrder(newOrder.id);
  await startTrialOnFirstOrderIfPending(restaurant.id);

  return newOrder;
}

const DEMO_CUSTOMERS = [
  { name: 'Carlos Villamayor', phone: '0981554321', street: 'Av. España', number: '890', neighborhood: 'Las Mercedes', reference: 'Portón gris, al lado de la panadería', lat: -25.2842, lng: -57.6215 },
  { name: 'Valeria Insaurralde', phone: '0971882310', street: 'Senador Long', number: '412', neighborhood: 'Villa Morra', reference: 'Edificio blanco, timbre 2A', lat: -25.2945, lng: -57.5818 },
  { name: 'Diego Santander', phone: '0982331904', street: 'Palma', number: '615', neighborhood: 'Centro', reference: 'Local esquina, tocar bocina', lat: -25.2821, lng: -57.6345 },
  { name: 'Maira Fernández', phone: '0985774120', street: 'Eligio Ayala', number: '1130', neighborhood: 'San Roque', reference: 'Casa con reja negra', lat: -25.2874, lng: -57.6285 },
];

const DEMO_NOTES = [
  'Sin cebolla por favor',
  'Salsa de ajo aparte y bien cocido',
  'Sin tomate ni repollo',
  '',
  'Mucho picante',
];

/**
 * Generates a realistic incoming pending order for Demo Mode testing (every 40s).
 */
export async function simulateDemoOrder(restaurantId: string): Promise<Order> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === restaurantId);
  if (!restaurant) throw new Error('Restaurante no encontrado.');

  const available = state.products.filter(
    (p) => p.restaurantId === restaurant.id && p.isActive && !isProductSoldOutNow(p) && p.priceGs > 0
  );
  const demoCustomer = DEMO_CUSTOMERS[Math.floor(Math.random() * DEMO_CUSTOMERS.length)];
  const mainProd = available[Math.floor(Math.random() * Math.min(8, available.length))] || available[0];
  const drinkProd = available.find((p) => p.priceGs <= 15000);

  const selectedOptions: CartItem['selectedOptions'] = [];
  const mainGroups = resolveProductOptionGroups(mainProd, state.reusableOptionGroups);
  for (const g of mainGroups) {
    if (g.required && g.options.length > 0) {
      selectedOptions.push({
        optionGroupId: g.id,
        optionId: g.options[Math.random() > 0.5 ? 1 % g.options.length : 0].id,
        quantity: 1,
      });
    }
  }

  const cartItems: CartItem[] = [
    {
      cartItemId: generateId('ci'),
      productId: mainProd.id,
      quantity: Math.random() > 0.7 ? 2 : 1,
      selectedOptions,
      note: DEMO_NOTES[Math.floor(Math.random() * DEMO_NOTES.length)],
    },
  ];
  if (drinkProd) {
    cartItems.push({
      cartItemId: generateId('ci'),
      productId: drinkProd.id,
      quantity: 1,
      selectedOptions: [],
      note: '',
    });
  }

  const isPickup = Math.random() < 0.2;
  const accepted = restaurant.acceptedPayments ?? { cash: true, transfer: true, pos: true };
  const enabledPayments = (['cash', 'transfer', 'pos'] as const).filter((m) => accepted[m]);
  const paymentMethod: PaymentMethod =
    enabledPayments[Math.floor(Math.random() * enabledPayments.length)] || 'cash';

  const { subtotalGs } = buildOrderItemsFromCatalog(
    cartItems,
    available,
    state.reusableOptionGroups
  );
  const approxTotal = subtotalGs + (isPickup ? 0 : 10000);
  const cashPayWithGs =
    paymentMethod === 'cash' ? Math.ceil(approxTotal / 50000) * 50000 + 50000 : undefined;

  // Create bypassing restaurant.isPaused temporarily? No, use normal createOrder logic or direct insert if paused
  const wasPaused = restaurant.isPaused;
  if (wasPaused) {
    state._updateRestaurant(restaurant.id, { isPaused: false });
  }
  try {
    return await createOrder({
      restaurantId: restaurant.id,
      items: cartItems,
      customerName: demoCustomer.name,
      customerPhone: demoCustomer.phone,
      fulfillmentType: isPickup ? 'pickup' : 'delivery',
      deliveryAddress: isPickup
        ? undefined
        : {
            street: demoCustomer.street,
            number: demoCustomer.number,
            neighborhood: demoCustomer.neighborhood,
            reference: demoCustomer.reference,
            lat: demoCustomer.lat,
            lng: demoCustomer.lng,
          },
      isScheduled: false,
      paymentMethod,
      cashPayWithGs,
      marketingOptIn: false,
    });
  } finally {
    if (wasPaused) {
      state._updateRestaurant(restaurant.id, { isPaused: true });
    }
  }
}

