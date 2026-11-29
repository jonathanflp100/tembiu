import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Plus,
  X,
  XCircle,
  AlertCircle,
  FileCheck2,
} from 'lucide-react';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  recordManualPayment,
  rejectInvoiceReceipt,
  verifyInvoicePayment,
} from '../../services/adminService';
import { getRecurringTotalGs } from '../../services/restaurantService';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDate, formatAsuncionDateTime } from '../../lib/datetime';
import type { Invoice } from '../../types';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

type InvoiceFilter = 'all' | 'pending_review' | 'pending' | 'overdue' | 'paid';

const INVOICE_STATUS_META: Record<
  Invoice['status'],
  { label: string; colorClass: string }
> = {
  paid: { label: 'Pagada', colorClass: 'text-emerald-700' },
  pending: { label: 'Pendiente', colorClass: 'text-amber-700' },
  pending_review: { label: 'Por verificar', colorClass: 'text-sky-700' },
  overdue: { label: 'Vencida', colorClass: 'text-red-700' },
  void: { label: 'Anulada', colorClass: 'text-neutral-400' },
};

export const AdminInvoicesPage: React.FC = () => {
  const invoices = useTembiuStore((s) => s.invoices);
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [reviewInvoice, setReviewInvoice] = useState<Invoice | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualRestaurantId, setManualRestaurantId] = useState(restaurants[0]?.id ?? '');
  const [manualAmount, setManualAmount] = useState('250000');
  const [manualPeriod, setManualPeriod] = useState('Mensualidad · Plan Tembiú');
  const [manualNote, setManualNote] = useState('');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const restById = useMemo(
    () => new Map(restaurants.map((r) => [r.id, r])),
    [restaurants]
  );

  const sortedInvoices = useMemo(
    () =>
      [...invoices].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [invoices]
  );

  const summary = useMemo(() => {
    let paidGs = 0;
    let paidCount = 0;
    let pendingGs = 0;
    let pendingCount = 0;
    let reviewCount = 0;
    let overdueGs = 0;
    let overdueCount = 0;

    for (const inv of invoices) {
      if (inv.status === 'paid') {
        paidGs += inv.amountGs;
        paidCount++;
      } else if (inv.status === 'pending_review') {
        pendingGs += inv.amountGs;
        reviewCount++;
      } else if (inv.status === 'pending') {
        pendingGs += inv.amountGs;
        pendingCount++;
      } else if (inv.status === 'overdue') {
        overdueGs += inv.amountGs;
        overdueCount++;
      }
    }

    return {
      paidGs,
      paidCount,
      pendingGs,
      pendingCount,
      reviewCount,
      overdueGs,
      overdueCount,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    if (filter === 'all') return sortedInvoices;
    return sortedInvoices.filter((inv) => inv.status === filter);
  }, [sortedInvoices, filter]);

  const openManualModal = (preselectRestId?: string) => {
    const restId = preselectRestId || restaurants[0]?.id || '';
    setManualRestaurantId(restId);
    const sub = subscriptions.find((s) => s.restaurantId === restId);
    const suggested = sub ? getRecurringTotalGs(sub, new Date(), platformPricing) : platformPricing.monthlyPriceGs;
    setManualAmount(String(suggested));
    setManualPeriod(
      sub?.billingCycle === 'annual'
        ? 'Plan Anual · Tembiú Todo incluido'
        : 'Mensualidad · Tembiú Todo incluido'
    );
    setManualNote('');
    setError(null);
    setManualModalOpen(true);
  };

  const handleSelectManualRestaurant = (restId: string) => {
    setManualRestaurantId(restId);
    const sub = subscriptions.find((s) => s.restaurantId === restId);
    if (sub) {
      setManualAmount(String(getRecurringTotalGs(sub, new Date(), platformPricing)));
      setManualPeriod(
        sub.billingCycle === 'annual'
          ? 'Plan Anual · Tembiú Todo incluido'
          : 'Mensualidad · Tembiú Todo incluido'
      );
    }
  };

  const handleConfirmVerify = async () => {
    if (!reviewInvoice) return;
    setError(null);
    try {
      await verifyInvoicePayment({
        invoiceId: reviewInvoice.id,
        note: verifyNote,
      });
      const restName = restById.get(reviewInvoice.restaurantId)?.name ?? reviewInvoice.restaurantId;
      setFeedback(`Pago verificado para ${restName}. Su plan quedó activo.`);
      setReviewInvoice(null);
      setVerifyNote('');
      setShowRejectBox(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos verificar el pago.');
    }
  };

  const handleConfirmReject = async () => {
    if (!reviewInvoice) return;
    setError(null);
    try {
      await rejectInvoiceReceipt({
        invoiceId: reviewInvoice.id,
        reason: rejectReason,
      });
      const restName = restById.get(reviewInvoice.restaurantId)?.name ?? reviewInvoice.restaurantId;
      setFeedback(`Comprobante rechazado para ${restName}. Quedó registrado en auditoría.`);
      setReviewInvoice(null);
      setRejectReason('');
      setShowRejectBox(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al rechazar comprobante.');
    }
  };

  const handleSubmitManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await recordManualPayment({
        restaurantId: manualRestaurantId,
        amountGs: Number(manualAmount) || 0,
        periodLabel: manualPeriod,
        paymentNote: manualNote,
      });
      const restName = restById.get(manualRestaurantId)?.name ?? manualRestaurantId;
      setFeedback(`Pago manual registrado para ${restName} y suscripción activada.`);
      setManualModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos registrar el pago.');
    }
  };

  const handleQuickMarkPaid = async (inv: Invoice) => {
    await verifyInvoicePayment({
      invoiceId: inv.id,
      note: 'Pago registrado manualmente desde Facturas',
    });
    const restName = restById.get(inv.restaurantId)?.name ?? inv.restaurantId;
    setFeedback(`Factura de ${restName} marcada como pagada y plan activado.`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Facturas del mes
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Revisá comprobantes enviados por los locales y registrá pagos manuales por transferencia.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => openManualModal()}
          className="bg-[#E8590C] hover:bg-[#d14d08] text-white whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Registrar pago manual</span>
        </Button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar"
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3 KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-1.5">
          <p className="text-xs font-semibold text-neutral-500">Pagadas</p>
          <p className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatGs(summary.paidGs)}
          </p>
          <p className="text-xs text-neutral-500 tabular-nums">
            {summary.paidCount} {summary.paidCount === 1 ? 'factura cobrada' : 'facturas cobradas'}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-1.5">
          <p className="text-xs font-semibold text-neutral-500">Pendientes y por verificar</p>
          <p className="font-display text-2xl font-extrabold text-amber-700 tabular-nums">
            {formatGs(summary.pendingGs)}
          </p>
          <p className="text-xs text-neutral-500 tabular-nums">
            {summary.reviewCount} con comprobante · {summary.pendingCount} por vencer
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-1.5">
          <p className="text-xs font-semibold text-neutral-500">Vencidas</p>
          <p className="font-display text-2xl font-extrabold text-red-700 tabular-nums">
            {formatGs(summary.overdueGs)}
          </p>
          <p className="text-xs text-neutral-500 tabular-nums">
            {summary.overdueCount}{' '}
            {summary.overdueCount === 1 ? 'factura vencida' : 'facturas vencidas'}
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'all', label: `Todas (${invoices.length})` },
            { id: 'pending_review', label: `Por verificar (${summary.reviewCount})` },
            { id: 'pending', label: `Pendientes (${summary.pendingCount})` },
            { id: 'overdue', label: `Vencidas (${summary.overdueCount})` },
            { id: 'paid', label: `Pagadas (${summary.paidCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              filter === tab.id
                ? 'bg-[#16120F] text-white'
                : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-neutral-500">
            No hay facturas en esta categoría.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-xs font-semibold text-neutral-500">
                  <th className="py-3.5 pl-5 pr-3">Restaurante</th>
                  <th className="py-3.5 px-3">Período</th>
                  <th className="py-3.5 px-3">Vencimiento</th>
                  <th className="py-3.5 px-3 text-right">Monto</th>
                  <th className="py-3.5 px-3">Estado</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredInvoices.map((inv) => {
                  const rest = restById.get(inv.restaurantId);
                  const st = INVOICE_STATUS_META[inv.status];
                  return (
                    <tr key={inv.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <div className="flex items-center gap-2.5">
                          <span className="text-lg">{rest?.logoEmoji ?? '🍽️'}</span>
                          <div className="min-w-0">
                            <p className="font-bold text-neutral-950 truncate">
                              {rest?.name ?? inv.restaurantId}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {rest?.city ?? ''} · /{rest?.slug ?? ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <p className="font-medium text-neutral-900">{inv.periodLabel}</p>
                        {inv.paymentNote && (
                          <p className="mt-0.5 text-xs text-neutral-500">{inv.paymentNote}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-top text-xs text-neutral-700 whitespace-nowrap tabular-nums">
                        <p>{formatAsuncionDate(inv.dueDate)}</p>
                        {inv.paidAt && (
                          <p className="text-[11px] text-emerald-700">
                            Pagada: {formatAsuncionDate(inv.paidAt)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-bold text-neutral-950 whitespace-nowrap tabular-nums">
                        {formatGs(inv.amountGs)}
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <p className={`text-xs font-bold ${st.colorClass}`}>{st.label}</p>
                        {inv.verifiedBy && (
                          <p className="mt-0.5 text-[11px] text-neutral-500">
                            por {inv.verifiedBy}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 align-top">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {inv.receiptUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewInvoice(inv);
                                setVerifyNote(inv.paymentNote ?? '');
                                setRejectReason('');
                                setShowRejectBox(false);
                              }}
                              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                inv.status === 'pending_review'
                                  ? 'bg-[#E8590C] text-white hover:bg-[#d14d08]'
                                  : 'border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>
                                {inv.status === 'pending_review'
                                  ? 'Revisar comprobante'
                                  : 'Ver comprobante'}
                              </span>
                            </button>
                          )}

                          {(inv.status === 'pending' || inv.status === 'overdue') && (
                            <button
                              type="button"
                              onClick={() => handleQuickMarkPaid(inv)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Registrar pago</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Receipt Inspection & Verification Modal */}
      {reviewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Comprobante de transferencia
                </h3>
                <p className="text-xs text-neutral-500">
                  {restById.get(reviewInvoice.restaurantId)?.name} ·{' '}
                  {formatGs(reviewInvoice.amountGs)} · {reviewInvoice.periodLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewInvoice(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2 items-start">
              {/* Receipt Image */}
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2">
                {reviewInvoice.receiptUrl ? (
                  <img
                    src={reviewInvoice.receiptUrl}
                    alt="Comprobante de transferencia"
                    referrerPolicy="no-referrer"
                    className="max-h-[420px] w-full rounded-lg object-contain bg-white"
                  />
                ) : (
                  <div className="flex h-56 items-center justify-center text-xs text-neutral-500">
                    Sin imagen adjunta
                  </div>
                )}
              </div>

              {/* Details & Verification Controls */}
              <div className="space-y-4">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2 text-xs text-neutral-700">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Estado actual</span>
                    <strong className={INVOICE_STATUS_META[reviewInvoice.status].colorClass}>
                      {INVOICE_STATUS_META[reviewInvoice.status].label}
                    </strong>
                  </div>
                  <div className="flex justify-between tabular-nums">
                    <span className="text-neutral-500">Monto</span>
                    <strong className="text-neutral-950">
                      {formatGs(reviewInvoice.amountGs)}
                    </strong>
                  </div>
                  <div className="flex justify-between tabular-nums">
                    <span className="text-neutral-500">Vencimiento</span>
                    <span>{formatAsuncionDate(reviewInvoice.dueDate)}</span>
                  </div>
                  {reviewInvoice.verifiedAt && (
                    <div className="flex justify-between tabular-nums">
                      <span className="text-neutral-500">Verificado</span>
                      <span>{formatAsuncionDateTime(reviewInvoice.verifiedAt)}</span>
                    </div>
                  )}
                </div>

                {reviewInvoice.status !== 'paid' ? (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="verify-note">Nota de verificación</Label>
                      <Input
                        id="verify-note"
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Ej. Acreditado en Itaú SIPAP #994820174"
                      />
                    </div>

                    <Button
                      type="button"
                      size="lg"
                      onClick={handleConfirmVerify}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <FileCheck2 className="h-4 w-4" />
                      <span>Confirmar pago y activar plan</span>
                    </Button>

                    {!showRejectBox ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowRejectBox(true)}
                        className="w-full text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Rechazar comprobante</span>
                      </Button>
                    ) : (
                      <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-2.5">
                        <Label htmlFor="reject-reason" className="text-red-900">
                          Motivo del rechazo
                        </Label>
                        <Input
                          id="reject-reason"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Ej. Monto incompleto o transferencia no recibida"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowRejectBox(false)}
                          >
                            Volver
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleConfirmReject}
                            className="bg-red-600 hover:bg-red-700 text-white"
                          >
                            Confirmar rechazo
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
                    Esta factura ya fue confirmada y acreditada.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Payment Registration Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmitManualPayment}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Registrar pago manual
                </h3>
                <p className="text-xs text-neutral-500">
                  Acredita el pago y activa automáticamente la suscripción del local.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-rest">Restaurante</Label>
              <select
                id="manual-rest"
                value={manualRestaurantId}
                onChange={(e) => handleSelectManualRestaurant(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#E8590C]/30"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.logoEmoji} {r.name} ({r.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-amount">Monto en guaraníes (entero)</Label>
              <Input
                id="manual-amount"
                type="number"
                min={1000}
                step={1000}
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                required
              />
              <p className="text-xs text-neutral-500 tabular-nums">
                Vista previa: <strong>{formatGs(Number(manualAmount) || 0)}</strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-period">Concepto / Período</Label>
              <Input
                id="manual-period"
                value={manualPeriod}
                onChange={(e) => setManualPeriod(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-note">Referencia bancaria o nota</Label>
              <Input
                id="manual-note"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="Ej. Transferencia Banco Itaú / Efectivo en oficina"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setManualModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-[#E8590C] hover:bg-[#d14d08] text-white">
                Confirmar pago
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
