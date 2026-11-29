import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, Check, Layers } from 'lucide-react';
import type { Option, OptionGroup, OptionGroupPricingMode, Product } from '../../../types';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../../ui/sheet';
import { formatGs, formatGsDigits, parseGsInput } from '../../../lib/currency';
import { generateId } from '../../../lib/utils';
import { deleteReusableOptionGroup, saveReusableOptionGroup } from '../../../services';

interface OptionGroupsManagerProps {
  restaurantId: string;
  groups: OptionGroup[];
  products: Product[];
}

export const OptionGroupsManager: React.FC<OptionGroupsManagerProps> = ({
  restaurantId,
  groups,
  products,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<OptionGroup | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [required, setRequired] = useState(false);
  const [minSelect, setMinSelect] = useState(0);
  const [maxSelect, setMaxSelect] = useState(1);
  const [allowQuantity, setAllowQuantity] = useState(false);
  const [pricingMode, setPricingMode] = useState<OptionGroupPricingMode>('sum');
  const [options, setOptions] = useState<Option[]>([]);
  const [linkedProductIds, setLinkedProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productCountByGroup = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const g of groups) map[g.id] = [];
    for (const p of products) {
      const ids = new Set<string>([
        ...(p.optionGroupIds ?? []),
        ...p.optionGroups.map((og) => og.id),
      ]);
      for (const id of ids) {
        if (map[id]) map[id].push(p.id);
      }
    }
    return map;
  }, [groups, products]);

  const openNew = () => {
    setEditingGroup(null);
    setName('');
    setDescription('');
    setRequired(false);
    setMinSelect(0);
    setMaxSelect(1);
    setAllowQuantity(false);
    setPricingMode('sum');
    setOptions([{ id: generateId('opt'), name: '', priceGs: 0, isAvailable: true }]);
    setLinkedProductIds([]);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (group: OptionGroup) => {
    setEditingGroup(group);
    setName(group.name);
    setDescription(group.description || '');
    setRequired(group.required);
    setMinSelect(group.minSelect);
    setMaxSelect(group.maxSelect);
    setAllowQuantity(Boolean(group.allowQuantity));
    setPricingMode(group.pricingMode || 'sum');
    setOptions(group.options.map((o) => ({ ...o })));
    setLinkedProductIds(productCountByGroup[group.id] ?? []);
    setError(null);
    setEditorOpen(true);
  };

  const addOptionRow = () => {
    setOptions((prev) => [
      ...prev,
      { id: generateId('opt'), name: '', priceGs: 0, isAvailable: true },
    ]);
  };

  const updateOptionRow = (id: string, patch: Partial<Option>) => {
    setOptions((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const removeOptionRow = (id: string) => {
    setOptions((prev) => prev.filter((o) => o.id !== id));
  };

  const toggleProductLink = (prodId: string) => {
    setLinkedProductIds((prev) =>
      prev.includes(prodId) ? prev.filter((id) => id !== prodId) : [...prev, prodId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const effectiveMin = required ? Math.max(1, minSelect) : Math.max(0, minSelect);
      const effectiveMax = Math.max(effectiveMin || 1, maxSelect);
      await saveReusableOptionGroup(
        {
          id: editingGroup?.id,
          restaurantId,
          isReusable: true,
          name,
          description,
          required,
          minSelect: effectiveMin,
          maxSelect: effectiveMax,
          allowQuantity,
          pricingMode,
          options,
        },
        linkedProductIds
      );
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el grupo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (groupId: string) => {
    await deleteReusableOptionGroup(groupId);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-neutral-950">
            Grupos de opciones reutilizables
          </h2>
          <p className="text-xs text-neutral-500">
            Creá extras, tamaños o sabores mitad y mitad una vez y vinculalos a varios productos.
          </p>
        </div>

        <Button
          type="button"
          onClick={openNew}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo grupo</span>
        </Button>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-12 px-6 text-center">
          <Layers className="mx-auto h-9 w-9 text-neutral-400" />
          <p className="mt-3 text-sm font-bold text-neutral-900">Todavía no tenés grupos creados</p>
          <p className="mt-1 text-xs text-neutral-500">
            Ejemplo: “Extras”, “Salsas”, “Tamaño” o “Sabores mitad y mitad”.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {groups.map((group) => {
            const linkedCount = productCountByGroup[group.id]?.length ?? 0;
            const modeText =
              group.pricingMode === 'highest_option'
                ? 'Mitad y mitad · cobra el más caro'
                : group.pricingMode === 'average_option'
                ? 'Mitad y mitad · cobra el promedio'
                : 'Suma el precio de cada opción';

            return (
              <div
                key={group.id}
                className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-neutral-950">{group.name}</h3>
                      {group.description && (
                        <p className="text-xs text-neutral-500">{group.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(group)}
                        aria-label={`Editar ${group.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(group.id)}
                        aria-label={`Eliminar ${group.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-600">
                    {group.required ? 'Obligatorio' : 'Opcional'} · Mín {group.minSelect} / Máx{' '}
                    {group.maxSelect} · {modeText}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {group.options.map((opt) => (
                      <span
                        key={opt.id}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium tabular-nums ${
                          opt.isAvailable
                            ? 'border-neutral-200 bg-neutral-50 text-neutral-800'
                            : 'border-neutral-200 bg-neutral-100 text-neutral-400 line-through'
                        }`}
                      >
                        <span>{opt.name}</span>
                        {opt.priceGs > 0 && (
                          <span className="font-semibold text-neutral-600">
                            {formatGs(opt.priceGs)}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-neutral-100 pt-2.5 text-xs text-neutral-500">
                  <span>
                    Vinculado a <strong className="text-neutral-800">{linkedCount}</strong>{' '}
                    {linkedCount === 1 ? 'producto' : 'productos'}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(group)}
                    className="font-semibold text-[#E8590C] hover:underline cursor-pointer"
                  >
                    Editar y vincular
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Drawer */}
      <Sheet open={editorOpen} onOpenChange={setEditorOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl p-0 overflow-hidden">
          <div className="shrink-0 border-b border-neutral-200 px-5 py-4 pr-14">
            <SheetTitle className="font-display text-lg font-extrabold text-neutral-950">
              {editingGroup ? 'Editar grupo de opciones' : 'Nuevo grupo de opciones'}
            </SheetTitle>
            <SheetDescription className="text-xs text-neutral-500">
              Todo cambio en este grupo se actualiza al instante en los productos vinculados.
            </SheetDescription>
          </div>

          <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="og-name">Nombre del grupo *</Label>
                  <Input
                    id="og-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Elegí 2 sabores (mitad y mitad)"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="og-desc">Subtítulo / ayuda</Label>
                  <Input
                    id="og-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: Sumale hasta 3 adicionales"
                  />
                </div>
              </div>

              {/* Min / Max / Pricing Mode */}
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="og-min">Mínimo a elegir</Label>
                    <Input
                      id="og-min"
                      type="number"
                      min={0}
                      max={20}
                      value={minSelect}
                      onChange={(e) => {
                        const v = Math.max(0, parseInt(e.target.value, 10) || 0);
                        setMinSelect(v);
                        if (v > 0) setRequired(true);
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="og-max">Máximo a elegir</Label>
                    <Input
                      id="og-max"
                      type="number"
                      min={1}
                      max={20}
                      value={maxSelect}
                      onChange={(e) =>
                        setMaxSelect(Math.max(1, parseInt(e.target.value, 10) || 1))
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
                    <input
                      type="checkbox"
                      checked={required}
                      onChange={(e) => {
                        setRequired(e.target.checked);
                        if (e.target.checked && minSelect === 0) setMinSelect(1);
                      }}
                      className="h-4 w-4 accent-[#E8590C]"
                    />
                    <span>Es obligatorio elegir</span>
                  </label>

                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
                    <input
                      type="checkbox"
                      checked={allowQuantity}
                      onChange={(e) => setAllowQuantity(e.target.checked)}
                      className="h-4 w-4 accent-[#E8590C]"
                    />
                    <span>Permitir cantidad por opción (ej: 2x salsa)</span>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="og-pricing">Regla de cobro</Label>
                  <select
                    id="og-pricing"
                    value={pricingMode}
                    onChange={(e) => setPricingMode(e.target.value as OptionGroupPricingMode)}
                    className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none"
                  >
                    <option value="sum">Normal · Sumar cada opción elegida</option>
                    <option value="highest_option">
                      Mitad y mitad · Cobrar por la opción más cara
                    </option>
                    <option value="average_option">
                      Mitad y mitad · Cobrar el promedio entre las opciones
                    </option>
                  </select>
                </div>
              </div>

              {/* Options List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label>Opciones y precios (Gs.)</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addOptionRow}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar opción</span>
                  </Button>
                </div>

                <div className="space-y-2">
                  {options.map((opt, idx) => (
                    <div
                      key={opt.id}
                      className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-2"
                    >
                      <Input
                        value={opt.name}
                        onChange={(e) => updateOptionRow(opt.id, { name: e.target.value })}
                        placeholder={`Opción ${idx + 1}`}
                        className="flex-1"
                      />
                      <Input
                        inputMode="numeric"
                        value={formatGsDigits(opt.priceGs)}
                        onChange={(e) =>
                          updateOptionRow(opt.id, { priceGs: parseGsInput(e.target.value) })
                        }
                        placeholder="0"
                        className="w-28 tabular-nums text-right"
                      />
                      <button
                        type="button"
                        onClick={() => updateOptionRow(opt.id, { isAvailable: !opt.isAvailable })}
                        title={opt.isAvailable ? 'Disponible' : 'Agotada'}
                        className={`min-h-[44px] rounded-lg border px-2.5 text-[11px] font-bold cursor-pointer ${
                          opt.isAvailable
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-neutral-200 bg-neutral-100 text-neutral-500'
                        }`}
                      >
                        {opt.isAvailable ? 'Sí' : 'No'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeOptionRow(opt.id)}
                        aria-label="Eliminar opción"
                        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Linked Products */}
              <div className="space-y-2 border-t border-neutral-100 pt-4">
                <Label>Vincular a productos ({linkedProductIds.length} seleccionados)</Label>
                <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50/50 p-2.5">
                  {products.map((p) => {
                    const checked = linkedProductIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleProductLink(p.id)}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#E8590C]/10 font-semibold text-neutral-950'
                            : 'hover:bg-white text-neutral-700'
                        }`}
                      >
                        <span className="truncate">
                          {p.emoji} {p.name}
                        </span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-[#E8590C] bg-[#E8590C] text-white'
                              : 'border-neutral-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-neutral-200 bg-white px-5 py-3.5">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
              >
                {saving ? 'Guardando...' : 'Guardar grupo'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
};
