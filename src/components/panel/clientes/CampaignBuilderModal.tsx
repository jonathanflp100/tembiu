import React, { useMemo, useState } from 'react';
import { MessageCircle, Check, ExternalLink, X, ShieldCheck } from 'lucide-react';
import type { Coupon, Restaurant } from '../../../types';
import {
  buildCampaignMessage,
  SEGMENT_META,
  type CustomerInsight,
  type CustomerSegment,
} from '../../../lib/crm';
import { buildWhatsAppUrl, formatPhonePY } from '../../../lib/phone';
import { Button } from '../../ui/button';
import { Label } from '../../ui/label';

interface CampaignBuilderModalProps {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  insights: CustomerInsight[];
  coupons: Coupon[];
}

type CampaignSegmentOption = 'all' | Exclude<CustomerSegment, 'regular'>;

const SEGMENT_OPTIONS: Array<{ id: CampaignSegmentOption; label: string }> = [
  { id: 'all', label: 'Todos los segmentos' },
  { id: 'vip', label: 'VIP (top 10%)' },
  { id: 'frecuente', label: 'Frecuentes' },
  { id: 'en_riesgo', label: 'En riesgo' },
  { id: 'perdido', label: 'Perdidos (60+ días)' },
  { id: 'nuevo', label: 'Nuevos' },
];

export const CampaignBuilderModal: React.FC<CampaignBuilderModalProps> = ({
  open,
  onClose,
  restaurant,
  insights,
  coupons,
}) => {
  const activeCoupons = useMemo(
    () => coupons.filter((c) => c.restaurantId === restaurant.id && c.isActive),
    [coupons, restaurant.id]
  );

  const [selectedSegment, setSelectedSegment] = useState<CampaignSegmentOption>('en_riesgo');
  const [selectedCouponCode, setSelectedCouponCode] = useState<string>(
    activeCoupons[0]?.code ?? ''
  );
  const [messageTemplate, setMessageTemplate] = useState(
    `¡Hola {nombre}! Te extrañamos en ${restaurant.name} 😊 Usá el cupón {cupon} en tu próximo pedido directo desde nuestro menú: ${
      typeof window !== 'undefined' ? window.location.origin : ''
    }/${restaurant.slug}`
  );
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});

  const { matchingTotal, eligibleOptIn } = useMemo(() => {
    const inSegment =
      selectedSegment === 'all'
        ? insights
        : insights.filter((i) => i.segments.includes(selectedSegment));
    const optedIn = inSegment.filter((i) => i.customer.marketingOptIn);
    return {
      matchingTotal: inSegment.length,
      eligibleOptIn: optedIn,
    };
  }, [insights, selectedSegment]);

  if (!open) return null;

  const excludedCount = matchingTotal - eligibleOptIn.length;
  const previewSample = buildCampaignMessage(
    messageTemplate,
    eligibleOptIn[0]?.customer.name ?? 'Sofía Benítez',
    selectedCouponCode || 'BIENVENIDO10'
  );

  const sentCount = eligibleOptIn.filter((i) => sentIds[i.customer.id]).length;

  const insertToken = (token: '{nombre}' | '{cupon}') => {
    setMessageTemplate((prev) => `${prev}${prev.endsWith(' ') ? '' : ' '}${token}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-neutral-200 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-neutral-950">
              Campaña por WhatsApp
            </h2>
            <p className="text-xs text-neutral-500">
              Enviá mensajes personalizados uno por uno solo a clientes que aceptaron promociones.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* 1. Segment & Coupon selection */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="camp-segment">1. Elegí el segmento</Label>
              <select
                id="camp-segment"
                value={selectedSegment}
                onChange={(e) => {
                  setSelectedSegment(e.target.value as CampaignSegmentOption);
                  setSentIds({});
                }}
                className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none"
              >
                {SEGMENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-coupon">Cupón para {'{cupon}'} (opcional)</Label>
              <select
                id="camp-coupon"
                value={selectedCouponCode}
                onChange={(e) => setSelectedCouponCode(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none"
              >
                <option value="">Sin cupón</option>
                {activeCoupons.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Opt-in compliance callout */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div className="tabular-nums">
              <p className="font-semibold">
                {eligibleOptIn.length}{' '}
                {eligibleOptIn.length === 1 ? 'cliente habilitado' : 'clientes habilitados'} con
                opt-in en este segmento
              </p>
              {excludedCount > 0 && (
                <p className="mt-0.5 text-emerald-800/90">
                  Excluimos automáticamente a {excludedCount}{' '}
                  {excludedCount === 1 ? 'cliente que no aceptó' : 'clientes que no aceptaron'}{' '}
                  recibir promociones en el checkout.
                </p>
              )}
            </div>
          </div>

          {/* 2. Message template */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="camp-msg">2. Escribí tu mensaje</Label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => insertToken('{nombre}')}
                  className="min-h-[36px] rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-mono font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  + {'{nombre}'}
                </button>
                <button
                  type="button"
                  onClick={() => insertToken('{cupon}')}
                  className="min-h-[36px] rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-mono font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  + {'{cupon}'}
                </button>
              </div>
            </div>
            <textarea
              id="camp-msg"
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none focus:ring-2 focus:ring-[#E8590C]/15"
            />
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-700">
              <span className="font-semibold text-neutral-500">Vista previa: </span>
              {previewSample}
            </div>
          </div>

          {/* 3. Individual wa.me send list */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-900">
                3. Lista de envío ({sentCount}/{eligibleOptIn.length} enviados)
              </h3>
            </div>

            {eligibleOptIn.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 py-8 px-4 text-center text-xs text-neutral-500">
                No hay clientes con opt-in de promociones en este segmento. Probá eligiendo otro
                segmento.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white max-h-64 overflow-y-auto">
                {eligibleOptIn.map((item) => {
                  const text = buildCampaignMessage(
                    messageTemplate,
                    item.customer.name,
                    selectedCouponCode
                  );
                  const url = buildWhatsAppUrl(item.customer.phone, text);
                  const isSent = Boolean(sentIds[item.customer.id]);

                  return (
                    <div
                      key={item.customer.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-900 truncate">
                          {item.customer.name}
                        </p>
                        <p className="text-xs text-neutral-500 tabular-nums">
                          {formatPhonePY(item.customer.phone)} ·{' '}
                          {SEGMENT_META[item.primarySegment].label}
                        </p>
                      </div>

                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          setSentIds((prev) => ({ ...prev, [item.customer.id]: true }))
                        }
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isSent
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {isSent ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Enviado · Abrir otra vez</span>
                          </>
                        ) : (
                          <>
                            <MessageCircle className="h-4 w-4" />
                            <span>Enviar WhatsApp</span>
                            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                          </>
                        )}
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-neutral-200 bg-neutral-50 px-6 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Listo
          </Button>
        </div>
      </div>
    </div>
  );
};
