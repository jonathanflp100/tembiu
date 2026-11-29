import type { Category, OptionGroup, Product, ProductTag } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { generateId } from '../lib/utils';
import { getAsuncionParts, isProductSoldOutNow } from '../lib/datetime';
import { resolveProductOptionGroups } from '../lib/pricing';

export interface RestaurantMenuData {
  categories: Category[];
  products: Product[];
}

export async function getMenu(restaurantId: string): Promise<RestaurantMenuData> {
  const state = useTembiuStore.getState();
  const categories = state.categories
    .filter((c) => c.restaurantId === restaurantId && c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const products = state.products
    .filter((p) => p.restaurantId === restaurantId && p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return { categories, products };
}

export async function getProductById(productId: string): Promise<Product | null> {
  return useTembiuStore.getState().products.find((p) => p.id === productId) ?? null;
}

/**
 * Returns up to 3 cross-sell suggestions not currently in the cart (drinks, desserts, sides).
 */
export function getUpsellSuggestions(
  restaurantId: string,
  cartProductIds: string[],
  limit = 3
): Product[] {
  const state = useTembiuStore.getState();
  const inCartSet = new Set(cartProductIds);

  const candidates = state.products.filter((p) => {
    if (p.restaurantId !== restaurantId || !p.isActive || isProductSoldOutNow(p)) return false;
    if (inCartSet.has(p.id) || p.priceGs <= 0) return false;
    const groups = resolveProductOptionGroups(p, state.reusableOptionGroups);
    const hasRequiredGroups = groups.some((g) => g.required);
    return !hasRequiredGroups && Boolean(p.isUpsellCandidate);
  });

  candidates.sort((a, b) => a.priceGs - b.priceGs);
  return candidates.slice(0, limit);
}

// === CATEGORY CRUD ===

export async function createCategory(input: {
  restaurantId: string;
  name: string;
  availableFrom?: string;
  availableTo?: string;
}): Promise<Category> {
  const state = useTembiuStore.getState();
  const name = input.name.trim();
  if (!name) throw new Error('Escribí un nombre para la categoría.');

  const existing = state.categories.filter((c) => c.restaurantId === input.restaurantId);
  const maxOrder = existing.reduce((max, c) => Math.max(max, c.sortOrder), 0);

  const category: Category = {
    id: generateId('cat'),
    restaurantId: input.restaurantId,
    name,
    sortOrder: maxOrder + 1,
    isActive: true,
    availableFrom: input.availableFrom || undefined,
    availableTo: input.availableTo || undefined,
  };
  state._addCategory(category);
  return category;
}

export async function updateCategory(
  categoryId: string,
  patch: Partial<Pick<Category, 'name' | 'isActive' | 'availableFrom' | 'availableTo'>>
): Promise<void> {
  useTembiuStore.getState()._updateCategory(categoryId, patch);
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const state = useTembiuStore.getState();
  const hasProducts = state.products.some((p) => p.categoryId === categoryId);
  if (hasProducts) {
    throw new Error('Mové o eliminá los productos de esta categoría antes de borrarla.');
  }
  state._deleteCategory(categoryId);
}

export async function reorderCategories(
  restaurantId: string,
  orderedIds: string[]
): Promise<void> {
  useTembiuStore.getState()._reorderCategories(restaurantId, orderedIds);
}

// === PRODUCT CRUD ===

export async function saveProduct(
  product: Omit<Product, 'id' | 'sortOrder'> & { id?: string; sortOrder?: number }
): Promise<Product> {
  const state = useTembiuStore.getState();
  const cleanName = product.name.trim();
  if (!cleanName) throw new Error('Escribí el nombre del producto.');

  // Never store base64 data URLs in state/localStorage
  const safeThumb =
    product.imageThumbUrl && !product.imageThumbUrl.startsWith('data:')
      ? product.imageThumbUrl
      : undefined;
  const safeFull =
    product.imageFullUrl && !product.imageFullUrl.startsWith('data:')
      ? product.imageFullUrl
      : undefined;

  const cleanPrice = Math.max(0, Math.round(product.priceGs));
  const cleanPromo =
    typeof product.promoPriceGs === 'number' &&
    product.promoPriceGs > 0 &&
    product.promoPriceGs < cleanPrice
      ? Math.round(product.promoPriceGs)
      : undefined;

  // Keep linked optionGroups synced for seamless backwards compatibility
  const linkedGroupIds = product.optionGroupIds ?? [];
  const linkedGroups = linkedGroupIds
    .map((id) => state.reusableOptionGroups.find((g) => g.id === id))
    .filter((g): g is OptionGroup => Boolean(g));

  if (product.id) {
    const existing = state.products.find((p) => p.id === product.id);
    if (!existing) throw new Error('Producto no encontrado.');
    const updated: Product = {
      ...existing,
      ...product,
      id: existing.id,
      name: cleanName,
      description: product.description.trim(),
      priceGs: cleanPrice,
      promoPriceGs: cleanPromo,
      promoEndsAt: cleanPromo ? product.promoEndsAt || undefined : undefined,
      sku: product.sku?.trim() || undefined,
      tags: product.tags && product.tags.length > 0 ? product.tags : undefined,
      prepTimeMinutes:
        product.prepTimeMinutes && product.prepTimeMinutes > 0
          ? Math.round(product.prepTimeMinutes)
          : undefined,
      imageThumbUrl: safeThumb,
      imageFullUrl: safeFull,
      optionGroupIds: linkedGroupIds,
      optionGroups: linkedGroups,
    };
    state._updateProduct(existing.id, updated);
    return updated;
  }

  const sameCat = state.products.filter(
    (p) => p.restaurantId === product.restaurantId && p.categoryId === product.categoryId
  );
  const maxSort = sameCat.reduce((m, p) => Math.max(m, p.sortOrder), 0);

  const created: Product = {
    ...product,
    id: generateId('prod'),
    name: cleanName,
    description: product.description.trim(),
    priceGs: cleanPrice,
    promoPriceGs: cleanPromo,
    promoEndsAt: cleanPromo ? product.promoEndsAt || undefined : undefined,
    sku: product.sku?.trim() || undefined,
    tags: product.tags && product.tags.length > 0 ? product.tags : undefined,
    prepTimeMinutes:
      product.prepTimeMinutes && product.prepTimeMinutes > 0
        ? Math.round(product.prepTimeMinutes)
        : undefined,
    emoji: product.emoji.trim() || '🍽️',
    imageThumbUrl: safeThumb,
    imageFullUrl: safeFull,
    optionGroupIds: linkedGroupIds,
    optionGroups: linkedGroups,
    sortOrder: maxSort + 1,
  };
  state._addProduct(created);
  return created;
}

export async function deleteProduct(productId: string): Promise<void> {
  useTembiuStore.getState()._deleteProduct(productId);
}

export async function duplicateProduct(productId: string): Promise<Product> {
  const state = useTembiuStore.getState();
  const orig = state.products.find((p) => p.id === productId);
  if (!orig) throw new Error('Producto no encontrado.');

  const sameCat = state.products.filter((p) => p.categoryId === orig.categoryId);
  const maxSort = sameCat.reduce((m, p) => Math.max(m, p.sortOrder), 0);

  const copy: Product = {
    ...orig,
    id: generateId('prod'),
    name: `${orig.name} (copia)`,
    sku: orig.sku ? `${orig.sku}-COPIA` : undefined,
    sortOrder: maxSort + 1,
    optionGroups: orig.optionGroups.map((g) => ({ ...g })),
    optionGroupIds: orig.optionGroupIds ? [...orig.optionGroupIds] : undefined,
    tags: orig.tags ? [...orig.tags] : undefined,
  };
  state._addProduct(copy);
  return copy;
}

/**
 * One-tap availability switch:
 * - 'available': active and in stock
 * - 'sold_out_today': sets soldOutUntilDate to today in America/Asuncion (auto-resets tomorrow)
 * - 'sold_out_indefinite': sets isSoldOut = true until manually reactivated
 */
export async function setProductAvailability(
  productId: string,
  mode: 'available' | 'sold_out_today' | 'sold_out_indefinite'
): Promise<void> {
  const todayStr = getAsuncionParts(new Date()).dateStr;
  if (mode === 'available') {
    useTembiuStore.getState()._updateProduct(productId, {
      isSoldOut: false,
      soldOutUntilDate: undefined,
    });
  } else if (mode === 'sold_out_today') {
    useTembiuStore.getState()._updateProduct(productId, {
      isSoldOut: false,
      soldOutUntilDate: todayStr,
    });
  } else {
    useTembiuStore.getState()._updateProduct(productId, {
      isSoldOut: true,
      soldOutUntilDate: undefined,
    });
  }
}

/**
 * Bulk percentage price adjustment (e.g. +10% in Bebidas).
 * Always produces clean integer Guaraníes (rounded to nearest Gs. 500 or nearest integer).
 */
export async function bulkAdjustProductPrices(params: {
  restaurantId: string;
  categoryId: string | 'all';
  percentDelta: number; // e.g. 10 for +10%, -5 for -5%
  roundToGs?: number; // default 500
}): Promise<number> {
  const factor = 1 + params.percentDelta / 100;
  const step = params.roundToGs && params.roundToGs > 0 ? params.roundToGs : 1;
  let updatedCount = 0;

  useTembiuStore.getState()._bulkUpdateProducts((products) =>
    products.map((p) => {
      if (p.restaurantId !== params.restaurantId) return p;
      if (params.categoryId !== 'all' && p.categoryId !== params.categoryId) return p;
      if (p.priceGs <= 0) return p;

      updatedCount++;
      const nextPrice = Math.max(0, Math.round((p.priceGs * factor) / step) * step);
      const nextPromo =
        p.promoPriceGs && p.promoPriceGs > 0
          ? Math.max(0, Math.round((p.promoPriceGs * factor) / step) * step)
          : undefined;

      return {
        ...p,
        priceGs: nextPrice,
        promoPriceGs: nextPromo && nextPromo < nextPrice ? nextPromo : undefined,
      };
    })
  );

  return updatedCount;
}

// === REUSABLE OPTION GROUPS CRUD ===

export async function saveReusableOptionGroup(
  group: Omit<OptionGroup, 'id'> & { id?: string },
  linkedProductIds?: string[]
): Promise<OptionGroup> {
  const state = useTembiuStore.getState();
  const cleanName = group.name.trim();
  if (!cleanName) throw new Error('Escribí un nombre para el grupo de opciones.');

  const cleanOptions = group.options
    .filter((o) => o.name.trim().length > 0)
    .map((o) => ({
      ...o,
      id: o.id || generateId('opt'),
      name: o.name.trim(),
      priceGs: Math.max(0, Math.round(o.priceGs)),
    }));

  if (cleanOptions.length === 0) {
    throw new Error('Agregá al menos una opción al grupo.');
  }

  let saved: OptionGroup;
  if (group.id) {
    saved = {
      ...group,
      id: group.id,
      isReusable: true,
      name: cleanName,
      description: group.description?.trim() || undefined,
      minSelect: Math.max(0, Math.round(group.minSelect)),
      maxSelect: Math.max(1, Math.round(group.maxSelect)),
      options: cleanOptions,
    };
    state._updateOptionGroup(group.id, saved);
  } else {
    saved = {
      ...group,
      id: generateId('og'),
      isReusable: true,
      name: cleanName,
      description: group.description?.trim() || undefined,
      minSelect: Math.max(0, Math.round(group.minSelect)),
      maxSelect: Math.max(1, Math.round(group.maxSelect)),
      options: cleanOptions,
    };
    state._addOptionGroup(saved);
  }

  // Sync linked products if provided
  if (linkedProductIds) {
    const linkedSet = new Set(linkedProductIds);
    state._bulkUpdateProducts((products) =>
      products.map((p) => {
        if (p.restaurantId !== saved.restaurantId) return p;
        const currentIds = new Set<string>([
          ...(p.optionGroupIds ?? []),
          ...p.optionGroups.map((g) => g.id),
        ]);
        const shouldLink = linkedSet.has(p.id);
        if (shouldLink) {
          currentIds.add(saved.id);
        } else {
          currentIds.delete(saved.id);
        }
        const nextIds = Array.from(currentIds);
        const latestGroups = useTembiuStore.getState().reusableOptionGroups;
        const nextOptionGroups = nextIds
          .map((id) => latestGroups.find((g) => g.id === id) ?? p.optionGroups.find((g) => g.id === id))
          .filter((g): g is OptionGroup => Boolean(g));
        return {
          ...p,
          optionGroupIds: nextIds,
          optionGroups: nextOptionGroups,
        };
      })
    );
  }

  return saved;
}

export async function deleteReusableOptionGroup(groupId: string): Promise<void> {
  useTembiuStore.getState()._deleteOptionGroup(groupId);
}

// === AI MENU IMPORT ===

export interface AiImportedProduct {
  id: string;
  name: string;
  description: string;
  priceGs: number;
  emoji: string;
  tags: ProductTag[];
}

export interface AiImportedCategory {
  id: string;
  name: string;
  products: AiImportedProduct[];
}

export async function importMenuWithAI(payload: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<AiImportedCategory[]> {
  const response = await fetch('/api/import-menu-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    categories?: Array<{
      name: string;
      products: Array<{
        name: string;
        description?: string;
        priceGs: number;
        emoji?: string;
        tags?: ProductTag[];
      }>;
    }>;
  };

  if (!response.ok) {
    throw new Error(data.error || 'No pudimos analizar el menú con IA.');
  }

  if (!Array.isArray(data.categories) || data.categories.length === 0) {
    throw new Error('La IA no encontró productos en el texto o imagen enviados.');
  }

  return data.categories.map((cat) => ({
    id: generateId('aicat'),
    name: cat.name,
    products: cat.products.map((prod) => ({
      id: generateId('aiprod'),
      name: prod.name,
      description: prod.description || '',
      priceGs: Math.max(0, Math.round(prod.priceGs || 0)),
      emoji: prod.emoji || '🍽️',
      tags: prod.tags || [],
    })),
  }));
}

export async function publishAiImportedMenu(
  restaurantId: string,
  importedCategories: AiImportedCategory[]
): Promise<{ categoriesCreated: number; productsCreated: number }> {
  const state = useTembiuStore.getState();
  let categoriesCreated = 0;
  let productsCreated = 0;

  for (const impCat of importedCategories) {
    const cleanCatName = impCat.name.trim();
    if (!cleanCatName || impCat.products.length === 0) continue;

    // Reuse existing category with same name (case-insensitive) or create new one
    let category = useTembiuStore
      .getState()
      .categories.find(
        (c) =>
          c.restaurantId === restaurantId &&
          c.name.toLowerCase() === cleanCatName.toLowerCase()
      );

    if (!category) {
      category = await createCategory({ restaurantId, name: cleanCatName });
      categoriesCreated++;
    }

    for (const impProd of impCat.products) {
      if (!impProd.name.trim()) continue;
      await saveProduct({
        restaurantId,
        categoryId: category.id,
        name: impProd.name.trim(),
        description: impProd.description.trim(),
        priceGs: Math.max(0, Math.round(impProd.priceGs)),
        emoji: impProd.emoji || '🍽️',
        tags: impProd.tags,
        isSoldOut: false,
        isActive: true,
        isUpsellCandidate: false,
        optionGroups: [],
        optionGroupIds: [],
      });
      productsCreated++;
    }
  }

  void state;
  return { categoriesCreated, productsCreated };
}
