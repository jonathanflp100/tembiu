import React from 'react';
import type { OptionGroup, Product } from '../../types';
import { formatGs } from '../../lib/currency';
import { getEffectiveProductPrice, resolveProductOptionGroups } from '../../lib/pricing';
import { isProductSoldOutNow, isPromoActiveNow } from '../../lib/datetime';

interface ProductRowProps {
  product: Product;
  reusableOptionGroups?: OptionGroup[];
  quantityInCart: number;
  disabled?: boolean;
  onSelect: (product: Product) => void;
}

export const ProductRow: React.FC<ProductRowProps> = ({
  product,
  reusableOptionGroups = [],
  quantityInCart,
  disabled = false,
  onSelect,
}) => {
  const effectivePrice = getEffectiveProductPrice(product);
  const hasPromo = isPromoActiveNow(product);
  const soldOut = isProductSoldOutNow(product);

  // For half-and-half pizzas with base price 0, display "Desde Gs. X" based on cheapest flavor
  const resolvedGroups = resolveProductOptionGroups(product, reusableOptionGroups);
  const halfHalfGroup = resolvedGroups.find(
    (g) => g.pricingMode === 'highest_option' || g.pricingMode === 'average_option'
  );
  const minHalfPrice =
    effectivePrice === 0 && halfHalfGroup && halfHalfGroup.options.length > 0
      ? Math.min(...halfHalfGroup.options.map((o) => o.priceGs))
      : null;

  const isUnavailable = soldOut || disabled;

  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => {
        if (!soldOut) onSelect(product);
      }}
      className={`group flex w-full items-stretch justify-between gap-3.5 rounded-2xl border bg-white p-3.5 text-left transition-all duration-150 ${
        soldOut
          ? 'border-neutral-200/70 bg-neutral-50/70 opacity-65 cursor-not-allowed'
          : isUnavailable
          ? 'border-neutral-200/80 opacity-80 hover:border-neutral-300 cursor-pointer'
          : 'border-neutral-200/80 hover:border-neutral-300 hover:shadow-sm active:scale-[0.99] cursor-pointer'
      }`}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          <h3
            className={`text-[15px] font-bold leading-snug ${
              soldOut ? 'text-neutral-500' : 'text-neutral-950'
            }`}
          >
            {product.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs sm:text-[13px] leading-relaxed text-neutral-500">
            {product.description}
          </p>
          {((product.tags && product.tags.length > 0) || product.prepTimeMinutes) && (
            <p className="mt-1 text-[11px] font-medium text-neutral-400">
              {[
                ...(product.tags ?? []),
                product.prepTimeMinutes ? `~${product.prepTimeMinutes} min` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
          {soldOut ? (
            <span className="text-xs font-semibold text-neutral-500">Agotado</span>
          ) : (
            <>
              <span className="text-[15px] font-bold text-neutral-950">
                {minHalfPrice !== null ? `Desde ${formatGs(minHalfPrice)}` : formatGs(effectivePrice)}
              </span>
              {hasPromo && (
                <span className="text-xs text-neutral-400 line-through">
                  {formatGs(product.priceGs)}
                </span>
              )}
              {quantityInCart > 0 && (
                <span className="text-xs font-bold text-[var(--brand-primary)]">
                  · {quantityInCart} en tu pedido
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Square thumbnail on right (96x96 fixed dimensions) */}
      <div
        className={`relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border ${
          soldOut
            ? 'border-neutral-200 bg-neutral-100 grayscale'
            : 'border-neutral-100 bg-neutral-50 group-hover:bg-neutral-100/80 transition-colors'
        }`}
      >
        {product.imageThumbUrl ? (
          <img
            src={product.imageThumbUrl}
            alt={product.name}
            width={96}
            height={96}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-24 w-24 object-cover"
          />
        ) : (
          <span className="text-4xl select-none" role="img" aria-label={product.name}>
            {product.emoji}
          </span>
        )}
      </div>
    </button>
  );
};
