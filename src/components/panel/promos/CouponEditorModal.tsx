import React, { useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import type { Coupon, CouponType } from '../../../types';
import { formatGsDigits, parseGsInput } from '../../../lib/currency';
import { createCoupon, updateCoupon } from '../../../services/couponService';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Checkbox } from '../../ui/checkbox';

interface CouponEditorModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  editingCoupon: Coupon | null;
}

function isoToDateInput(iso: string): string {
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const CouponEditorModal: React.FC<CouponEditorModalProps> = ({
  open,
  onClose,
  restaurantId,
  editingCoupon,
}) => {
  const [code, setCode] = useState('');
  const [type, setType] = useState<CouponType>('percent');
  const [valueRaw, setValueRaw] = useState('10');
  const [minOrderRaw, setMinOrderRaw] = useState('30.000');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [maxTotalUses, setMaxTotalUses] = useState('200');
  const [maxUsesPerCustomer, setMaxUsesPerCustomer] = useState('1');
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingCoupon) {
      setCode(editingCoupon.code);
      setType(editingCoupon.type);
      setValueRaw(
        editingCoupon.type === 'fixed'
          ? formatGsDigits(editingCoupon.value)
          : String(editingCoupon.value)
      );
      setMinOrderRaw(formatGsDigits(editingCoupon.minOrderGs));
      setValidFrom(isoToDateInput(editingCoupon.validFrom));
      setValidUntil(isoToDateInput(editingCoupon.validUntil));
      setMaxTotalUses(editingCoupon.maxTotalUses ? String(editingCoupon.maxTotalUses) : '');
      setMaxUsesPerCustomer(String(editingCoupon.maxUsesPerCustomer));
      setFirstOrderOnly(editingCoupon.firstOrderOnly);
      setIsActive(editingCoupon.isActive);
    } else {
      const today = new Date();
      const plus30 = new Date(today.getTime() + 30 * 86400000);
      setCode('');
      setType('percent');
      setValueRaw('15');
      setMinOrderRaw('35.000');
      setValidFrom(today.toISOString().slice(0, 10));
      setValidUntil(plus30.toISOString().slice(0, 10));
      setMaxTotalUses('100');
      setMaxUsesPerCustomer('1');
      setFirstOrderOnly(false);
      setIsActive(true);
    }
  }, [open, editingCoupon]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedValue =
      type === 'free_delivery'
        ? 0
        : type === 'fixed'
        ? parseGsInput(valueRaw)
        : Math.round(Number(valueRaw) || 0);

    if (type === 'percent' && (parsedValue < 1 || parsedValue > 95)) {
      setError('Ingresá un porcentaje entre 1% y 95%.');
      return;
    }
    if (type === 'fixed' && parsedValue < 500) {
      setError('El descuento fijo debe ser de al menos Gs. 500.');
      return;
    }

    const fromIso = new Date(`${validFrom}T00:00:00-03:00`).toISOString();
    const untilIso = new Date(`${validUntil}T23:59:59-03:00`).toISOString();
    if (new Date(untilIso).getTime() < new Date(fromIso).getTime()) {
      setError('La fecha de vencimiento debe ser igual o posterior al inicio.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        restaurantId,
        code: code.trim().toUpperCase(),
        type,
        value: parsedValue,
        minOrderGs: parseGsInput(minOrderRaw),
        firstOrderOnly,
        maxUsesPerCustomer: Math.max(1, parseInt(maxUsesPerCustomer, 10) || 1),
        maxTotalUses: maxTotalUses.trim() ? Math.max(1, parseInt(maxTotalUses, 10) || 1) : undefined,
        validFrom: fromIso,
        validUntil: untilIso,
        isActive,
      };

      if (editingCoupon) {
        await updateCoupon(editingCoupon.id, payload);
      } else {
        await createCoupon(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el cupón.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-6 py-4">
          <h2 className="font-display text-lg font-extrabold text-neutral-950">
            {editingCoupon ? 'Editar cupón' : 'Nuevo cupón'}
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
            <Label htmlFor="cp-code">Código del cupón *</Label>
            <Input
              id="cp-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
              placeholder="Ej: VIERNES15 o ENVIOGRATIS"
              className="font-mono uppercase"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Tipo de beneficio</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-100 p-1">
              {(
                [
                  { id: 'percent', label: 'Porcentaje %' },
                  { id: 'fixed', label: 'Monto fijo Gs.' },
                  { id: 'free_delivery', label: 'Envío gratis' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setType(opt.id);
                    if (opt.id === 'percent') setValueRaw('10');
                    else if (opt.id === 'fixed') setValueRaw('10.000');
                    else setValueRaw('0');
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

          <div className="grid gap-4 sm:grid-cols-2">
            {type !== 'free_delivery' && (
              <div className="space-y-1.5">
                <Label htmlFor="cp-val">
                  {type === 'percent' ? 'Porcentaje de descuento (%)' : 'Descuento en guaraníes (Gs.)'}
                </Label>
                <Input
                  id="cp-val"
                  required
                  inputMode="numeric"
                  value={valueRaw}
                  onChange={(e) =>
                    setValueRaw(
                      type === 'fixed'
                        ? formatGsDigits(parseGsInput(e.target.value))
                        : e.target.value.replace(/\D/g, '').slice(0, 2)
                    )
                  }
                  className="tabular-nums"
                />
              </div>
            )}

            <div className={`space-y-1.5 ${type === 'free_delivery' ? 'sm:col-span-2' : ''}`}>
              <Label htmlFor="cp-min">Pedido mínimo (Gs.)</Label>
              <Input
                id="cp-min"
                inputMode="numeric"
                value={minOrderRaw}
                onChange={(e) => setMinOrderRaw(formatGsDigits(parseGsInput(e.target.value)))}
                placeholder="0"
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cp-from">Válido desde</Label>
              <Input
                id="cp-from"
                type="date"
                required
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-until">Válido hasta</Label>
              <Input
                id="cp-until"
                type="date"
                required
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cp-max-total">Límite total de usos (vacío = sin límite)</Label>
              <Input
                id="cp-max-total"
                type="number"
                min={1}
                value={maxTotalUses}
                onChange={(e) => setMaxTotalUses(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-max-cust">Máximo por cliente</Label>
              <Input
                id="cp-max-cust"
                type="number"
                min={1}
                required
                value={maxUsesPerCustomer}
                onChange={(e) => setMaxUsesPerCustomer(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2.5">
              <Checkbox
                id="cp-first"
                checked={firstOrderOnly}
                onCheckedChange={(v) => setFirstOrderOnly(v === true)}
              />
              <label htmlFor="cp-first" className="text-sm text-neutral-700 cursor-pointer">
                Válido solo para el primer pedido del cliente
              </label>
            </div>
            <div className="flex items-center gap-2.5">
              <Checkbox
                id="cp-active"
                checked={isActive}
                onCheckedChange={(v) => setIsActive(v === true)}
              />
              <label htmlFor="cp-active" className="text-sm text-neutral-700 cursor-pointer">
                Cupón activo en el menú
              </label>
            </div>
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
              {saving ? 'Guardando...' : 'Guardar cupón'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
