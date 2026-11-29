import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ShoppingBag, SearchX, AlertOctagon } from 'lucide-react';
import type { FulfillmentType, Product } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { evaluateSubscriptionRules } from '../services/restaurantService';
import { buildOrderItemsFromCatalog } from '../lib/pricing';
import { isCategoryAvailableNow } from '../lib/datetime';
import { isAutoPromoActiveNow } from '../lib/promos';
import { formatGs } from '../lib/currency';
import { RestaurantBrandProvider } from '../components/storefront/RestaurantBrandProvider';
import { RestaurantHeader } from '../components/storefront/RestaurantHeader';
import { CategoryTabs } from '../components/storefront/CategoryTabs';
import { ProductRow } from '../components/storefront/ProductRow';
import { ProductSheet } from '../components/storefront/ProductSheet';
import { CartDrawer } from '../components/storefront/CartDrawer';
import { RestaurantFooter } from '../components/storefront/RestaurantFooter';
import { PWAInstallPrompt } from '../components/pwa/PWAInstallPrompt';
import { Button } from '../components/ui/button';

export const StorefrontPage: React.FC = () => {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const tableNumber = searchParams.get('mesa');
  const openCartParam = searchParams.get('carrito') === '1';

  const restaurant = useTembiuStore((s) =>
    s.restaurants.find((r) => r.slug.toLowerCase() === slug.toLowerCase())
  );
  const allCategories = useTembiuStore((s) => s.categories);
  const allProducts = useTembiuStore((s) => s.products);
  const allAutoPromos = useTembiuStore((s) => s.autoPromos);
  const reusableOptionGroups = useTembiuStore((s) => s.reusableOptionGroups);
  const subscription = useTembiuStore((s) =>
    restaurant ? s.subscriptions.find((sub) => sub.restaurantId === restaurant.id) : undefined
  );
  const cart = useTembiuStore((s) => (restaurant ? s.cartsByRestaurant[restaurant.id] : undefined));
  const addToCart = useTembiuStore((s) => s.addToCart);
  const setCartFulfillment = useTembiuStore((s) => s.setCartFulfillment);
  const hasCompletedOrder = useTembiuStore((s) =>
    restaurant ? Boolean(s.completedOrderSlugs[restaurant.slug]) : false
  );
  const hasDismissedPwa = useTembiuStore((s) =>
    restaurant ? Boolean(s.dismissedPwaPromptSlugs[restaurant.slug]) : false
  );
  const dismissPwaPrompt = useTembiuStore((s) => s.dismissPwaPromptForSlug);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(openCartParam);
  const [activeCategoryId, setActiveCategoryId] = useState('');

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // Sync fulfillment if ?mesa=N is present in URL
  const fulfillmentType: FulfillmentType = useMemo(() => {
    if (tableNumber && (!cart?.fulfillmentType || cart.fulfillmentType === 'dine_in')) {
      return 'dine_in';
    }
    if (!tableNumber && cart?.fulfillmentType === 'dine_in') {
      return 'delivery';
    }
    return cart?.fulfillmentType || 'delivery';
  }, [cart?.fulfillmentType, tableNumber]);

  useEffect(() => {
    if (restaurant && tableNumber) {
      setCartFulfillment(restaurant.id, 'dine_in');
    }
  }, [restaurant, tableNumber, setCartFulfillment]);

  useEffect(() => {
    if (openCartParam) {
      setCartOpen(true);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('carrito');
      setSearchParams(nextParams, { replace: true });
    }
  }, [openCartParam, searchParams, setSearchParams]);

  const categories = useMemo(() => {
    if (!restaurant) return [];
    return allCategories
      .filter((c) => c.restaurantId === restaurant.id && c.isActive && isCategoryAvailableNow(c))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [allCategories, restaurant]);

  const products = useMemo(() => {
    if (!restaurant) return [];
    return allProducts
      .filter((p) => p.restaurantId === restaurant.id && p.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [allProducts, restaurant]);

  const activeAutoPromos = useMemo(() => {
    if (!restaurant) return [];
    return allAutoPromos.filter(
      (p) => p.restaurantId === restaurant.id && isAutoPromoActiveNow(p)
    );
  }, [allAutoPromos, restaurant]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const visibleCategories = useMemo(
    () =>
      categories.filter((cat) =>
        filteredProducts.some((p) => p.categoryId === cat.id)
      ),
    [categories, filteredProducts]
  );

  // Default active category
  useEffect(() => {
    if (visibleCategories.length > 0 && !visibleCategories.some((c) => c.id === activeCategoryId)) {
      setActiveCategoryId(visibleCategories[0].id);
    }
  }, [visibleCategories, activeCategoryId]);

  // Scroll spy for sticky category tabs
  useEffect(() => {
    if (visibleCategories.length === 0) return;

    const handleScroll = () => {
      const offset = 110;
      let currentId = visibleCategories[0].id;
      for (const cat of visibleCategories) {
        const el = sectionRefs.current[cat.id];
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= offset) {
            currentId = cat.id;
          }
        }
      }
      setActiveCategoryId(currentId);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [visibleCategories]);

  const cartItems = cart?.items ?? [];
  const { subtotalGs } = useMemo(
    () => buildOrderItemsFromCatalog(cartItems, products, reusableOptionGroups),
    [cartItems, products, reusableOptionGroups]
  );
  const totalItemCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems]
  );

  const qtyByProductId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.productId] = (map[item.productId] || 0) + item.quantity;
    }
    return map;
  }, [cartItems]);

  if (!restaurant) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E8590C] text-3xl shadow-sm">
          🍲
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-neutral-950">
          Restaurante no encontrado
        </h1>
        <p className="mt-1.5 max-w-sm text-sm text-neutral-600">
          Verificá la dirección del enlace o probá con uno de los locales de ejemplo.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/don-pepe">Ir a Lomitería Don Pepe</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Volver al inicio</Link>
          </Button>
        </div>
      </div>
    );
  }

  const effectiveSubscription = subscription ? evaluateSubscriptionRules(subscription) : null;

  // Suspended or cancelled subscription -> "Temporalmente fuera de servicio" (data never deleted)
  if (effectiveSubscription?.status === 'suspended' || effectiveSubscription?.status === 'cancelled') {
    return (
      <RestaurantBrandProvider restaurant={restaurant}>
        <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-4xl shadow-sm border border-neutral-200">
            {restaurant.logoEmoji}
          </div>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-neutral-950">
            {restaurant.name}
          </h1>
          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700">
            <AlertOctagon className="h-4 w-4 text-neutral-500" />
            <span>Temporalmente fuera de servicio</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-neutral-500">
            En este momento no estamos recibiendo pedidos online. Volvé a intentarlo más tarde.
          </p>
          <Link to="/" className="mt-8 text-xs font-medium text-neutral-400 hover:text-neutral-700">
            Hecho con Tembiú
          </Link>
        </div>
      </RestaurantBrandProvider>
    );
  }

  const handleSelectCategory = (categoryId: string) => {
    setActiveCategoryId(categoryId);
    const el = sectionRefs.current[categoryId];
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  return (
    <RestaurantBrandProvider restaurant={restaurant}>
      <RestaurantHeader
        restaurant={restaurant}
        fulfillmentType={fulfillmentType}
        onFulfillmentChange={(next) => setCartFulfillment(restaurant.id, next)}
        tableNumber={tableNumber}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <CategoryTabs
        categories={visibleCategories}
        activeCategoryId={activeCategoryId}
        onSelectCategory={handleSelectCategory}
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6">
        {/* Active Automatic Promotions */}
        {activeAutoPromos.length > 0 && (
          <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold text-emerald-800">Promos activas ahora</span>
              <span className="text-emerald-400" aria-hidden="true">·</span>
              {activeAutoPromos.map((ap, idx) => (
                <span key={ap.id} className="text-xs font-medium text-emerald-900">
                  {ap.name} ({ap.startTime}–{ap.endTime})
                  {idx < activeAutoPromos.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Post-first-order PWA install invitation */}
        {hasCompletedOrder && !hasDismissedPwa && (
          <div className="mb-6">
            <PWAInstallPrompt
              restaurant={restaurant}
              onDismiss={() => dismissPwaPrompt(restaurant.slug)}
            />
          </div>
        )}

        {visibleCategories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200/80 bg-white py-16 px-6 text-center">
            <SearchX className="h-10 w-10 text-neutral-400" />
            <h2 className="mt-3 text-base font-bold text-neutral-900">
              No encontramos “{searchQuery}”
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Probá con otra palabra o limpiá el buscador para ver todo el menú.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => setSearchQuery('')}
            >
              Ver todo el menú
            </Button>
          </div>
        ) : (
          <div className="space-y-9">
            {visibleCategories.map((category) => {
              const catProducts = filteredProducts.filter((p) => p.categoryId === category.id);
              return (
                <section
                  key={category.id}
                  id={`cat-${category.id}`}
                  ref={(el) => {
                    sectionRefs.current[category.id] = el;
                  }}
                  className="scroll-mt-16"
                >
                  <div className="mb-3.5 flex items-baseline justify-between">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-neutral-950">
                      {category.name}
                    </h2>
                    <span className="text-xs font-medium text-neutral-400 tabular-nums">
                      {catProducts.length} {catProducts.length === 1 ? 'opción' : 'opciones'}
                    </span>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
                    {catProducts.map((product) => (
                      <ProductRow
                        key={product.id}
                        product={product}
                        reusableOptionGroups={reusableOptionGroups}
                        quantityInCart={qtyByProductId[product.id] || 0}
                        disabled={restaurant.isPaused}
                        onSelect={setSelectedProduct}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <RestaurantFooter restaurant={restaurant} />

      {/* Fixed Bottom Cart Bar ("Ver pedido · N items · Gs. X") */}
      {totalItemCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none px-4 pb-safe pt-2">
          <div className="mx-auto max-w-xl pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl bg-[var(--brand-primary)] px-5 py-3 text-sm font-bold text-white shadow-xl shadow-black/15 hover:brightness-95 active:scale-[0.99] transition-all tabular-nums cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>
                  Ver pedido · {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
                </span>
              </span>
              <span className="font-extrabold">{formatGs(subtotalGs)}</span>
            </button>
          </div>
        </div>
      )}

      {/* Product Detail Bottom Sheet */}
      <ProductSheet
        product={selectedProduct}
        open={Boolean(selectedProduct)}
        onOpenChange={(open) => {
          if (!open) setSelectedProduct(null);
        }}
        isRestaurantPaused={restaurant.isPaused}
        onAddToCart={(item) => addToCart(restaurant.id, item)}
      />

      {/* Cart Drawer */}
      <CartDrawer
        restaurant={restaurant}
        products={products}
        open={cartOpen}
        onOpenChange={setCartOpen}
        fulfillmentType={fulfillmentType}
        onProceedToCheckout={() =>
          navigate(`/${restaurant.slug}/checkout${tableNumber ? `?mesa=${tableNumber}` : ''}`)
        }
      />
    </RestaurantBrandProvider>
  );
};
