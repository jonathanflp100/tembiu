import type { AutoPromo, Coupon } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { formatGs } from '../lib/currency';
import { cleanPhonePY } from '../lib/phone';
import { generateId } from '../lib/utils';

export interface CouponValidationResult {
  valid: boolean;
  coupon?: Coupon;
  discountGs: number;
  freeDelivery?: boolean;
  message: string;
}

export async function validateCoupon(params: {
  restaurantId: string;
  code: string;
  subtotalGs: number;
  customerPhone?: string;
}): Promise<CouponValidationResult> {
  const normalizedCode = params.code.trim().toUpperCase();
  if (!normalizedCode) {
    return { valid: false, discountGs: 0, message: 'Ingresá un código de cupón.' };
  }

  const state = useTembiuStore.getState();
  const coupon = state.coupons.find(
    (c) =>
      c.restaurantId === params.restaurantId &&
      c.code.toUpperCase() === normalizedCode &&
      c.isActive
  );

  if (!coupon) {
    return { valid: false, discountGs: 0, message: 'Ese cupón no existe o ya venció.' };
  }

  const now = Date.now();
  if (now < new Date(coupon.validFrom).getTime() || now > new Date(coupon.validUntil).getTime()) {
    return { valid: false, discountGs: 0, message: 'Este cupón ya no está vigente.' };
  }

  if (coupon.maxTotalUses && coupon.currentUses >= coupon.maxTotalUses) {
    return { valid: false, discountGs: 0, message: 'Este cupón alcanzó el límite de usos.' };
  }

  if (params.subtotalGs < coupon.minOrderGs) {
    return {
      valid: false,
      discountGs: 0,
      message: `Válido para pedidos desde ${formatGs(coupon.minOrderGs)}.`,
    };
  }

  const cleanedPhone = params.customerPhone ? cleanPhonePY(params.customerPhone) : '';
  if (cleanedPhone.length >= 10) {
    const customerOrders = state.orders.filter(
      (o) =>
        o.restaurantId === params.restaurantId &&
        cleanPhonePY(o.customerPhone) === cleanedPhone &&
        o.status !== 'rejected' &&
        o.status !== 'cancelled'
    );

    if (coupon.firstOrderOnly && customerOrders.length > 0) {
      return {
        valid: false,
        discountGs: 0,
        message: 'Este cupón es válido solo para tu primer pedido en este local.',
      };
    }

    const usesByCustomer = customerOrders.filter(
      (o) => o.couponCode?.toUpperCase() === coupon.code.toUpperCase()
    ).length;

    if (usesByCustomer >= coupon.maxUsesPerCustomer) {
      return {
        valid: false,
        discountGs: 0,
        message: 'Ya usaste este cupón el máximo de veces permitido.',
      };
    }
  }

  if (coupon.type === 'free_delivery') {
    return {
      valid: true,
      coupon,
      discountGs: 0,
      freeDelivery: true,
      message: 'Cupón aplicado: Envío gratis en este pedido',
    };
  }

  const discountGs =
    coupon.type === 'percent'
      ? Math.round((params.subtotalGs * coupon.value) / 100)
      : Math.min(params.subtotalGs, Math.round(coupon.value));

  return {
    valid: true,
    coupon,
    discountGs,
    freeDelivery: false,
    message:
      coupon.type === 'percent'
        ? `Cupón aplicado: ${coupon.value}% OFF (-${formatGs(discountGs)})`
        : `Cupón aplicado: -${formatGs(discountGs)}`,
  };
}

// --- Coupon CRUD ---

export async function getCoupons(restaurantId: string): Promise<Coupon[]> {
  return useTembiuStore
    .getState()
    .coupons.filter((c) => c.restaurantId === restaurantId);
}

export async function createCoupon(
  input: Omit<Coupon, 'id' | 'currentUses'>
): Promise<Coupon> {
  const state = useTembiuStore.getState();
  const code = input.code.trim().toUpperCase().replace(/\s+/g, '');
  if (!code) throw new Error('Ingresá un código para el cupón.');

  const dup = state.coupons.find(
    (c) => c.restaurantId === input.restaurantId && c.code.toUpperCase() === code
  );
  if (dup) throw new Error('Ya existe un cupón con ese código en tu local.');

  const value =
    input.type === 'free_delivery'
      ? 0
      : input.type === 'percent'
      ? Math.min(95, Math.max(1, Math.round(input.value)))
      : Math.max(500, Math.round(input.value));

  const coupon: Coupon = {
    ...input,
    id: generateId('coup'),
    code,
    value,
    minOrderGs: Math.max(0, Math.round(input.minOrderGs || 0)),
    maxUsesPerCustomer: Math.max(1, Math.round(input.maxUsesPerCustomer || 1)),
    maxTotalUses: input.maxTotalUses && input.maxTotalUses > 0 ? Math.round(input.maxTotalUses) : undefined,
    currentUses: 0,
  };

  state._addCoupon(coupon);
  return coupon;
}

export async function updateCoupon(
  couponId: string,
  patch: Partial<Omit<Coupon, 'id' | 'restaurantId'>>
): Promise<Coupon> {
  const state = useTembiuStore.getState();
  const existing = state.coupons.find((c) => c.id === couponId);
  if (!existing) throw new Error('Cupón no encontrado.');

  const safePatch: Partial<Coupon> = { ...patch };
  if (safePatch.code !== undefined) {
    const cleanCode = safePatch.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) throw new Error('El código no puede estar vacío.');
    const dup = state.coupons.find(
      (c) =>
        c.id !== couponId &&
        c.restaurantId === existing.restaurantId &&
        c.code.toUpperCase() === cleanCode
    );
    if (dup) throw new Error('Ya existe otro cupón con ese código.');
    safePatch.code = cleanCode;
  }

  state._updateCoupon(couponId, safePatch);
  return { ...existing, ...safePatch };
}

export async function deleteCoupon(couponId: string): Promise<void> {
  useTembiuStore.getState()._deleteCoupon(couponId);
}

// --- Automatic Promotions CRUD ---

export async function getAutoPromos(restaurantId: string): Promise<AutoPromo[]> {
  return useTembiuStore
    .getState()
    .autoPromos.filter((p) => p.restaurantId === restaurantId);
}

export async function createAutoPromo(input: Omit<AutoPromo, 'id'>): Promise<AutoPromo> {
  if (!input.name.trim()) throw new Error('Ingresá un nombre para la promoción.');
  if (!input.daysOfWeek || input.daysOfWeek.length === 0) {
    throw new Error('Elegí al menos un día de la semana.');
  }

  const promo: AutoPromo = {
    ...input,
    id: generateId('ap'),
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    value:
      input.type === '2x1'
        ? 0
        : input.type === 'percent_off'
        ? Math.min(90, Math.max(1, Math.round(input.value)))
        : Math.max(500, Math.round(input.value)),
  };

  useTembiuStore.getState()._addAutoPromo(promo);
  return promo;
}

export async function updateAutoPromo(
  promoId: string,
  patch: Partial<Omit<AutoPromo, 'id' | 'restaurantId'>>
): Promise<AutoPromo> {
  const state = useTembiuStore.getState();
  const existing = state.autoPromos.find((p) => p.id === promoId);
  if (!existing) throw new Error('Promoción no encontrada.');
  state._updateAutoPromo(promoId, patch);
  return { ...existing, ...patch };
}

export async function deleteAutoPromo(promoId: string): Promise<void> {
  useTembiuStore.getState()._deleteAutoPromo(promoId);
}
