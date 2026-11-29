import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Restaurant } from '../../types';
import {
  createCategory,
  importMenuWithAI,
  publishAiImportedMenu,
  saveProduct,
  type AiImportedCategory,
} from '../../services';
import { useTembiuStore } from '../../store/useTembiuStore';
import { formatGs, parseGsInput } from '../../lib/currency';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface Step2MenuImportProps {
  restaurant: Restaurant;
  onBack: () => void;
  onNext: () => void;
}

const SAMPLE_MENU_TEXT = `LOMITOS Y HAMBURGUESAS
Lomito Árabe Clásico - Carne, queso, repollo y salsa de ajo - 35.000
Lomito Árabe Completo - Carne, queso, huevo, panceta y papas - 45.000
Hamburguesa Doble Cheddar - Doble carne 160g, cheddar y papas fritas - 42.000

MINUTAS Y PORCIONES
Papas Fritas Grandes con Cheddar y Verdeo - 28.000
Empanadas de Carne (x6 unidades) - 30.000

BEBIDAS
Coca-Cola 500ml - 10.000
Jugo Natural de Naranja 500ml - 12.000`;

export const Step2MenuImport: React.FC<Step2MenuImportProps> = ({
  restaurant,
  onBack,
  onNext,
}) => {
  const categories = useTembiuStore((s) => s.categories);
  const products = useTembiuStore((s) => s.products);

  const restaurantProducts = useMemo(
    () => products.filter((p) => p.restaurantId === restaurant.id),
    [products, restaurant.id]
  );
  const restaurantCategories = useMemo(
    () => categories.filter((c) => c.restaurantId === restaurant.id),
    [categories, restaurant.id]
  );

  // AI Import state
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [rawText, setRawText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [draft, setDraft] = useState<AiImportedCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick manual item form
  const [manualCategory, setManualCategory] = useState('Platos principales');
  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [addingManual, setAddingManual] = useState(false);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError('La foto supera 5 MB. Elegí una imagen más liviana.');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setImagePreviewUrl(previewUrl);
    setImageMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64Only = result.includes(',') ? result.split(',')[1] : result;
      setImageBase64(base64Only);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeWithAI = async () => {
    setError(null);
    setSuccessMsg(null);
    if (mode === 'text' && rawText.trim().length < 8) {
      setError('Pegá el texto de tu menú o tocá "Cargar carta de ejemplo" para probar.');
      return;
    }
    if (mode === 'image' && !imageBase64) {
      setError('Subí una foto de tu carta para que la IA la lea.');
      return;
    }

    setAnalyzing(true);
    try {
      const parsed = await importMenuWithAI(
        mode === 'text'
          ? { text: rawText.trim() }
          : { imageBase64: imageBase64 ?? undefined, imageMimeType }
      );
      setDraft(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No pudimos leer el menú con IA. Probá de nuevo o agregá productos abajo.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const updateDraftProduct = (
    catId: string,
    prodId: string,
    patch: { name?: string; description?: string; priceGs?: number }
  ) => {
    setDraft((prev) =>
      prev
        ? prev.map((cat) =>
            cat.id !== catId
              ? cat
              : {
                  ...cat,
                  products: cat.products.map((p) => (p.id === prodId ? { ...p, ...patch } : p)),
                }
          )
        : null
    );
  };

  const removeDraftProduct = (catId: string, prodId: string) => {
    setDraft((prev) =>
      prev
        ? prev
            .map((cat) =>
              cat.id !== catId
                ? cat
                : { ...cat, products: cat.products.filter((p) => p.id !== prodId) }
            )
            .filter((cat) => cat.products.length > 0)
        : null
    );
  };

  const handlePublishDraft = async () => {
    if (!draft || draft.length === 0) return;
    setError(null);
    setPublishing(true);
    try {
      const res = await publishAiImportedMenu(restaurant.id, draft);
      setSuccessMsg(
        `¡Listo! Se cargaron ${res.productsCreated} productos en ${res.categoriesCreated || draft.length} categorías.`
      );
      setDraft(null);
      setRawText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al publicar el menú.');
    } finally {
      setPublishing(false);
    }
  };

  const handleAddManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = manualName.trim();
    const priceGs = parseGsInput(manualPrice);
    if (!cleanName || priceGs <= 0) {
      setError('Ingresá nombre y precio en guaraníes para agregar un producto.');
      return;
    }

    setAddingManual(true);
    try {
      const catName = manualCategory.trim() || 'Platos principales';
      let category = restaurantCategories.find(
        (c) => c.name.toLowerCase() === catName.toLowerCase()
      );
      if (!category) {
        category = await createCategory({ restaurantId: restaurant.id, name: catName });
      }
      await saveProduct({
        restaurantId: restaurant.id,
        categoryId: category.id,
        name: cleanName,
        description: '',
        priceGs,
        emoji: restaurant.logoEmoji || '🍽️',
        isSoldOut: false,
        isActive: true,
        isUpsellCandidate: false,
        optionGroups: [],
        optionGroupIds: [],
      });
      setManualName('');
      setManualPrice('');
      setSuccessMsg(`Se agregó "${cleanName}" a tu menú.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos agregar el producto.');
    } finally {
      setAddingManual(false);
    }
  };

  const draftProductCount = draft
    ? draft.reduce((sum, c) => sum + c.products.length, 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#E8590C]">
              Paso 2 de 4
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
              Armá tu menú en segundos con IA
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Pegá el texto de tu carta o subí una foto del menú impreso. También podés agregar
              platos manualmente o completar tu carta después desde el panel.
            </p>
          </div>

          {restaurantProducts.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {restaurantProducts.length}{' '}
                {restaurantProducts.length === 1 ? 'producto publicado' : 'productos publicados'}
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            {successMsg}
          </div>
        )}

        {/* AI Import Section */}
        {!draft ? (
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#E8590C]" />
                <h3 className="font-display text-base font-extrabold text-neutral-950">
                  Importar carta con IA
                </h3>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                    mode === 'text'
                      ? 'border-[#16120F] bg-[#16120F] text-white'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  <span>Pegar texto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('image')}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                    mode === 'image'
                      ? 'border-[#16120F] bg-[#16120F] text-white'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>Subir foto</span>
                </button>
              </div>
            </div>

            {mode === 'text' ? (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ai-menu-text">Pegá los platos y precios de tu carta</Label>
                  <button
                    type="button"
                    onClick={() => setRawText(SAMPLE_MENU_TEXT)}
                    className="text-xs font-bold text-[#E8590C] hover:underline cursor-pointer"
                  >
                    Cargar carta de ejemplo
                  </button>
                </div>
                <textarea
                  id="ai-menu-text"
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={`Ej:\nLOMITOS\nLomito Árabe Completo - 38.000\nHamburguesa Doble - 42.000\n\nBEBIDAS\nCoca-Cola 500ml - 10.000`}
                  className="w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-sm text-neutral-900 outline-none focus:border-[#E8590C] focus:ring-2 focus:ring-[#E8590C]/15"
                />
              </div>
            ) : (
              <div className="mt-4">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <div
                  onClick={() => imageInputRef.current?.click()}
                  className="flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-300 bg-white p-6 text-center transition-colors hover:border-[#E8590C]"
                >
                  {imagePreviewUrl ? (
                    <img
                      src={imagePreviewUrl}
                      alt="Foto de carta"
                      className="max-h-48 rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <ImageIcon className="h-8 w-8 text-neutral-400" />
                      <p className="mt-2 text-sm font-bold text-neutral-900">
                        Tocá acá para subir una foto de tu carta
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        JPG, PNG o WebP hasta 5 MB · Puede ser foto de tu menú impreso o captura
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-neutral-500">
                Antes de publicar vas a poder revisar y editar cada plato y precio.
              </p>
              <Button
                type="button"
                onClick={handleAnalyzeWithAI}
                disabled={analyzing}
                className="min-h-[44px] bg-[#E8590C] text-white hover:bg-[#C94A07]"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Armando tu menú con IA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Armar menú con IA</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* Editable AI Draft Preview */
          <div className="mt-6 space-y-4 rounded-2xl border-2 border-[#E8590C]/40 bg-orange-50/30 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-neutral-950">
                  Revisá tu menú antes de publicar ({draftProductCount} productos)
                </h3>
                <p className="text-xs text-neutral-600">
                  Corregí cualquier nombre o precio en guaraníes y tocá “Publicar menú”.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDraft(null)}
                  className="min-h-[44px]"
                >
                  Descartar
                </Button>
                <Button
                  type="button"
                  onClick={handlePublishDraft}
                  disabled={publishing || draftProductCount === 0}
                  className="min-h-[44px] bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {publishing ? 'Publicando...' : `Publicar ${draftProductCount} productos`}
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              {draft.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
                >
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      setDraft((prev) =>
                        prev
                          ? prev.map((c) => (c.id === cat.id ? { ...c, name: e.target.value } : c))
                          : null
                      )
                    }
                    className="w-full border-b border-neutral-100 pb-2 font-display text-sm font-extrabold text-neutral-950 outline-none focus:border-[#E8590C]"
                  />

                  <div className="space-y-2">
                    {cat.products.map((prod) => (
                      <div
                        key={prod.id}
                        className="grid gap-2 rounded-lg bg-neutral-50 p-2.5 sm:grid-cols-12 sm:items-center"
                      >
                        <input
                          type="text"
                          value={prod.name}
                          onChange={(e) =>
                            updateDraftProduct(cat.id, prod.id, { name: e.target.value })
                          }
                          className="h-10 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-bold text-neutral-900 sm:col-span-5"
                          placeholder="Nombre del producto"
                        />
                        <input
                          type="text"
                          value={prod.description}
                          onChange={(e) =>
                            updateDraftProduct(cat.id, prod.id, { description: e.target.value })
                          }
                          className="h-10 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs text-neutral-600 sm:col-span-4"
                          placeholder="Descripción breve"
                        />
                        <div className="flex items-center gap-1.5 sm:col-span-3">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={prod.priceGs ? prod.priceGs.toLocaleString('es-PY') : ''}
                            onChange={(e) =>
                              updateDraftProduct(cat.id, prod.id, {
                                priceGs: parseGsInput(e.target.value),
                              })
                            }
                            className="h-10 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-right text-xs font-extrabold tabular-nums text-neutral-900"
                            placeholder="35.000"
                          />
                          <button
                            type="button"
                            onClick={() => removeDraftProduct(cat.id, prod.id)}
                            aria-label="Eliminar producto"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Manual Add */}
        <form
          onSubmit={handleAddManualItem}
          className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">
            O agregá un plato rápido a mano
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <Input
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                placeholder="Categoría"
              />
            </div>
            <div className="sm:col-span-5">
              <Input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Ej. Lomito Árabe Completo"
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                inputMode="numeric"
                value={manualPrice}
                onChange={(e) => setManualPrice(e.target.value)}
                placeholder="Gs. 38.000"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="outline"
                disabled={addingManual}
                className="min-h-[44px] w-full"
              >
                <Plus className="h-4 w-4" />
                <span>Agregar</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Published Items Preview */}
        {restaurantProducts.length > 0 && (
          <div className="mt-6 border-t border-neutral-100 pt-5">
            <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">
              Ya cargados en tu menú ({restaurantProducts.length})
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {restaurantProducts.slice(0, 9).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span>{p.emoji}</span>
                    <span className="truncate text-xs font-bold text-neutral-900">{p.name}</span>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums text-[#E8590C]">
                    {formatGs(p.priceGs)}
                  </span>
                </div>
              ))}
            </div>
            {restaurantProducts.length > 9 && (
              <p className="mt-2 text-xs text-neutral-500">
                +{restaurantProducts.length - 9} productos más visibles en tu menú y panel.
              </p>
            )}
          </div>
        )}

        {/* Navigation */}
        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-neutral-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" onClick={onBack} className="min-h-[48px]">
            <ArrowLeft className="h-4 w-4" />
            <span>Volver</span>
          </Button>
          <Button
            type="button"
            onClick={onNext}
            className="min-h-[48px] bg-[#E8590C] text-white hover:bg-[#C94A07]"
          >
            <span>
              {restaurantProducts.length > 0
                ? 'Siguiente: Horarios y zona'
                : 'Seguir y cargar menú después'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
