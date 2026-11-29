import React, { useEffect, useState } from 'react';
import {
  MessageCircle,
  MapPin,
  Clock,
  Award,
  Plus,
  X,
  Check,
  ShoppingBag,
  Tag as TagIcon,
} from 'lucide-react';
import type { Restaurant } from '../../../types';
import type { CustomerInsight } from '../../../lib/crm';
import { SEGMENT_META } from '../../../lib/crm';
import { formatGs } from '../../../lib/currency';
import { formatPhonePY, buildWhatsAppUrl } from '../../../lib/phone';
import { formatAsuncionDateTime } from '../../../lib/datetime';
import { ORDER_STATUS_LABELS } from '../../../services/orderService';
import { updateCustomerCrm } from '../../../services/customerService';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../../ui/sheet';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';

interface CustomerDetailDrawerProps {
  restaurant: Restaurant;
  insight: CustomerInsight | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
}

export const CustomerDetailDrawer: React.FC<CustomerDetailDrawerProps> = ({
  restaurant,
  insight,
  open,
  onOpenChange,
  readOnly = false,
}) => {
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [savedNotesFeedback, setSavedNotesFeedback] = useState(false);

  useEffect(() => {
    if (!insight) return;
    setNotes(insight.customer.notes ?? '');
    setTags(insight.customer.tags ?? []);
    setNewTag('');
    setSavedNotesFeedback(false);
  }, [insight]);

  if (!insight) return null;

  const { customer, validOrders, totalOrders, totalSpentGs, avgTicketGs, favoriteProducts, peakPattern } =
    insight;
  const stampsRequired = Math.max(1, restaurant.loyaltyStampsRequired || 8);
  const currentStamps = Math.min(stampsRequired, customer.loyaltyStamps);

  const handleSaveNotes = async () => {
    if (readOnly) return;
    setSavingNotes(true);
    try {
      await updateCustomerCrm(customer.id, { notes });
      setSavedNotesFeedback(true);
      setTimeout(() => setSavedNotesFeedback(false), 2000);
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const clean = newTag.trim();
    if (!clean) return;
    const next = Array.from(new Set([...tags, clean])).slice(0, 12);
    setTags(next);
    setNewTag('');
    await updateCustomerCrm(customer.id, { tags: next });
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (readOnly) return;
    const next = tags.filter((t) => t !== tagToRemove);
    setTags(next);
    await updateCustomerCrm(customer.id, { tags: next });
  };

  const waLink = buildWhatsAppUrl(
    customer.phone,
    `¡Hola ${customer.name.split(' ')[0]}! Te escribimos desde ${restaurant.name}.`
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 overflow-hidden">
        {/* Header */}
        <div className="shrink-0 border-b border-neutral-200 px-6 py-5 pr-14 bg-white">
          <SheetTitle className="font-display text-lg font-extrabold text-neutral-950 truncate">
            {customer.name}
          </SheetTitle>
          <SheetDescription className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
            <span className="font-mono font-semibold text-neutral-800 tabular-nums">
              {formatPhonePY(customer.phone)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {insight.segments.map((seg) => SEGMENT_META[seg].label).join(' / ')}
            </span>
            <span aria-hidden="true">·</span>
            <span className={customer.marketingOptIn ? 'text-emerald-700 font-semibold' : 'text-neutral-400'}>
              {customer.marketingOptIn ? 'Acepta promociones' : 'Sin opt-in de promos'}
            </span>
          </SheetDescription>

          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Escribir por WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 bg-[#F8F8F7]">
          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
              <p className="text-xs text-neutral-500">Pedidos válidos</p>
              <p className="mt-1 text-lg font-extrabold text-neutral-950 tabular-nums">
                {totalOrders}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
              <p className="text-xs text-neutral-500">Total gastado</p>
              <p className="mt-1 text-lg font-extrabold text-neutral-950 tabular-nums">
                {formatGs(totalSpentGs)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-neutral-200 bg-white p-3.5">
              <p className="text-xs text-neutral-500">Ticket promedio</p>
              <p className="mt-1 text-lg font-extrabold text-neutral-950 tabular-nums">
                {formatGs(avgTicketGs)}
              </p>
            </div>
          </div>

          {/* Peak Day & Hour + Loyalty Stamps */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500">
                <Clock className="h-4 w-4 text-neutral-400" />
                <span>Día y horario habitual</span>
              </div>
              {peakPattern ? (
                <div className="mt-2">
                  <p className="text-sm font-bold text-neutral-950">
                    {peakPattern.dayLabel} · {peakPattern.hourRange}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                    Hora Paraguay ({peakPattern.count}{' '}
                    {peakPattern.count === 1 ? 'pedido' : 'pedidos'} en esa franja)
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-neutral-500">Sin suficientes datos todavía.</p>
              )}
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-neutral-500">
                  <Award className="h-4 w-4 text-[#E8590C]" />
                  <span>Sellos de fidelidad</span>
                </span>
                <span className="text-xs font-bold text-neutral-900 tabular-nums">
                  {currentStamps} / {stampsRequired}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {Array.from({ length: stampsRequired }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold ${
                      idx < currentStamps
                        ? 'bg-[#E8590C] text-white'
                        : 'border border-neutral-200 bg-neutral-50 text-neutral-400'
                    }`}
                  >
                    {idx < currentStamps ? '✓' : idx + 1}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-neutral-500">
                {currentStamps >= stampsRequired
                  ? `Premio listo para canjear: ${restaurant.loyaltyRewardLabel}`
                  : `Faltan ${stampsRequired - currentStamps} para: ${restaurant.loyaltyRewardLabel}`}
              </p>
            </div>
          </div>

          {/* Saved Addresses */}
          <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-bold text-neutral-700">
              <MapPin className="h-4 w-4 text-neutral-400" />
              <span>Direcciones guardadas ({customer.savedAddresses.length})</span>
            </h3>
            {customer.savedAddresses.length === 0 ? (
              <p className="text-xs text-neutral-500">
                Este cliente todavía no registró direcciones de delivery.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100 text-xs">
                {customer.savedAddresses.map((addr) => (
                  <li key={addr.id} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-semibold text-neutral-900">
                      {addr.street} {addr.number} · {addr.neighborhood}
                    </p>
                    {addr.reference && (
                      <p className="text-neutral-500 mt-0.5">Ref: {addr.reference}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Favorite Products */}
          <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-bold text-neutral-700">
              <ShoppingBag className="h-4 w-4 text-neutral-400" />
              <span>Productos favoritos</span>
            </h3>
            {favoriteProducts.length === 0 ? (
              <p className="text-xs text-neutral-500">Sin pedidos registrados aún.</p>
            ) : (
              <ul className="divide-y divide-neutral-100 text-xs">
                {favoriteProducts.map((fp) => (
                  <li
                    key={fp.productId}
                    className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <span className="font-medium text-neutral-900 truncate">
                      {fp.name}
                    </span>
                    <span className="shrink-0 text-neutral-600 tabular-nums">
                      {fp.quantity} u. · {formatGs(fp.totalGs)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Manual Tags */}
          <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-bold text-neutral-700">
              <TagIcon className="h-4 w-4 text-neutral-400" />
              <span>Etiquetas manuales</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {tags.length === 0 && (
                <span className="text-xs text-neutral-400">Sin etiquetas todavía.</span>
              )}
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-800"
                >
                  <span>{tag}</span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Quitar ${tag}`}
                      className="text-neutral-400 hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            {!readOnly && (
              <form onSubmit={handleAddTag} className="flex gap-2">
                <Input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="Ej: Sin cebolla, Oficina, Cliente VIP"
                  className="text-xs"
                />
                <Button type="submit" variant="outline" size="sm" className="shrink-0">
                  <Plus className="h-4 w-4" />
                  <span>Agregar</span>
                </Button>
              </form>
            )}
          </section>

          {/* Internal Notes */}
          <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5">
            <label htmlFor="crm-notes" className="block text-xs font-bold text-neutral-700">
              Notas internas (solo las ve tu equipo)
            </label>
            <textarea
              id="crm-notes"
              rows={3}
              disabled={readOnly}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Pide siempre salsa de ajo aparte, portón eléctrico..."
              className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none focus:ring-2 focus:ring-[#E8590C]/15 disabled:bg-neutral-50"
            />
            {!readOnly && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveNotes}
                  disabled={savingNotes}
                >
                  {savedNotesFeedback ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Guardado</span>
                    </>
                  ) : (
                    <span>Guardar nota</span>
                  )}
                </Button>
              </div>
            )}
          </section>

          {/* Order History */}
          <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold text-neutral-700">
              Historial de pedidos ({validOrders.length})
            </h3>
            {validOrders.length === 0 ? (
              <p className="text-xs text-neutral-500">No hay pedidos registrados.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {validOrders.slice(0, 20).map((ord) => (
                  <li key={ord.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-950 tabular-nums">
                        {ord.orderNumber}{' '}
                        <span className="font-normal text-neutral-500">
                          · {formatAsuncionDateTime(ord.createdAt)}
                        </span>
                      </span>
                      <span className="text-xs font-bold text-neutral-950 tabular-nums">
                        {formatGs(ord.totalGs)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500 truncate">
                      {ORDER_STATUS_LABELS[ord.status]} ·{' '}
                      {ord.items.map((i) => `${i.quantity}x ${i.name_snapshot}`).join(', ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
};
