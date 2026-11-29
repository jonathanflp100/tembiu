import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Check, AlertCircle } from 'lucide-react';
import type { CartSelectedOption, OptionGroup, Product } from '../../types';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../ui/sheet';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { formatGs } from '../../lib/currency';
import {
  computeProductOptionsPricing,
  getEffectiveProductPrice,
  getGroupSelectionCount,
  getInvalidOptionGroupIds,
  resolveProductOptionGroups,
} from '../../lib/pricing';
import { isProductSoldOutNow, isPromoActiveNow } from '../../lib/datetime';
import { useTembiuStore } from '../../store/useTembiuStore';
import { generateId } from '../../lib/utils';

interface ProductSheetProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isRestaurantPaused: boolean;
  onAddToCart: (item: {
    cartItemId: string;
    productId: string;
    quantity: number;
    selectedOptions: CartSelectedOption[];
    note: string;
  }) => void;
}

export const ProductSheet: React.FC<ProductSheetProps> = ({
  product,
  open,
  onOpenChange,
  isRestaurantPaused,
  onAddToCart,
}) => {
  const reusableOptionGroups = useTembiuStore((s) => s.reusableOptionGroups);
  const [selectedOptions, setSelectedOptions] = useState<CartSelectedOption[]>([]);
  const [note, setNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product && open) {
      // Start clean so customer explicitly chooses required groups (and sees validation clearly)
      setSelectedOptions([]);
      setNote('');
      setQuantity(1);
    }
  }, [product, open]);

  const resolvedGroups = useMemo(() => {
    if (!product) return [];
    return resolveProductOptionGroups(product, reusableOptionGroups);
  }, [product, reusableOptionGroups]);

  const invalidGroupIds = useMemo(() => {
    if (!product) return [];
    return getInvalidOptionGroupIds(product, selectedOptions, reusableOptionGroups);
  }, [product, selectedOptions, reusableOptionGroups]);

  const pricing = useMemo(() => {
    if (!product) return { unitBase: 0, optionsUnitTotal: 0, total: 0 };
    const unitBase = getEffectiveProductPrice(product);
    const { optionsUnitTotal } = computeProductOptionsPricing(
      product,
      selectedOptions,
      reusableOptionGroups
    );
    return {
      unitBase,
      optionsUnitTotal,
      total: (unitBase + optionsUnitTotal) * quantity,
    };
  }, [product, selectedOptions, quantity, reusableOptionGroups]);

  if (!product) return null;

  const hasPromo = isPromoActiveNow(product);
  const isSoldOut = isProductSoldOutNow(product);

  const isSingleChoice = (group: OptionGroup) => group.maxSelect === 1 && !group.allowQuantity;

  const getOptionQty = (groupId: string, optionId: string) => {
    return (
      selectedOptions.find((s) => s.optionGroupId === groupId && s.optionId === optionId)
        ?.quantity ?? 0
    );
  };

  const handleToggleOption = (group: OptionGroup, optionId: string) => {
    setSelectedOptions((prev) => {
      if (isSingleChoice(group)) {
        const exists = prev.some((s) => s.optionGroupId === group.id && s.optionId === optionId);
        const withoutGroup = prev.filter((s) => s.optionGroupId !== group.id);
        if (exists && !group.required) return withoutGroup;
        return [...withoutGroup, { optionGroupId: group.id, optionId, quantity: 1 }];
      }

      // Multi-select checkbox toggle
      const exists = prev.some((s) => s.optionGroupId === group.id && s.optionId === optionId);
      if (exists) {
        return prev.filter((s) => !(s.optionGroupId === group.id && s.optionId === optionId));
      }

      const currentCount = getGroupSelectionCount(group, prev);
      if (currentCount >= group.maxSelect) {
        return prev;
      }

      return [...prev, { optionGroupId: group.id, optionId, quantity: 1 }];
    });
  };

  const handleOptionQtyChange = (
    group: OptionGroup,
    optionId: string,
    delta: number,
    optionMaxQty?: number
  ) => {
    setSelectedOptions((prev) => {
      const currentQty =
        prev.find((s) => s.optionGroupId === group.id && s.optionId === optionId)?.quantity ?? 0;
      const totalGroupQty = getGroupSelectionCount(group, prev);

      if (delta > 0) {
        if (totalGroupQty >= group.maxSelect) return prev;
        if (optionMaxQty && currentQty >= optionMaxQty) return prev;
      }

      const nextQty = currentQty + delta;
      if (nextQty <= 0) {
        return prev.filter((s) => !(s.optionGroupId === group.id && s.optionId === optionId));
      }

      const exists = prev.some((s) => s.optionGroupId === group.id && s.optionId === optionId);
      if (exists) {
        return prev.map((s) =>
          s.optionGroupId === group.id && s.optionId === optionId
            ? { ...s, quantity: nextQty }
            : s
        );
      }

      return [...prev, { optionGroupId: group.id, optionId, quantity: nextQty }];
    });
  };

  const canSubmit = invalidGroupIds.length === 0 && !isSoldOut && !isRestaurantPaused;

  const handleConfirm = () => {
    if (!canSubmit) return;
    onAddToCart({
      cartItemId: generateId('ci'),
      productId: product.id,
      quantity,
      selectedOptions,
      note: note.trim().slice(0, 140),
    });
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="p-0 overflow-hidden">
        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Large product visual (full 800px URL or clean emoji stage) */}
          <div className="relative flex h-44 sm:h-52 w-full items-center justify-center bg-neutral-100">
            {product.imageFullUrl ? (
              <img
                src={product.imageFullUrl}
                alt={product.name}
                width={800}
                height={450}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-7xl select-none" role="img" aria-label={product.name}>
                {product.emoji}
              </span>
            )}
          </div>

          <div className="p-5 space-y-6">
            {/* Title, Description, Base Price */}
            <div>
              <SheetTitle className="font-display text-xl font-extrabold text-neutral-950 leading-tight">
                {product.name}
              </SheetTitle>
              <SheetDescription className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                {product.description}
              </SheetDescription>

              {pricing.unitBase > 0 && (
                <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                  <span className="text-lg font-bold text-neutral-950">
                    {formatGs(pricing.unitBase)}
                  </span>
                  {hasPromo && (
                    <span className="text-sm text-neutral-400 line-through">
                      {formatGs(product.priceGs)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Option Groups */}
            {resolvedGroups.map((group) => {
              const isInvalid = invalidGroupIds.includes(group.id);
              const count = getGroupSelectionCount(group, selectedOptions);
              const isSingle = isSingleChoice(group);

              return (
                <section
                  key={group.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isInvalid
                      ? 'border-red-300 bg-red-50/50'
                      : 'border-neutral-200/80 bg-neutral-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-neutral-950">{group.name}</h4>
                      {group.description && (
                        <p className="mt-0.5 text-xs text-neutral-500">{group.description}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      {group.required ? (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isInvalid ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {isInvalid && <AlertCircle className="h-3.5 w-3.5" />}
                          {isInvalid
                            ? `Obligatorio (${count}/${group.minSelect})`
                            : 'Listo'}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-neutral-500 tabular-nums">
                          Opcional · {count}/{group.maxSelect}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 divide-y divide-neutral-200/70">
                    {group.options
                      .filter((o) => o.isAvailable)
                      .map((opt) => {
                        const qty = getOptionQty(group.id, opt.id);
                        const checked = qty > 0;
                        const reachedMax = !checked && !isSingle && count >= group.maxSelect;

                        if (group.allowQuantity) {
                          return (
                            <div
                              key={opt.id}
                              className="flex min-h-[48px] items-center justify-between gap-3 py-2.5"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-neutral-900">{opt.name}</p>
                                {opt.priceGs > 0 && (
                                  <p className="text-xs text-neutral-500 tabular-nums">
                                    +{formatGs(opt.priceGs)}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {qty > 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOptionQtyChange(group, opt.id, -1, opt.maxQuantity)
                                      }
                                      aria-label={`Quitar ${opt.name}`}
                                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                                    >
                                      <Minus className="h-4 w-4" />
                                    </button>
                                    <span className="w-5 text-center text-sm font-bold tabular-nums">
                                      {qty}
                                    </span>
                                  </>
                                )}
                                <button
                                  type="button"
                                  disabled={
                                    count >= group.maxSelect ||
                                    (opt.maxQuantity !== undefined && qty >= opt.maxQuantity)
                                  }
                                  onClick={() =>
                                    handleOptionQtyChange(group, opt.id, 1, opt.maxQuantity)
                                  }
                                  aria-label={`Sumar ${opt.name}`}
                                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[var(--brand-primary)] hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={reachedMax}
                            onClick={() => handleToggleOption(group, opt.id)}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 py-2.5 text-left transition-opacity cursor-pointer ${
                              reachedMax ? 'opacity-45 cursor-not-allowed' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-neutral-900">{opt.name}</p>
                              <p className="text-xs text-neutral-500 tabular-nums">
                                {group.pricingMode === 'highest_option' ||
                                group.pricingMode === 'average_option'
                                  ? formatGs(opt.priceGs)
                                  : opt.priceGs > 0
                                  ? `+${formatGs(opt.priceGs)}`
                                  : 'Incluido'}
                              </p>
                            </div>

                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center border transition-colors ${
                                isSingle ? 'rounded-full' : 'rounded-md'
                              } ${
                                checked
                                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                                  : 'border-neutral-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </section>
              );
            })}

            {/* Observation / Note (140 chars) */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="product-note"
                  className="text-sm font-bold text-neutral-900"
                >
                  ¿Alguna aclaración?
                </label>
                <span className="text-xs text-neutral-400 tabular-nums">
                  {note.length}/140
                </span>
              </div>
              <Textarea
                id="product-note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 140))}
                maxLength={140}
                placeholder="Ej: sin cebolla, bien cocido, salsa aparte"
                className="mt-2"
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer: Quantity + Live Add CTA */}
        <div className="shrink-0 border-t border-neutral-200 bg-white px-4 py-3.5 pb-safe">
          {invalidGroupIds.length > 0 && (
            <p className="mb-2 text-center text-xs font-medium text-red-600">
              Completá las opciones obligatorias marcadas en rojo para agregar.
            </p>
          )}
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Restar cantidad"
                className="flex h-12 w-11 items-center justify-center text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-7 text-center text-sm font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Sumar cantidad"
                className="flex h-12 w-11 items-center justify-center text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={!canSubmit}
              onClick={handleConfirm}
              className="flex-1 justify-between tabular-nums"
            >
              <span>{isRestaurantPaused ? 'Pedidos pausados' : 'Agregar'}</span>
              <span>{formatGs(pricing.total)}</span>
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
