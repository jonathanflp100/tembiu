import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Trash2, Tag, AlertCircle, ShoppingBag, ArrowRight, X } from 'lucide-react';
import type { FulfillmentType, Product, Restaurant } from '../../types';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../ui/sheet';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { formatGs } from '../../lib/currency';
import { buildOrderItemsFromCatalog, getEffectiveProductPrice } from '../../lib/pricing';
import { getLowestDeliveryFeeForRestaurant } from '../../lib/geo';
import { evaluateAutoPromos } from '../../lib/promos';
import { getUpsellSuggestions } from '../../services/menuService';
import { validateCoupon, type CouponValidationResult } from '../../services/couponService';
import { useTembiuStore } from '../../store/useTembiuStore';
import { generateId } from '../../lib/utils';

interface CartDrawerProps {
  restaurant: Restaurant;
  products: Product[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fulfillmentType: FulfillmentType;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  restaurant,
  products,
  open,
  onOpenChange,
  fulfillmentType,
  onProceedToCheckout,
}) => {
  const cart = useTembiuStore((s) => s.cartsByRestaurant[restaurant.id]);
  const reusableOptionGroups = useTembiuStore((s) => s.reusableOptionGroups);
  const allAutoPromos = useTembiuStore((s) => s.autoPromos);
  const updateQty = useTembiuStore((s) => s.updateCartItemQuantity);
  const removeItem = useTembiuStore((s) => s.removeCartItem);
  const addToCart = useTembiuStore((s) => s.addToCart);
  const setCartCoupon = useTembiuStore((s) => s.setCartCoupon);
  const authenticatedPhone = useTembiuStore((s) => s.authenticatedCustomerPhone);

  const [couponInput, setCouponInput] = useState(cart?.couponCode || '');
  const [couponResult, setCouponResult] = useState<CouponValidationResult | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const cartItems = cart?.items ?? [];

  const { items: resolvedItems, subtotalGs } = useMemo(
    () => buildOrderItemsFromCatalog(cartItems, products, reusableOptionGroups),
    [cartItems, products, reusableOptionGroups]
  );

  // Re-validate applied coupon whenever subtotal changes
  useEffect(() => {
    const activeCode = cart?.couponCode || '';
    if (!activeCode) {
      setCouponResult(null);
      return;
    }
    setCouponInput(activeCode);
    let cancelled = false;
    validateCoupon({
      restaurantId: restaurant.id,
      code: activeCode,
      subtotalGs,
      customerPhone: authenticatedPhone || undefined,
    }).then((res) => {
      if (!cancelled) setCouponResult(res);
    });
    return () => {
      cancelled = true;
    };
  }, [cart?.couponCode, restaurant.id, subtotalGs, authenticatedPhone]);

  const upsellSuggestions = useMemo(
    () =>
      getUpsellSuggestions(
        restaurant.id,
        cartItems.map((i) => i.productId),
        3
      ),
    [restaurant.id, cartItems]
  );

  const autoPromoEval = useMemo(
    () =>
      evaluateAutoPromos(
        resolvedItems,
        products,
        allAutoPromos.filter((p) => p.restaurantId === restaurant.id)
      ),
    [resolvedItems, products, allAutoPromos, restaurant.id]
  );

  const couponDiscountGs = couponResult?.valid ? couponResult.discountGs : 0;
  const autoPromoDiscountGs = autoPromoEval.totalDiscountGs;
  const discountGs = Math.min(subtotalGs, couponDiscountGs + autoPromoDiscountGs);
  const freeThreshold = restaurant.freeDeliveryAboveGs || 0;
  const couponFreeDelivery = Boolean(couponResult?.valid && couponResult.freeDelivery);
  const qualifiesFreeDelivery =
    couponFreeDelivery || (freeThreshold > 0 && subtotalGs >= freeThreshold);
  const estimatedDeliveryFee =
    fulfillmentType === 'delivery'
      ? qualifiesFreeDelivery
        ? 0
        : getLowestDeliveryFeeForRestaurant(restaurant)
      : 0;
  const estimatedTotal = Math.max(0, subtotalGs - discountGs + estimatedDeliveryFee);

  const minRequired = fulfillmentType === 'dine_in' ? 0 : restaurant.minOrderGs;
  const missingForMin = Math.max(0, minRequired - subtotalGs);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    try {
      const res = await validateCoupon({
        restaurantId: restaurant.id,
        code: couponInput,
        subtotalGs,
        customerPhone: authenticatedPhone || undefined,
      });
      setCouponResult(res);
      if (res.valid && res.coupon) {
        setCartCoupon(restaurant.id, res.coupon.code);
      }
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCartCoupon(restaurant.id, '');
    setCouponInput('');
    setCouponResult(null);
  };

  const handleQuickAddUpsell = (product: Product) => {
    addToCart(restaurant.id, {
      cartItemId: generateId('ci'),
      productId: product.id,
      quantity: 1,
      selectedOptions: [],
      note: '',
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="p-0 overflow-hidden">
        {/* Header */}
        <div className="shrink-0 border-b border-neutral-200 px-5 py-4 pr-14">
          <SheetTitle className="font-display text-lg font-extrabold text-neutral-950">
            Tu pedido
          </SheetTitle>
          <SheetDescription className="text-xs text-neutral-500">
            {restaurant.name} ·{' '}
            {fulfillmentType === 'delivery'
              ? 'Delivery'
              : fulfillmentType === 'pickup'
              ? 'Retiro en local'
              : 'Comer aquí'}
          </SheetDescription>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {resolvedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-base font-bold text-neutral-900">
                Tu pedido está vacío
              </h3>
              <p className="mt-1 max-w-xs text-sm text-neutral-500">
                Elegí lo que tengas ganas de comer y agregalo al pedido.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => onOpenChange(false)}
              >
                Ver menú
              </Button>
            </div>
          ) : (
            <>
              {/* Minimum order warning */}
              {missingForMin > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-900 tabular-nums">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Te faltan <strong>{formatGs(missingForMin)}</strong> para el pedido mínimo (
                    {formatGs(minRequired)}).
                  </span>
                </div>
              )}

              {/* Cart Items List */}
              <div className="divide-y divide-neutral-100">
                {resolvedItems.map((item) => (
                  <div key={item.id} className="py-3.5 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {item.emoji && (
                            <span className="text-lg leading-none" aria-hidden="true">
                              {item.emoji}
                            </span>
                          )}
                          <h4 className="text-sm font-bold text-neutral-950 leading-snug">
                            {item.name_snapshot}
                          </h4>
                        </div>

                        {item.options.length > 0 && (
                          <ul className="mt-1 space-y-0.5 text-xs text-neutral-500">
                            {item.options.map((opt) => (
                              <li key={`${opt.optionGroupId}_${opt.optionId}`}>
                                {opt.quantity > 1 ? `${opt.quantity}x ` : ''}
                                {opt.name}
                                {opt.priceGs > 0 ? ` (${formatGs(opt.priceGs)})` : ''}
                              </li>
                            ))}
                          </ul>
                        )}

                        {item.note && (
                          <p className="mt-1 text-xs italic text-neutral-500">
                            “{item.note}”
                          </p>
                        )}
                      </div>

                      <span className="shrink-0 text-sm font-bold text-neutral-950 tabular-nums">
                        {formatGs(item.line_total)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => removeItem(restaurant.id, item.id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Quitar</span>
                      </button>

                      <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50">
                        <button
                          type="button"
                          onClick={() => updateQty(restaurant.id, item.id, item.quantity - 1)}
                          aria-label="Restar uno"
                          className="flex h-11 w-10 items-center justify-center text-neutral-700 hover:text-neutral-950 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(restaurant.id, item.id, item.quantity + 1)}
                          aria-label="Sumar uno"
                          className="flex h-11 w-10 items-center justify-center text-neutral-700 hover:text-neutral-950 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cross-sell: "¿Te falta algo?" */}
              {upsellSuggestions.length > 0 && (
                <div className="border-t border-neutral-100 pt-4">
                  <h4 className="text-xs font-bold text-neutral-800">¿Te falta algo?</h4>
                  <div className="mt-2.5 space-y-2">
                    {upsellSuggestions.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-xl border border-neutral-100">
                            {prod.emoji}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-neutral-900">
                              {prod.name}
                            </p>
                            <p className="text-xs font-bold text-neutral-600 tabular-nums">
                              {formatGs(getEffectiveProductPrice(prod))}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleQuickAddUpsell(prod)}
                          className="min-h-[44px] shrink-0 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-neutral-50 transition-colors cursor-pointer"
                        >
                          + Agregar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Coupon Box */}
              <div className="border-t border-neutral-100 pt-4">
                <label
                  htmlFor="cart-coupon"
                  className="flex items-center gap-1.5 text-xs font-bold text-neutral-800"
                >
                  <Tag className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  <span>¿Tenés un cupón de descuento?</span>
                </label>

                {cart?.couponCode && couponResult?.valid ? (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-bold text-emerald-800">{cart.couponCode}</p>
                      <p className="text-xs text-emerald-700">{couponResult.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      aria-label="Quitar cupón"
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="mt-2 flex gap-2">
                    <Input
                      id="cart-coupon"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Ej: BIENVENIDO10"
                      className="uppercase"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      disabled={checkingCoupon || !couponInput.trim()}
                    >
                      Aplicar
                    </Button>
                  </form>
                )}

                {couponResult && !couponResult.valid && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {couponResult.message}
                  </p>
                )}
              </div>

              {/* Totals Breakdown */}
              <div className="space-y-2 border-t border-neutral-100 pt-4 text-sm tabular-nums">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span>{formatGs(subtotalGs)}</span>
                </div>
                {autoPromoEval.appliedPromos.map((ap) => (
                  <div key={ap.promoId} className="flex justify-between text-emerald-700 font-medium">
                    <span>Promo ({ap.name})</span>
                    <span>-{formatGs(ap.discountGs)}</span>
                  </div>
                ))}
                {couponDiscountGs > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Descuento ({cart?.couponCode})</span>
                    <span>-{formatGs(couponDiscountGs)}</span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-600">
                  <span>Envío</span>
                  <span>
                    {fulfillmentType === 'delivery'
                      ? qualifiesFreeDelivery
                        ? couponFreeDelivery
                          ? `Gratis (${cart?.couponCode})`
                          : 'Gratis'
                        : `Desde ${formatGs(estimatedDeliveryFee)}`
                      : 'Gratis'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-neutral-200/80 pt-2.5 text-base font-extrabold text-neutral-950">
                  <span>Total estimado</span>
                  <span>{formatGs(estimatedTotal)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Bottom CTA */}
        {resolvedItems.length > 0 && (
          <div className="shrink-0 border-t border-neutral-200 bg-white px-5 py-4 pb-safe">
            <Button
              type="button"
              size="lg"
              disabled={missingForMin > 0 || restaurant.isPaused}
              onClick={() => {
                onOpenChange(false);
                onProceedToCheckout();
              }}
              className="w-full justify-between tabular-nums"
            >
              <span>
                {restaurant.isPaused ? 'Pedidos pausados' : 'Continuar al pago'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {formatGs(estimatedTotal)}
                <ArrowRight className="h-4 w-4" />
              </span>
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
