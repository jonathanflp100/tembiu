import React, { useEffect, useState } from 'react';
import {
  Bike,
  Store,
  UtensilsCrossed,
  Clock,
  AlertTriangle,
  Check,
  X,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import type { Order } from '../../types';
import { formatGs } from '../../lib/currency';
import { formatAsuncionTime } from '../../lib/datetime';
import { ORDER_STATUS_LABELS } from '../../services/orderService';

const REJECT_REASONS = [
  'Sin stock',
  'Fuera de zona',
  'Estamos cerrando',
  'Otro',
] as const;

interface OrderCardProps {
  order: Order;
  customerOrderCount: number;
  isUnacknowledged: boolean;
  onAcknowledgeAndOpen: (order: Order) => void;
  onAcceptWithEta: (order: Order, eta: 20 | 30 | 45 | 60) => Promise<void>;
  onRejectWithReason: (order: Order, reason: string) => Promise<void>;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  customerOrderCount,
  isUnacknowledged,
  onAcknowledgeAndOpen,
  onAcceptWithEta,
  onRejectWithReason,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mode, setMode] = useState<'default' | 'accept' | 'reject'>('default');
  const [selectedRejectPreset, setSelectedRejectPreset] = useState<string>('Sin stock');
  const [customRejectReason, setCustomRejectReason] = useState('');
  const [busy, setBusy] = useState(false);

  const isPending = order.status === 'pending';

  useEffect(() => {
    if (!isPending) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isPending]);

  const elapsedMs = Math.max(0, nowMs - new Date(order.createdAt).getTime());
  const elapsedMin = elapsedMs / 60000;
  const isOver5Min = isPending && elapsedMin >= 5;
  const isOver10Min = isPending && elapsedMin >= 10;

  const FulfillmentIcon =
    order.fulfillmentType === 'delivery'
      ? Bike
      : order.fulfillmentType === 'pickup'
      ? Store
      : UtensilsCrossed;

  const locationText =
    order.fulfillmentType === 'delivery'
      ? order.deliveryAddress?.neighborhood || order.deliveryAddress?.zoneName || 'Delivery'
      : order.fulfillmentType === 'pickup'
      ? 'Retiro en local'
      : `Mesa ${order.tableNumber || '-'}`;

  const paymentSummary =
    order.paymentMethod === 'cash'
      ? order.cashChangeGs && order.cashChangeGs > 0
        ? `Efectivo · vuelto ${formatGs(order.cashChangeGs)}`
        : 'Efectivo · exacto'
      : order.paymentMethod === 'transfer'
      ? order.paymentVerificationStatus === 'verified'
        ? 'Transferencia · verificada'
        : order.paymentVerificationStatus === 'not_received'
        ? 'Transferencia · no recibida'
        : 'Transferencia'
      : 'POS en entrega';

  const customerHistoryLabel =
    customerOrderCount <= 1 ? 'Cliente nuevo' : `${customerOrderCount}º pedido`;

  const handleConfirmAccept = async (eta: 20 | 30 | 45 | 60, e: React.MouseEvent) => {
    e.stopPropagation();
    setBusy(true);
    try {
      await onAcceptWithEta(order, eta);
      setMode('default');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const finalReason =
      selectedRejectPreset === 'Otro' ? customRejectReason.trim() : selectedRejectPreset;
    if (!finalReason) return;
    setBusy(true);
    try {
      await onRejectWithReason(order, finalReason);
      setMode('default');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      onClick={() => onAcknowledgeAndOpen(order)}
      className={`rounded-2xl border bg-white p-3.5 transition-all cursor-pointer select-none ${
        isPending && isUnacknowledged
          ? 'border-red-600 animate-pending-alert'
          : isPending
          ? 'border-red-300 shadow-sm'
          : 'border-neutral-200/90 hover:border-neutral-300'
      }`}
    >
      {/* Top Row: Order Number + Fulfillment + Time / Timer */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-base font-extrabold text-neutral-950 tabular-nums">
            {order.orderNumber}
          </span>
          <span
            title={
              order.fulfillmentType === 'delivery'
                ? 'Delivery'
                : order.fulfillmentType === 'pickup'
                ? 'Retiro en local'
                : 'Comer aquí'
            }
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-neutral-100 text-neutral-700"
          >
            <FulfillmentIcon className="h-3.5 w-3.5" />
          </span>
          {order.isManualOrder && (
            <span className="text-[11px] font-semibold text-neutral-500">Manual</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums shrink-0">
          {isPending ? (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                isOver5Min
                  ? 'bg-red-100 text-red-700'
                  : 'bg-neutral-100 text-neutral-700'
              }`}
            >
              <Clock className="h-3 w-3" />
              {formatElapsed(elapsedMs)}
            </span>
          ) : order.isScheduled && order.scheduledFor ? (
            <span className="text-amber-700">
              Programado {formatAsuncionTime(order.scheduledFor)}
            </span>
          ) : (
            <span className="text-neutral-500">
              {formatAsuncionTime(order.createdAt)} hs
            </span>
          )}
        </div>
      </div>

      {/* Scheduled badge even on pending */}
      {isPending && order.isScheduled && order.scheduledFor && (
        <p className="mt-1 text-xs font-bold text-amber-700 tabular-nums">
          Programado {formatAsuncionTime(order.scheduledFor)} hs
        </p>
      )}

      {/* 10-minute escalation warning */}
      {isOver10Min && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-800">
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>Avisamos al dueño por WhatsApp</span>
        </div>
      )}

      {/* Customer & Location */}
      <div className="mt-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-neutral-950 truncate">
            {order.customerName}
          </h3>
          <span
            className={`shrink-0 text-[11px] font-semibold ${
              customerOrderCount <= 1 ? 'text-[#E8590C]' : 'text-neutral-500'
            }`}
          >
            {customerOrderCount <= 1 && (
              <Sparkles className="mr-0.5 inline h-3 w-3 align-text-top" />
            )}
            {customerHistoryLabel}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-neutral-600 truncate">{locationText}</p>
      </div>

      {/* Items preview (highlight notes if any!) */}
      <div className="mt-2 text-xs text-neutral-600 space-y-0.5">
        <p className="truncate">
          {order.items.map((i) => `${i.quantity}x ${i.name_snapshot}`).join(' · ')}
        </p>
        {order.items.some((i) => i.note) && (
          <p className="inline-block rounded bg-amber-200/80 px-1.5 py-0.5 text-[11px] font-extrabold uppercase text-amber-950 truncate max-w-full">
            OBS: {order.items.find((i) => i.note)?.note}
          </p>
        )}
      </div>

      {/* Total & Payment */}
      <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-neutral-100 pt-2.5 tabular-nums">
        <span className="text-xs font-medium text-neutral-600 truncate">{paymentSummary}</span>
        <span className="text-sm font-extrabold text-neutral-950 shrink-0">
          {formatGs(order.totalGs)}
        </span>
      </div>

      {/* Status sub-label for multi-status columns */}
      {!isPending && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-500">
          <span className="font-semibold text-neutral-700">
            {ORDER_STATUS_LABELS[order.status]}
          </span>
          {order.acceptedEtaMinutes && order.status !== 'delivered' && (
            <span className="tabular-nums">Est. {order.acceptedEtaMinutes} min</span>
          )}
        </div>
      )}

      {/* Pending Quick Actions: Aceptar (20/30/45/60) & Rechazar (motivo) */}
      {isPending && (
        <div
          className="mt-3 border-t border-neutral-100 pt-3"
          onClick={(e) => e.stopPropagation()}
        >
          {mode === 'default' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('reject')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white text-xs font-bold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>Rechazar</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('accept')}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Aceptar</span>
              </button>
            </div>
          )}

          {mode === 'accept' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-800">
                  Tiempo estimado:
                </span>
                <button
                  type="button"
                  onClick={() => setMode('default')}
                  className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Volver
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([20, 30, 45, 60] as const).map((min) => (
                  <button
                    key={min}
                    type="button"
                    disabled={busy}
                    onClick={(e) => handleConfirmAccept(min, e)}
                    className="min-h-[44px] rounded-xl bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-700 tabular-nums cursor-pointer disabled:opacity-50"
                  >
                    {min}m
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'reject' && (
            <form onSubmit={handleConfirmReject} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Motivo obligatorio:
                </span>
                <button
                  type="button"
                  onClick={() => setMode('default')}
                  className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {REJECT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedRejectPreset(reason)}
                    className={`min-h-[40px] rounded-lg border px-2 text-xs font-semibold transition-colors cursor-pointer ${
                      selectedRejectPreset === reason
                        ? 'border-red-600 bg-red-50 text-red-800'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              {selectedRejectPreset === 'Otro' && (
                <input
                  type="text"
                  required
                  value={customRejectReason}
                  onChange={(e) => setCustomRejectReason(e.target.value)}
                  placeholder="Escribí el motivo..."
                  className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-2.5 text-xs focus:border-red-500 focus:outline-none"
                />
              )}

              <button
                type="submit"
                disabled={busy || (selectedRejectPreset === 'Otro' && !customRejectReason.trim())}
                className="min-h-[44px] w-full rounded-xl bg-red-600 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                Confirmar rechazo
              </button>
            </form>
          )}
        </div>
      )}
    </article>
  );
};
