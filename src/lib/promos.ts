import type { AutoPromo, Customer, OrderItem, Product, Restaurant } from '../types';
import { getAsuncionParts, timeStringToMinutes } from './datetime';
import { getEffectiveProductPrice } from './pricing';

/**
 * Checks whether an automatic day/hour promotion is active right now in America/Asuncion.
 */
export function isAutoPromoActiveNow(promo: AutoPromo, now: Date = new Date()): boolean {
  if (!promo.isActive) return false;
  if (!promo.daysOfWeek || promo.daysOfWeek.length === 0) return false;

  const parts = getAsuncionParts(now);
  const startMin = timeStringToMinutes(promo.startTime);
  const endMin = timeStringToMinutes(promo.endTime);

  if (endMin > startMin) {
    // Same-day window
    if (!promo.daysOfWeek.includes(parts.dayOfWeek)) return false;
    return parts.minutesFromMidnight >= startMin && parts.minutesFromMidnight < endMin;
  }

  if (endMin < startMin) {
    // Overnight window (e.g. 22:00 -> 02:00)
    if (parts.minutesFromMidnight >= startMin && promo.daysOfWeek.includes(parts.dayOfWeek)) {
      return true;
    }
    const prevDay = ((parts.dayOfWeek + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    if (parts.minutesFromMidnight < endMin && promo.daysOfWeek.includes(prevDay)) {
      return true;
    }
    return false;
  }

  // All day on selected days
  return promo.daysOfWeek.includes(parts.dayOfWeek);
}

export interface AppliedAutoPromo {
  promoId: string;
  name: string;
  discountGs: number;
}

export interface AutoPromoEvaluation {
  activePromos: AutoPromo[];
  appliedPromos: AppliedAutoPromo[];
  totalDiscountGs: number;
}

/**
 * Authoritatively computes automatic promotion discounts on catalog-resolved order items.
 */
export function evaluateAutoPromos(
  items: OrderItem[],
  products: Product[],
  autoPromos: AutoPromo[],
  now: Date = new Date()
): AutoPromoEvaluation {
  const activePromos = autoPromos.filter((p) => isAutoPromoActiveNow(p, now));
  if (activePromos.length === 0 || items.length === 0) {
    return { activePromos, appliedPromos: [], totalDiscountGs: 0 };
  }

  const productById = new Map(products.map((p) => [p.id, p]));
  const appliedPromos: AppliedAutoPromo[] = [];

  for (const promo of activePromos) {
    const matchingItems = items.filter((item) => {
      const prod = productById.get(item.productId);
      if (!prod) return false;
      if (promo.appliesTo === 'all') return true;
      if (promo.appliesTo === 'category') return prod.categoryId === promo.categoryId;
      if (promo.appliesTo === 'products') {
        return Boolean(promo.productIds?.includes(prod.id));
      }
      return false;
    });

    if (matchingItems.length === 0) continue;

    let discountGs = 0;

    if (promo.type === '2x1') {
      // Expand matching units sorted ascending by unit price; every pair makes the cheaper unit free
      const unitPrices: number[] = [];
      for (const item of matchingItems) {
        const effectiveUnit = item.unit_price + item.options_unit_total;
        for (let q = 0; q < item.quantity; q++) {
          unitPrices.push(effectiveUnit);
        }
      }
      unitPrices.sort((a, b) => a - b);
      const freeUnits = Math.floor(unitPrices.length / 2);
      for (let i = 0; i < freeUnits; i++) {
        discountGs += unitPrices[i];
      }
    } else if (promo.type === 'percent_off') {
      const matchingSubtotal = matchingItems.reduce((sum, i) => sum + i.line_total, 0);
      discountGs = Math.round((matchingSubtotal * Math.min(100, Math.max(0, promo.value))) / 100);
    } else if (promo.type === 'fixed_off') {
      const matchingSubtotal = matchingItems.reduce((sum, i) => sum + i.line_total, 0);
      discountGs = Math.min(matchingSubtotal, Math.max(0, Math.round(promo.value)));
    }

    if (discountGs > 0) {
      appliedPromos.push({
        promoId: promo.id,
        name: promo.name,
        discountGs,
      });
    }
  }

  const subtotalGs = items.reduce((sum, i) => sum + i.line_total, 0);
  const rawTotal = appliedPromos.reduce((sum, a) => sum + a.discountGs, 0);
  const totalDiscountGs = Math.min(subtotalGs, Math.round(rawTotal));

  return {
    activePromos,
    appliedPromos,
    totalDiscountGs,
  };
}

export interface LoyaltyRewardEvaluation {
  eligible: boolean;
  stampsCurrent: number;
  stampsRequired: number;
  rewardLabel: string;
  rewardProduct?: Product;
  /** If reward product is already in cart, we discount 1 unit's price; otherwise we attach it free as a Gs. 0 reward line */
  mode: 'discount_in_cart' | 'free_bonus_item' | 'none';
  discountGs: number;
}

/**
 * Evaluates whether a customer automatically unlocks their loyalty stamp reward at checkout.
 */
export function evaluateLoyaltyReward(
  restaurant: Restaurant,
  customer: Customer | null,
  products: Product[],
  items: OrderItem[]
): LoyaltyRewardEvaluation {
  const required = Math.max(1, restaurant.loyaltyStampsRequired || 8);
  const current = customer?.loyaltyStamps ?? 0;

  if (restaurant.loyaltyEnabled === false || !customer || current < required) {
    return {
      eligible: false,
      stampsCurrent: current,
      stampsRequired: required,
      rewardLabel: restaurant.loyaltyRewardLabel,
      mode: 'none',
      discountGs: 0,
    };
  }

  const rewardProduct =
    (restaurant.loyaltyRewardProductId
      ? products.find((p) => p.id === restaurant.loyaltyRewardProductId)
      : undefined) ??
    products.find((p) => p.restaurantId === restaurant.id && p.isActive && p.priceGs > 0);

  if (rewardProduct) {
    const inCart = items.find((i) => i.productId === rewardProduct.id);
    if (inCart) {
      return {
        eligible: true,
        stampsCurrent: current,
        stampsRequired: required,
        rewardLabel: restaurant.loyaltyRewardLabel || `1 ${rewardProduct.name} gratis`,
        rewardProduct,
        mode: 'discount_in_cart',
        discountGs: Math.round(inCart.unit_price),
      };
    }

    return {
      eligible: true,
      stampsCurrent: current,
      stampsRequired: required,
      rewardLabel: restaurant.loyaltyRewardLabel || `1 ${rewardProduct.name} gratis`,
      rewardProduct,
      mode: 'free_bonus_item',
      discountGs: 0,
    };
  }

  // Fallback: discount cheapest item in cart
  const cheapest = [...items].sort((a, b) => a.unit_price - b.unit_price)[0];
  return {
    eligible: true,
    stampsCurrent: current,
    stampsRequired: required,
    rewardLabel: restaurant.loyaltyRewardLabel || 'Producto gratis por fidelidad',
    mode: cheapest ? 'discount_in_cart' : 'none',
    discountGs: cheapest ? Math.round(cheapest.unit_price) : 0,
  };
}

export function getRewardProductValueGs(product?: Product): number {
  if (!product) return 0;
  return getEffectiveProductPrice(product);
}
