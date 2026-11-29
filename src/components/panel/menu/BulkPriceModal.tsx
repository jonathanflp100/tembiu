import React, { useMemo, useState } from 'react';
import { Percent, ArrowRight, X } from 'lucide-react';
import type { Category, Product } from '../../../types';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { formatGs } from '../../../lib/currency';
import { bulkAdjustProductPrices } from '../../../services';

interface BulkPriceModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  categories: Category[];
  products: Product[];
  onApplied: (msg: string) => void;
}

export const BulkPriceModal: React.FC<BulkPriceModalProps> = ({
  open,
  onClose,
  restaurantId,
  categories,
  products,
  onApplied,
}) => {
  const [categoryId, setCategoryId] = useState<string>('all');
  const [percentRaw, setPercentRaw] = useState('10');
  const [roundStep, setRoundStep] = useState<number>(500);
  const [applying, setApplying] = useState(false);

  const percent = Number(percentRaw) || 0;

  const affectedPreview = useMemo(() => {
    const factor = 1 + percent / 100;
    return products
      .filter((p) => (categoryId === 'all' || p.categoryId === categoryId) && p.priceGs > 0)
      .map((p) => ({
        id: p.id,
        name: p.name,
        oldPrice: p.priceGs,
        newPrice: Math.max(0, Math.round((p.priceGs * factor) / roundStep) * roundStep),
      }));
  }, [products, categoryId, percent, roundStep]);

  if (!open) return null;

  const handleApply = async () => {
    if (percent === 0 || affectedPreview.length === 0) return;
    setApplying(true);
    try {
      const count = await bulkAdjustProductPrices({
        restaurantId,
        categoryId,
        percentDelta: percent,
        roundToGs: roundStep,
      });
      const catName =
        categoryId === 'all'
          ? 'todo el menú'
          : categories.find((c) => c.id === categoryId)?.name || 'la categoría';
      onApplied(
        `Actualizamos ${count} ${count === 1 ? 'producto' : 'productos'} (${percent > 0 ? '+' : ''}${percent}% en ${catName}).`
      );
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8590C]/10 text-[#E8590C]">
              <Percent className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Ajuste masivo de precios
              </h2>
              <p className="text-xs text-neutral-500">Ej: +10% en Bebidas o -5% en todo el menú</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bulk-cat">Aplicar a</Label>
              <select
                id="bulk-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900"
              >
                <option value="all">Todo el menú ({products.filter((p) => p.priceGs > 0).length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bulk-pct">Porcentaje (%)</Label>
              <Input
                id="bulk-pct"
                type="number"
                value={percentRaw}
                onChange={(e) => setPercentRaw(e.target.value)}
                placeholder="10"
                className="tabular-nums font-bold"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[-10, -5, 5, 10, 15, 20].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPercentRaw(String(v))}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold tabular-nums cursor-pointer ${
                  percent === v
                    ? 'border-[#E8590C] bg-[#E8590C]/10 text-[#E8590C]'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {v > 0 ? `+${v}%` : `${v}%`}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bulk-round">Redondeo en Guaraníes</Label>
            <select
              id="bulk-round"
              value={roundStep}
              onChange={(e) => setRoundStep(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900"
            >
              <option value={500}>Redondear a Gs. 500 (recomendado)</option>
              <option value={1000}>Redondear a Gs. 1.000</option>
              <option value={1}>Sin redondeo (guaraní exacto)</option>
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-neutral-700">
              Vista previa ({affectedPreview.length} productos)
            </p>
            <div className="max-h-48 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50/50 px-3">
              {affectedPreview.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-2 py-2 text-xs tabular-nums"
                >
                  <span className="truncate font-medium text-neutral-800">{row.name}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span className="text-neutral-400 line-through">{formatGs(row.oldPrice)}</span>
                    <ArrowRight className="h-3 w-3 text-neutral-400" />
                    <span className="font-bold text-neutral-950">{formatGs(row.newPrice)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-neutral-200 bg-white px-5 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={applying || percent === 0 || affectedPreview.length === 0}
            onClick={handleApply}
            className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
          >
            {applying ? 'Aplicando...' : `Aplicar ${percent > 0 ? `+${percent}%` : `${percent}%`}`}
          </Button>
        </div>
      </div>
    </div>
  );
};
