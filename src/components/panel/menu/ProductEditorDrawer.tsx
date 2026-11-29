import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Check, Flame, Leaf, Sparkles, Clock, Tag } from 'lucide-react';
import type { Category, OptionGroup, Product, ProductTag } from '../../../types';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../../ui/sheet';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import { Label } from '../../ui/label';
import { formatGsDigits, parseGsInput } from '../../../lib/currency';
import { saveProduct, uploadImage } from '../../../services';

interface ProductEditorDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restaurantId: string;
  categories: Category[];
  reusableOptionGroups: OptionGroup[];
  initialCategoryId: string;
  product: Product | null;
  onSaved?: () => void;
}

const ALL_TAGS: Array<{ value: ProductTag; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { value: 'Picante', label: 'Picante', icon: Flame },
  { value: 'Vegetariano', label: 'Vegetariano', icon: Leaf },
  { value: 'Nuevo', label: 'Nuevo', icon: Sparkles },
];

const QUICK_EMOJIS = ['🥙', '🍔', '🍕', '🍟', '🍗', '🥩', '🥟', '🥗', '🥤', '🍺', '🍰', '☕'];

export const ProductEditorDrawer: React.FC<ProductEditorDrawerProps> = ({
  open,
  onOpenChange,
  restaurantId,
  categories,
  reusableOptionGroups,
  initialCategoryId,
  product,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [priceRaw, setPriceRaw] = useState('');
  const [promoPriceRaw, setPromoPriceRaw] = useState('');
  const [promoEndsAt, setPromoEndsAt] = useState('');
  const [sku, setSku] = useState('');
  const [prepTimeRaw, setPrepTimeRaw] = useState('');
  const [emoji, setEmoji] = useState('🥙');
  const [imageThumbUrl, setImageThumbUrl] = useState<string | undefined>(undefined);
  const [imageFullUrl, setImageFullUrl] = useState<string | undefined>(undefined);
  const [imageMeta, setImageMeta] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [tags, setTags] = useState<ProductTag[]>([]);
  const [isUpsellCandidate, setIsUpsellCandidate] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setImageMeta(null);
    if (product) {
      setName(product.name);
      setDescription(product.description);
      setCategoryId(product.categoryId);
      setPriceRaw(formatGsDigits(product.priceGs));
      setPromoPriceRaw(product.promoPriceGs ? formatGsDigits(product.promoPriceGs) : '');
      setPromoEndsAt(product.promoEndsAt || '');
      setSku(product.sku || '');
      setPrepTimeRaw(product.prepTimeMinutes ? String(product.prepTimeMinutes) : '');
      setEmoji(product.emoji || '🍽️');
      setImageThumbUrl(product.imageThumbUrl);
      setImageFullUrl(product.imageFullUrl);
      setTags(product.tags ?? []);
      setIsUpsellCandidate(Boolean(product.isUpsellCandidate));
      setIsActive(product.isActive);
      const ids = Array.from(
        new Set<string>([
          ...(product.optionGroupIds ?? []),
          ...product.optionGroups.map((g) => g.id),
        ])
      );
      setSelectedGroupIds(ids);
    } else {
      setName('');
      setDescription('');
      setCategoryId(initialCategoryId || categories[0]?.id || '');
      setPriceRaw('');
      setPromoPriceRaw('');
      setPromoEndsAt('');
      setSku('');
      setPrepTimeRaw('');
      setEmoji('🥙');
      setImageThumbUrl(undefined);
      setImageFullUrl(undefined);
      setTags([]);
      setIsUpsellCandidate(false);
      setIsActive(true);
      setSelectedGroupIds([]);
    }
  }, [open, product, initialCategoryId, categories]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await uploadImage(file, 'products');
      setImageThumbUrl(res.thumbUrl);
      setImageFullUrl(res.fullUrl);
      setImageMeta(`WebP listo · thumb ${res.thumbSizeKb} KB / full ${res.fullSizeKb} KB`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos procesar la foto.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleTag = (tag: ProductTag) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const toggleGroup = (groupId: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const priceGs = parseGsInput(priceRaw);
    const promoPriceGs = parseGsInput(promoPriceRaw);

    if (!categoryId) {
      setError('Elegí una categoría para este producto.');
      return;
    }
    if (promoPriceGs > 0 && promoPriceGs >= priceGs) {
      setError('El precio promocional tiene que ser menor al precio normal.');
      return;
    }

    setSaving(true);
    try {
      await saveProduct({
        id: product?.id,
        restaurantId,
        categoryId,
        name,
        description,
        priceGs,
        promoPriceGs: promoPriceGs > 0 ? promoPriceGs : undefined,
        promoEndsAt: promoPriceGs > 0 && promoEndsAt ? promoEndsAt : undefined,
        sku: sku.trim() || undefined,
        tags,
        prepTimeMinutes: prepTimeRaw ? Math.max(1, parseInt(prepTimeRaw, 10) || 0) : undefined,
        emoji,
        imageThumbUrl,
        imageFullUrl,
        isSoldOut: product?.isSoldOut ?? false,
        soldOutUntilDate: product?.soldOutUntilDate,
        isActive,
        isUpsellCandidate,
        optionGroups: [],
        optionGroupIds: selectedGroupIds,
      });
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 overflow-hidden">
        <div className="shrink-0 border-b border-neutral-200 px-5 py-4 pr-14">
          <SheetTitle className="font-display text-lg font-extrabold text-neutral-950">
            {product ? 'Editar producto' : 'Nuevo producto'}
          </SheetTitle>
          <SheetDescription className="text-xs text-neutral-500">
            Los cambios se publican al instante en tu menú online.
          </SheetDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            {/* Image Upload (WebP thumb 300px + full 800px, max 5MB) */}
            <div className="space-y-2">
              <Label>Foto del producto (WebP automático, máx. 5 MB)</Label>
              <div className="flex items-start gap-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
                  {imageThumbUrl ? (
                    <img
                      src={imageThumbUrl}
                      alt={name || 'Vista previa'}
                      className="h-24 w-24 object-cover"
                    />
                  ) : (
                    <span className="text-4xl">{emoji}</span>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label
                      htmlFor="prod-img-upload"
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                    >
                      <Upload className="h-4 w-4 text-[#E8590C]" />
                      <span>{uploading ? 'Comprimiendo WebP...' : 'Subir foto'}</span>
                    </label>
                    <input
                      id="prod-img-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="sr-only"
                    />
                    {imageThumbUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setImageThumbUrl(undefined);
                          setImageFullUrl(undefined);
                          setImageMeta(null);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                        <span>Quitar</span>
                      </Button>
                    )}
                  </div>
                  {imageMeta ? (
                    <p className="text-[11px] font-medium text-emerald-700">{imageMeta}</p>
                  ) : (
                    <p className="text-[11px] text-neutral-500">
                      Se comprime en WebP (300 px miniatura y 800 px detalle). Si no subís foto, se muestra el ícono.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setEmoji(em)}
                        className={`h-8 w-8 rounded-lg text-base transition-all cursor-pointer ${
                          emoji === em
                            ? 'bg-[#E8590C]/15 ring-1 ring-[#E8590C]'
                            : 'hover:bg-neutral-100'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Name & Category */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="prod-name">Nombre *</Label>
                <Input
                  id="prod-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Lomito Completo Don Pepe"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-category">Categoría *</Label>
                <select
                  id="prod-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-sku">SKU / Código interno</Label>
                <Input
                  id="prod-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ej: LOM-001"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">Descripción</Label>
              <Textarea
                id="prod-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contale al cliente qué trae este plato..."
              />
            </div>

            {/* Prices & Promo */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Precios en Guaraníes (enteros)
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prod-price">Precio normal (Gs.) *</Label>
                  <Input
                    id="prod-price"
                    inputMode="numeric"
                    value={priceRaw}
                    onChange={(e) => setPriceRaw(formatGsDigits(parseGsInput(e.target.value)))}
                    placeholder="38.000"
                    className="tabular-nums font-semibold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-promo">Precio promo (Gs.)</Label>
                  <Input
                    id="prod-promo"
                    inputMode="numeric"
                    value={promoPriceRaw}
                    onChange={(e) =>
                      setPromoPriceRaw(formatGsDigits(parseGsInput(e.target.value)))
                    }
                    placeholder="Opcional"
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-promo-end">Promo hasta</Label>
                  <Input
                    id="prod-promo-end"
                    type="date"
                    value={promoEndsAt}
                    onChange={(e) => setPromoEndsAt(e.target.value)}
                    disabled={!parseGsInput(promoPriceRaw)}
                  />
                </div>
              </div>
              <p className="text-[11px] text-neutral-500">
                Si es una pizza mitad y mitad donde el precio viene del sabor, dejá el precio normal en 0.
              </p>
            </div>

            {/* Prep Time & Tags */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-prep" className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-neutral-500" />
                  Tiempo de preparación (min)
                </Label>
                <Input
                  id="prod-prep"
                  type="number"
                  min={1}
                  max={180}
                  value={prepTimeRaw}
                  onChange={(e) => setPrepTimeRaw(e.target.value)}
                  placeholder="Ej: 15"
                  className="tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-neutral-500" />
                  Etiquetas
                </Label>
                <div className="flex flex-wrap gap-2">
                  {ALL_TAGS.map((t) => {
                    const Icon = t.icon;
                    const active = tags.includes(t.value);
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => toggleTag(t.value)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#E8590C] bg-[#E8590C]/10 text-[#E8590C]'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Toggles: Upsell & Visibility */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setIsUpsellCandidate((v) => !v)}
                className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  isUpsellCandidate
                    ? 'border-[#E8590C] bg-[#E8590C]/5'
                    : 'border-neutral-200 bg-white'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-neutral-900">Sugerir en el carrito</p>
                  <p className="text-[11px] text-neutral-500">Aparece en “¿Te falta algo?”</p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                    isUpsellCandidate
                      ? 'border-[#E8590C] bg-[#E8590C] text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {isUpsellCandidate && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsActive((v) => !v)}
                className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : 'border-neutral-200 bg-neutral-50'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-neutral-900">Visible en el menú</p>
                  <p className="text-[11px] text-neutral-500">
                    {isActive ? 'Los clientes lo ven' : 'Oculto temporalmente'}
                  </p>
                </div>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                    isActive
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {isActive && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </button>
            </div>

            {/* Reusable Option Groups */}
            <div className="space-y-2.5 border-t border-neutral-100 pt-4">
              <div>
                <p className="text-sm font-bold text-neutral-950">Grupos de opciones</p>
                <p className="text-xs text-neutral-500">
                  Elegí qué grupos reutilizables aplican a este producto.
                </p>
              </div>

              {reusableOptionGroups.length === 0 ? (
                <p className="rounded-xl border border-dashed border-neutral-200 p-3 text-xs text-neutral-500">
                  Todavía no creaste grupos de opciones. Podés crearlos en la pestaña “Grupos de opciones”.
                </p>
              ) : (
                <div className="space-y-2">
                  {reusableOptionGroups.map((group) => {
                    const checked = selectedGroupIds.includes(group.id);
                    const pricingLabel =
                      group.pricingMode === 'highest_option'
                        ? 'Mitad y mitad (más caro)'
                        : group.pricingMode === 'average_option'
                        ? 'Mitad y mitad (promedio)'
                        : 'Suma precios';

                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#E8590C] bg-[#E8590C]/5'
                            : 'border-neutral-200 bg-white hover:bg-neutral-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-neutral-900">{group.name}</p>
                          <p className="text-[11px] text-neutral-500">
                            {group.required ? 'Obligatorio' : 'Opcional'} · mín {group.minSelect} / máx{' '}
                            {group.maxSelect} · {group.options.length} opciones · {pricingLabel}
                          </p>
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-[#E8590C] bg-[#E8590C] text-white'
                              : 'border-neutral-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-neutral-200 bg-white px-5 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving || uploading}
              className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
            >
              {saving ? 'Guardando...' : product ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
