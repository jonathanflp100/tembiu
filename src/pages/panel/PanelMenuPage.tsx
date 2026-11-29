import React, { useMemo, useState } from 'react';
import {
  Plus,
  Sparkles,
  Percent,
  GripVertical,
  Eye,
  EyeOff,
  Clock,
  Edit3,
  Copy,
  Trash2,
  Search,
  Layers,
  UtensilsCrossed,
  ExternalLink,
  Check,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category, Product, Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import { formatGs } from '../../lib/currency';
import { getEffectiveProductPrice, resolveProductOptionGroups } from '../../lib/pricing';
import { getAsuncionParts, isProductSoldOutNow, isPromoActiveNow } from '../../lib/datetime';
import {
  createCategory,
  deleteCategory,
  deleteProduct,
  duplicateProduct,
  reorderCategories,
  setProductAvailability,
  updateCategory,
} from '../../services';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ProductEditorDrawer } from '../../components/panel/menu/ProductEditorDrawer';
import { OptionGroupsManager } from '../../components/panel/menu/OptionGroupsManager';
import { BulkPriceModal } from '../../components/panel/menu/BulkPriceModal';
import { AiMenuImportModal } from '../../components/panel/menu/AiMenuImportModal';

interface PanelMenuPageProps {
  restaurant: Restaurant;
}

export const PanelMenuPage: React.FC<PanelMenuPageProps> = ({ restaurant }) => {
  const allCategories = useTembiuStore((s) => s.categories);
  const allProducts = useTembiuStore((s) => s.products);
  const allReusableGroups = useTembiuStore((s) => s.reusableOptionGroups);

  const categories = useMemo(
    () =>
      allCategories
        .filter((c) => c.restaurantId === restaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allCategories, restaurant.id]
  );

  const products = useMemo(
    () =>
      allProducts
        .filter((p) => p.restaurantId === restaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allProducts, restaurant.id]
  );

  const reusableGroups = useMemo(
    () => allReusableGroups.filter((g) => !g.restaurantId || g.restaurantId === restaurant.id),
    [allReusableGroups, restaurant.id]
  );

  const [activeTab, setActiveTab] = useState<'products' | 'options'>('products');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [catError, setCatError] = useState<string | null>(null);

  // Category creation & editing
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatFrom, setNewCatFrom] = useState('');
  const [newCatTo, setNewCatTo] = useState('');

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatFrom, setEditCatFrom] = useState('');
  const [editCatTo, setEditCatTo] = useState('');

  // Drag & Drop state for categories
  const [draggedCatId, setDraggedCatId] = useState<string | null>(null);

  // Modals / Drawers
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);
  const [aiImportOpen, setAiImportOpen] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const todayStr = getAsuncionParts(new Date()).dateStr;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery]);

  const countByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      map[p.categoryId] = (map[p.categoryId] || 0) + 1;
    }
    return map;
  }, [products]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    try {
      const created = await createCategory({
        restaurantId: restaurant.id,
        name: newCatName,
        availableFrom: newCatFrom || undefined,
        availableTo: newCatTo || undefined,
      });
      setNewCatName('');
      setNewCatFrom('');
      setNewCatTo('');
      setNewCatOpen(false);
      setSelectedCategoryId(created.id);
      showToast(`Categoría “${created.name}” creada.`);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Error al crear la categoría.');
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingCat(cat);
    setEditCatName(cat.name);
    setEditCatFrom(cat.availableFrom || '');
    setEditCatTo(cat.availableTo || '');
    setCatError(null);
  };

  const handleSaveCategoryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || !editCatName.trim()) return;
    await updateCategory(editingCat.id, {
      name: editCatName.trim(),
      availableFrom: editCatFrom || undefined,
      availableTo: editCatTo || undefined,
    });
    setEditingCat(null);
    showToast('Categoría actualizada.');
  };

  const handleDeleteCategory = async (cat: Category) => {
    setCatError(null);
    try {
      await deleteCategory(cat.id);
      if (selectedCategoryId === cat.id) setSelectedCategoryId('all');
      showToast(`Categoría “${cat.name}” eliminada.`);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    }
  };

  const handleCategoryDrop = async (targetCatId: string) => {
    if (!draggedCatId || draggedCatId === targetCatId) {
      setDraggedCatId(null);
      return;
    }
    const ids = categories.map((c) => c.id);
    const fromIdx = ids.indexOf(draggedCatId);
    const toIdx = ids.indexOf(targetCatId);
    if (fromIdx < 0 || toIdx < 0) return;

    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedCatId);
    await reorderCategories(restaurant.id, ids);
    setDraggedCatId(null);
    showToast('Orden de categorías actualizado.');
  };

  const handleDuplicate = async (prod: Product) => {
    const copy = await duplicateProduct(prod.id);
    showToast(`Duplicamos “${copy.name}”.`);
  };

  const handleDeleteProduct = async (prod: Product) => {
    await deleteProduct(prod.id);
    showToast(`Producto “${prod.name}” eliminado.`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Menú
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500">
            Editá categorías, precios, stock y grupos de opciones. Todo se refleja al instante en{' '}
            <Link
              to={`/${restaurant.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 font-semibold text-[#E8590C] hover:underline"
            >
              /{restaurant.slug}
              <ExternalLink className="h-3 w-3" />
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setAiImportOpen(true)}
            className="border-[#E8590C]/40 bg-[#E8590C]/5 text-[#E8590C] hover:bg-[#E8590C]/10"
          >
            <Sparkles className="h-4 w-4" />
            <span>Importar con IA</span>
          </Button>
          <Button type="button" variant="outline" onClick={() => setBulkPriceOpen(true)}>
            <Percent className="h-4 w-4" />
            <span>Aumento masivo</span>
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setProductDrawerOpen(true);
            }}
            className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo producto</span>
          </Button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <Check className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Sub-navigation Tabs */}
      <div className="inline-flex rounded-xl bg-neutral-200/70 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'products'
              ? 'bg-white text-neutral-950 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          <UtensilsCrossed className="h-4 w-4" />
          <span>Categorías y productos ({products.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('options')}
          className={`flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'options'
              ? 'bg-white text-neutral-950 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Grupos de opciones ({reusableGroups.length})</span>
        </button>
      </div>

      {activeTab === 'options' ? (
        <OptionGroupsManager
          restaurantId={restaurant.id}
          groups={reusableGroups}
          products={products}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Categories Column (Drag-and-Drop Reorder + Schedule + Hide) */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-neutral-950">Categorías</h2>
                  <p className="text-[11px] text-neutral-500">Arrastrá para reordenar</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNewCatOpen((v) => !v)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Nueva</span>
                </Button>
              </div>

              {catError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {catError}
                </p>
              )}

              {newCatOpen && (
                <form
                  onSubmit={handleCreateCategory}
                  className="rounded-xl border border-[#E8590C]/30 bg-[#E8590C]/5 p-3 space-y-2.5"
                >
                  <Input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Ej: Desayunos"
                    className="bg-white"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-600 mb-1">
                        Desde (opcional)
                      </label>
                      <Input
                        type="time"
                        value={newCatFrom}
                        onChange={(e) => setNewCatFrom(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-600 mb-1">
                        Hasta (opcional)
                      </label>
                      <Input
                        type="time"
                        value={newCatTo}
                        onChange={(e) => setNewCatTo(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setNewCatOpen(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
                    >
                      Crear
                    </Button>
                  </div>
                </form>
              )}

              {/* "Todas" filter */}
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-xs font-bold transition-colors cursor-pointer ${
                  selectedCategoryId === 'all'
                    ? 'bg-neutral-900 text-white'
                    : 'bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span>Todas las categorías</span>
                <span className="tabular-nums opacity-80">{products.length}</span>
              </button>

              {/* Draggable Categories List */}
              <div className="space-y-1.5">
                {categories.map((cat) => {
                  const isSelected = selectedCategoryId === cat.id;
                  const isEditingThis = editingCat?.id === cat.id;
                  const count = countByCategory[cat.id] || 0;

                  if (isEditingThis) {
                    return (
                      <form
                        key={cat.id}
                        onSubmit={handleSaveCategoryEdit}
                        className="rounded-xl border border-[#E8590C] bg-orange-50/40 p-3 space-y-2"
                      >
                        <Input
                          value={editCatName}
                          onChange={(e) => setEditCatName(e.target.value)}
                          className="bg-white"
                          required
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-neutral-600 mb-0.5">
                              Horario desde
                            </label>
                            <Input
                              type="time"
                              value={editCatFrom}
                              onChange={(e) => setEditCatFrom(e.target.value)}
                              className="bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-neutral-600 mb-0.5">
                              Horario hasta
                            </label>
                            <Input
                              type="time"
                              value={editCatTo}
                              onChange={(e) => setEditCatTo(e.target.value)}
                              className="bg-white"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          {(editCatFrom || editCatTo) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditCatFrom('');
                                setEditCatTo('');
                              }}
                              className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-800 cursor-pointer"
                            >
                              Quitar horario
                            </button>
                          )}
                          <div className="ml-auto flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingCat(null)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                            <button
                              type="submit"
                              className="flex h-9 px-3 items-center justify-center rounded-lg bg-[#E8590C] text-xs font-bold text-white cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={cat.id}
                      draggable
                      onDragStart={() => setDraggedCatId(cat.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleCategoryDrop(cat.id)}
                      className={`group flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors ${
                        isSelected
                          ? 'border-[#E8590C] bg-[#E8590C]/8'
                          : 'border-neutral-200/80 bg-white hover:border-neutral-300'
                      } ${!cat.isActive ? 'opacity-55' : ''}`}
                    >
                      <span
                        title="Arrastrá para reordenar"
                        className="flex h-9 w-6 shrink-0 cursor-grab items-center justify-center text-neutral-400 active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>

                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className="min-w-0 flex-1 py-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-bold text-neutral-900">
                          {cat.name}{' '}
                          <span className="font-normal text-neutral-400 tabular-nums">
                            ({count})
                          </span>
                        </p>
                        {(cat.availableFrom && cat.availableTo) || !cat.isActive ? (
                          <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-neutral-500">
                            {cat.availableFrom && cat.availableTo && (
                              <span className="inline-flex items-center gap-0.5 text-[#E8590C]">
                                <Clock className="h-3 w-3" />
                                {cat.availableFrom}–{cat.availableTo}
                              </span>
                            )}
                            {!cat.isActive && <span>Oculta</span>}
                          </p>
                        ) : null}
                      </button>

                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => updateCategory(cat.id, { isActive: !cat.isActive })}
                          title={cat.isActive ? 'Ocultar categoría' : 'Mostrar categoría'}
                          className="flex h-9 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                        >
                          {cat.isActive ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-neutral-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditCategory(cat)}
                          title="Renombrar y horario"
                          className="flex h-9 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {count === 0 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            title="Eliminar categoría"
                            className="flex h-9 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Products List Column */}
          <section className="lg:col-span-8 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscá por nombre, descripción o SKU..."
                className="bg-white pl-10"
              />
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-14 px-6 text-center">
                <p className="text-sm font-bold text-neutral-900">No hay productos en esta vista</p>
                <p className="mt-1 text-xs text-neutral-500">
                  Agregá uno nuevo o usá “Importar con IA” para cargar tu carta rápido.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredProducts.map((product) => {
                  const soldOutIndefinite = product.isSoldOut;
                  const soldOutToday =
                    !soldOutIndefinite &&
                    Boolean(product.soldOutUntilDate && product.soldOutUntilDate >= todayStr);
                  const isUnavailable = isProductSoldOutNow(product);
                  const effectivePrice = getEffectiveProductPrice(product);
                  const promoActive = isPromoActiveNow(product);
                  const resolvedGroups = resolveProductOptionGroups(product, reusableGroups);
                  const catName =
                    categories.find((c) => c.id === product.categoryId)?.name || 'Sin categoría';

                  return (
                    <div
                      key={product.id}
                      className={`rounded-2xl border bg-white p-3.5 transition-colors ${
                        isUnavailable || !product.isActive
                          ? 'border-neutral-200 bg-neutral-50/70'
                          : 'border-neutral-200/90 hover:border-neutral-300'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        {/* Thumbnail */}
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50">
                          {product.imageThumbUrl ? (
                            <img
                              src={product.imageThumbUrl}
                              alt={product.name}
                              className={`h-16 w-16 object-cover ${isUnavailable ? 'grayscale opacity-60' : ''}`}
                            />
                          ) : (
                            <span className={`text-3xl ${isUnavailable ? 'grayscale opacity-60' : ''}`}>
                              {product.emoji}
                            </span>
                          )}
                        </div>

                        {/* Info */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <h3 className="text-sm font-bold text-neutral-950 truncate">
                                  {product.name}
                                </h3>
                                {!product.isActive && (
                                  <span className="text-[11px] font-semibold text-neutral-500">
                                    · Oculto
                                  </span>
                                )}
                                {product.sku && (
                                  <span className="text-[11px] font-mono text-neutral-400">
                                    #{product.sku}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">
                                {product.description || 'Sin descripción'}
                              </p>
                            </div>

                            <div className="text-right tabular-nums shrink-0">
                              <p className="text-sm font-extrabold text-neutral-950">
                                {effectivePrice > 0 ? formatGs(effectivePrice) : 'Por sabor'}
                              </p>
                              {promoActive && (
                                <p className="text-[11px] text-neutral-400 line-through">
                                  {formatGs(product.priceGs)}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Metadata row */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-neutral-500">
                            <span className="font-medium text-neutral-700">{catName}</span>
                            {resolvedGroups.length > 0 && (
                              <span>
                                · {resolvedGroups.length}{' '}
                                {resolvedGroups.length === 1 ? 'grupo' : 'grupos'}
                              </span>
                            )}
                            {product.prepTimeMinutes && <span>· {product.prepTimeMinutes} min</span>}
                            {product.isUpsellCandidate && (
                              <span className="font-semibold text-[#E8590C]">
                                · Sugerido en carrito
                              </span>
                            )}
                            {product.tags && product.tags.length > 0 && (
                              <span>· {product.tags.join(', ')}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Controls: One-tap Availability + Edit / Duplicate / Delete */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5">
                        {/* One-tap 3-state availability switch */}
                        <div className="inline-flex rounded-xl bg-neutral-100 p-0.5 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setProductAvailability(product.id, 'available')}
                            className={`min-h-[36px] rounded-lg px-2.5 transition-all cursor-pointer ${
                              !soldOutToday && !soldOutIndefinite
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-900'
                            }`}
                          >
                            Disponible
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductAvailability(product.id, 'sold_out_today')}
                            className={`min-h-[36px] rounded-lg px-2.5 transition-all cursor-pointer ${
                              soldOutToday
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-900'
                            }`}
                          >
                            Agotado hoy
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProductAvailability(product.id, 'sold_out_indefinite')
                            }
                            className={`min-h-[36px] rounded-lg px-2.5 transition-all cursor-pointer ${
                              soldOutIndefinite
                                ? 'bg-red-600 text-white shadow-xs'
                                : 'text-neutral-600 hover:text-neutral-900'
                            }`}
                          >
                            Agotado
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingProduct(product);
                              setProductDrawerOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDuplicate(product)}
                            title="Duplicar producto"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Duplicar</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(product)}
                            title="Eliminar producto"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Product Editor Drawer */}
      <ProductEditorDrawer
        open={productDrawerOpen}
        onOpenChange={setProductDrawerOpen}
        restaurantId={restaurant.id}
        categories={categories}
        reusableOptionGroups={reusableGroups}
        initialCategoryId={selectedCategoryId === 'all' ? categories[0]?.id || '' : selectedCategoryId}
        product={editingProduct}
        onSaved={() => showToast('Producto guardado y publicado en tu menú.')}
      />

      {/* Bulk Price Modal */}
      <BulkPriceModal
        open={bulkPriceOpen}
        onClose={() => setBulkPriceOpen(false)}
        restaurantId={restaurant.id}
        categories={categories}
        products={products}
        onApplied={(msg) => showToast(msg)}
      />

      {/* AI Import Modal */}
      <AiMenuImportModal
        open={aiImportOpen}
        onClose={() => setAiImportOpen(false)}
        restaurantId={restaurant.id}
        onPublished={(msg) => showToast(msg)}
      />
    </div>
  );
};
