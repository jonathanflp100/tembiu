import React, { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import type { AutoPromo, AutoPromoType, Category, DayOfWeek, Product } from '../../../types';
import { formatGsDigits, parseGsInput } from '../../../lib/currency';
import { createAutoPromo, updateAutoPromo } from '../../../services/couponService';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Checkbox } from '../../ui/checkbox';

interface AutoPromoEditorModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  categories: Category[];
  products: Product[];
  editingPromo: AutoPromo | null;
}

const DAY_CHIPS: Array<{ day: DayOfWeek; short: string }> = [
  { day: 1, short: 'Lun' },
  { day: 2, short: 'Mar' },
  { day: 3, short: 'Mié' },
  { day: 4, short: 'Jue' },
  { day: 5, short: 'Vie' },
  { day: 6, short: 'Sáb' },
  { day: 0, short: 'Dom' },
];

export const AutoPromoEditorModal: React.FC<AutoPromoEditorModalProps> = ({
  open,
  onClose,
  restaurantId,
  categories,
  products,
  editingPromo,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<AutoPromoType>('2x1');
  const [valueRaw, setValueRaw] = useState('15');
  const [daysOfWeek, setDaysOfWeek] = useState<DayOfWeek[]>([2]);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [appliesTo, setAppliesTo] = useState<'all' | 'category' | 'products'>('category');
  const [categoryId, setCategoryId] = useState('');
  const [productIds, setProductIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingPromo) {
      setName(editingPromo.name);
      setDescription(editingPromo.description ?? '');
      setType(editingPromo.type);
      setValueRaw(
        editingPromo.type === 'fixed_off'
          ? formatGsDigits(editingPromo.value)
          : String(editingPromo.value)
      );
      setDaysOfWeek(editingPromo.daysOfWeek);
      setStartTime(editingPromo.startTime);
      setEndTime(editingPromo.endTime);
      setAppliesTo(editingPromo.appliesTo);
      setCategoryId(editingPromo.categoryId ?? categories[0]?.id ?? '');
      setProductIds(editingPromo.productIds ?? []);
      setIsActive(editingPromo.isActive);
    } else {
      setName('');
      setDescription('');
      setType('2x1');
      setValueRaw('15');
      setDaysOfWeek([2]);
      setStartTime('18:00');
      setEndTime('21:00');
      setAppliesTo(categories.length > 0 ? 'category' : 'all');
      setCategoryId(categories[0]?.id ?? '');
      setProductIds([]);
      setIsActive(true);
    }
  }, [open, editingPromo, categories]);

  if (!open) return null;

  const toggleDay = (day: DayOfWeek) => {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleProduct = (pid: string) => {
    setProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (daysOfWeek.length === 0) {
      setError('Elegí al menos un día de la semana.');
      return;
    }
    if (appliesTo === 'category' && !categoryId) {
      setError('Elegí una categoría para aplicar esta promoción.');
      return;
    }
    if (appliesTo === 'products' && productIds.length === 0) {
      setError('Elegí al menos un producto para esta promoción.');
      return;
    }

    const parsedValue =
      type === '2x1'
        ? 0
        : type === 'fixed_off'
        ? parseGsInput(valueRaw)
        : Math.round(Number(valueRaw) || 0);

    setSaving(true);
    try {
      const payload = {
        restaurantId,
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        value: parsedValue,
        daysOfWeek,
        startTime,
        endTime,
        appliesTo,
        categoryId: appliesTo === 'category' ? categoryId : undefined,
        productIds: appliesTo === 'products' ? productIds : undefined,
        isActive,
      };
      if (editingPromo) {
        await updateAutoPromo(editingPromo.id, payload);
      } else {
        await createAutoPromo(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar la promoción.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-6 py-4">
          <h2 className="font-display text-lg font-extrabold text-neutral-950">
            {editingPromo ? 'Editar promoción automática' : 'Nueva promoción automática'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ap-name">Nombre de la promo *</Label>
            <Input
              id="ap-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: 2x1 en pizzas los martes o Happy hour 18–20h"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ap-desc">Descripción corta (opcional)</Label>
            <Input
              id="ap-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej: La segunda pizza de igual o menor valor va gratis."
            />
          </div>

          <div className="space-y-1.5">
            <Label>Tipo de promo</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-100 p-1">
              {(
                [
                  { id: '2x1', label: '2x1' },
                  { id: 'percent_off', label: '% OFF' },
                  { id: 'fixed_off', label: 'Gs. OFF' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setType(opt.id);
                    if (opt.id === 'percent_off') setValueRaw('15');
                    else if (opt.id === 'fixed_off') setValueRaw('10.000');
                  }}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    type === opt.id
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {type !== '2x1' && (
            <div className="space-y-1.5">
              <Label htmlFor="ap-val">
                {type === 'percent_off' ? 'Descuento (%)' : 'Descuento fijo (Gs.)'}
              </Label>
              <Input
                id="ap-val"
                required
                inputMode="numeric"
                value={valueRaw}
                onChange={(e) =>
                  setValueRaw(
                    type === 'fixed_off'
                      ? formatGsDigits(parseGsInput(e.target.value))
                      : e.target.value.replace(/\D/g, '').slice(0, 2)
                  )
                }
                className="tabular-nums"
              />
            </div>
          )}

          {/* Days of week */}
          <div className="space-y-1.5">
            <Label>Días activos</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_CHIPS.map((d) => {
                const selected = daysOfWeek.includes(d.day);
                return (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => toggleDay(d.day)}
                    className={`min-h-[40px] min-w-[48px] rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#E8590C] bg-[#E8590C] text-white'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time window */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ap-start">Hora inicio (Paraguay)</Label>
              <Input
                id="ap-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-end">Hora fin (Paraguay)</Label>
              <Input
                id="ap-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          {/* Applies To */}
          <div className="space-y-2">
            <Label>Aplica a</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-100 p-1">
              {(
                [
                  { id: 'all', label: 'Todo el menú' },
                  { id: 'category', label: 'Una categoría' },
                  { id: 'products', label: 'Productos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppliesTo(opt.id)}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    appliesTo === opt.id
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {appliesTo === 'category' && (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {appliesTo === 'products' && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-200 divide-y divide-neutral-100">
                {products.map((p) => (
                  <label
                    key={p.id}
                    className="flex min-h-[40px] items-center gap-2.5 px-3 py-2 text-xs text-neutral-800 cursor-pointer hover:bg-neutral-50"
                  >
                    <Checkbox
                      checked={productIds.includes(p.id)}
                      onCheckedChange={() => toggleProduct(p.id)}
                    />
                    <span className="truncate font-medium">{p.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <Checkbox
              id="ap-active"
              checked={isActive}
              onCheckedChange={(v) => setIsActive(v === true)}
            />
            <label htmlFor="ap-active" className="text-sm text-neutral-700 cursor-pointer">
              Promoción activa automáticamente en el horario configurado
            </label>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-neutral-100 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#E8590C] hover:bg-[#d14d08] text-white"
            >
              {saving ? 'Guardando...' : 'Guardar promoción'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
