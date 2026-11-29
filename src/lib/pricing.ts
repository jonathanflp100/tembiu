import type {
  CartItem,
  CartSelectedOption,
  OptionGroup,
  OrderItem,
  OrderItemOption,
  Product,
} from '../types';
import { isProductSoldOutNow, isPromoActiveNow } from './datetime';

/**
 * Resolves all active OptionGroups for a product, merging reusable groups (by optionGroupIds)
 * with any inline optionGroups on the product (reusable definition takes precedence by ID).
 */
export function resolveProductOptionGroups(
  product: Product,
  reusableOptionGroups: OptionGroup[] = []
): OptionGroup[] {
  const reusableMap = new Map(reusableOptionGroups.map((g) => [g.id, g]));
  const result: OptionGroup[] = [];
  const seen = new Set<string>();

  if (product.optionGroupIds && product.optionGroupIds.length > 0) {
    for (const id of product.optionGroupIds) {
      const found = reusableMap.get(id);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        result.push(found);
      }
    }
  }

  for (const inlineGroup of product.optionGroups || []) {
    if (seen.has(inlineGroup.id)) continue;
    seen.add(inlineGroup.id);
    // If an inline group shares ID with a reusable group, always use the latest reusable definition
    result.push(reusableMap.get(inlineGroup.id) ?? inlineGroup);
  }

  return result;
}

/**
 * Active base price for a product (promoPriceGs if valid, active today, and lower than priceGs).
 */
export function getEffectiveProductPrice(product: Product, now: Date = new Date()): number {
  if (isPromoActiveNow(product, now) && typeof product.promoPriceGs === 'number') {
    return Math.round(product.promoPriceGs);
  }
  return Math.round(product.priceGs);
}

/**
 * Computes per-unit option total for a product given selected options.
 * Supports 'sum', 'highest_option' (más caro), and 'average_option' (promedio).
 */
export function computeProductOptionsPricing(
  product: Product,
  selectedOptions: CartSelectedOption[],
  reusableOptionGroups: OptionGroup[] = []
): {
  optionsSnapshot: OrderItemOption[];
  optionsUnitTotal: number;
} {
  const optionsSnapshot: OrderItemOption[] = [];
  let optionsUnitTotal = 0;

  const groups = resolveProductOptionGroups(product, reusableOptionGroups);

  for (const group of groups) {
    const groupSelections = selectedOptions.filter(
      (s) => s.optionGroupId === group.id && s.quantity > 0
    );

    if (groupSelections.length === 0) continue;

    let groupMaxPrice = 0;
    let groupSumPrice = 0;
    let groupSelectedPrices: number[] = [];

    for (const sel of groupSelections) {
      const opt = group.options.find((o) => o.id === sel.optionId && o.isAvailable);
      if (!opt) continue;

      const qty = group.allowQuantity
        ? Math.min(Math.max(1, Math.round(sel.quantity)), opt.maxQuantity ?? group.maxSelect)
        : 1;

      const unitOptPrice = Math.round(opt.priceGs);

      optionsSnapshot.push({
        optionGroupId: group.id,
        optionGroupName: group.name,
        optionId: opt.id,
        name: opt.name,
        priceGs: unitOptPrice,
        quantity: qty,
      });

      if (group.pricingMode === 'highest_option') {
        if (unitOptPrice > groupMaxPrice) {
          groupMaxPrice = unitOptPrice;
        }
      } else if (group.pricingMode === 'average_option') {
        for (let k = 0; k < qty; k++) {
          groupSelectedPrices.push(unitOptPrice);
        }
      } else {
        groupSumPrice += unitOptPrice * qty;
      }
    }

    if (group.pricingMode === 'highest_option') {
      optionsUnitTotal += groupMaxPrice;
    } else if (group.pricingMode === 'average_option') {
      if (groupSelectedPrices.length > 0) {
        const avg =
          groupSelectedPrices.reduce((acc, p) => acc + p, 0) / groupSelectedPrices.length;
        optionsUnitTotal += Math.round(avg);
      }
    } else {
      optionsUnitTotal += groupSumPrice;
    }
  }

  return {
    optionsSnapshot,
    optionsUnitTotal: Math.round(optionsUnitTotal),
  };
}

/**
 * Validates option group selections against min/max/required rules.
 * Returns array of invalid optionGroupIds.
 */
export function getInvalidOptionGroupIds(
  product: Product,
  selectedOptions: CartSelectedOption[],
  reusableOptionGroups: OptionGroup[] = []
): string[] {
  const invalidIds: string[] = [];
  const groups = resolveProductOptionGroups(product, reusableOptionGroups);

  for (const group of groups) {
    const groupSelections = selectedOptions.filter(
      (s) => s.optionGroupId === group.id && s.quantity > 0
    );
    const totalCount = groupSelections.reduce(
      (sum, s) => sum + (group.allowQuantity ? s.quantity : 1),
      0
    );

    const minNeeded = group.required ? Math.max(1, group.minSelect) : group.minSelect;
    if (totalCount < minNeeded || totalCount > group.maxSelect) {
      invalidIds.push(group.id);
    }
  }

  return invalidIds;
}

export function getGroupSelectionCount(
  group: OptionGroup,
  selectedOptions: CartSelectedOption[]
): number {
  return selectedOptions
    .filter((s) => s.optionGroupId === group.id && s.quantity > 0)
    .reduce((sum, s) => sum + (group.allowQuantity ? s.quantity : 1), 0);
}

/**
 * Authoritatively builds OrderItem snapshots from catalog products (never trusts client totals).
 */
export function buildOrderItemsFromCatalog(
  cartItems: CartItem[],
  catalogProducts: Product[],
  reusableOptionGroups: OptionGroup[] = []
): { items: OrderItem[]; subtotalGs: number } {
  const items: OrderItem[] = [];
  let subtotalGs = 0;

  for (const ci of cartItems) {
    const product = catalogProducts.find((p) => p.id === ci.productId);
    if (!product || !product.isActive || isProductSoldOutNow(product)) continue;

    const quantity = Math.max(1, Math.round(ci.quantity));
    const unitPrice = getEffectiveProductPrice(product);
    const { optionsSnapshot, optionsUnitTotal } = computeProductOptionsPricing(
      product,
      ci.selectedOptions,
      reusableOptionGroups
    );

    const lineTotal = Math.round((unitPrice + optionsUnitTotal) * quantity);
    subtotalGs += lineTotal;

    items.push({
      id: ci.cartItemId,
      productId: product.id,
      name_snapshot: product.name,
      unit_price: unitPrice,
      options: optionsSnapshot,
      options_unit_total: optionsUnitTotal,
      quantity,
      line_total: lineTotal,
      note: ci.note?.trim().slice(0, 140) || undefined,
      emoji: product.emoji,
    });
  }

  return {
    items,
    subtotalGs: Math.round(subtotalGs),
  };
}
