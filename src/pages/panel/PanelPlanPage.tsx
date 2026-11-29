import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Copy,
  Check,
  Upload,
  Plus,
  Minus,
  Download,
  AlertCircle,
  ExternalLink,
  X,
  Building2,
  Calendar,
} from 'lucide-react';
import type { Restaurant, SubscriptionStatus } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  TEMBIU_PLAN,
  applyDemoSubscriptionPreset,
  cancelRestaurantSubscription,
  evaluateSubscriptionRules,
  getGraceDaysRemaining,
  getRecurringTotalGs,
  getTrialDaysRemaining,
  submitSubscriptionTransferPayment,
  switchSubscriptionBillingCycle,
  updateExtraBranches,
  type DemoSubscriptionPreset,
} from '../../services/restaurantService';
import { uploadImage } from '../../services/uploadService';
import { exportCustomersToCsv } from '../../services/customerService';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDate } from '../../lib/datetime';
import { Button } from '../../components/ui/button';

interface PanelPlanPageProps {
  restaurant: Restaurant;
}

const STATUS_META: Record<SubscriptionStatus, { label: string; colorClass: string }> = {
  trial_pending: { label: 'Prueba pendiente (arranca con tu 1er pedido)', colorClass: 'text-sky-700' },
  trial: { label: 'Prueba gratis activa', colorClass: 'text-emerald-700' },
  active: { label: 'Plan activo', colorClass: 'text-emerald-700' },
  past_due: { label: 'Pago vencido (en días de gracia)', colorClass: 'text-amber-700' },
  suspended: { label: 'Suspendido (solo lectura)', colorClass: 'text-red-700' },
  cancelled: { label: 'Suscripción cancelada', colorClass: 'text-neutral-600' },
};

const INVOICE_STATUS_LABELS = {
  paid: { label: 'Pagada', color: 'text-emerald-700' },
  pending: { label: 'Pendiente', color: 'text-amber-700' },
  pending_review: { label: 'En revisión', color: 'text-sky-700' },
  overdue: { label: 'Vencida', color: 'text-red-700' },
  void: { label: 'Anulada', color: 'text-neutral-400' },
} as const;

export const PanelPlanPage: React.FC<PanelPlanPageProps> = ({ restaurant }) => {
  const rawSub = useTembiuStore((s) =>
    s.subscriptions.find((sub) => sub.restaurantId === restaurant.id)
  );
  const allInvoices = useTembiuStore((s) => s.invoices);
  const customers = useTembiuStore((s) => s.customers);
  const orders = useTembiuStore((s) => s.orders);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const [copiedAlias, setCopiedAlias] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMeta, setReceiptMeta] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [exportedBeforeCancel, setExportedBeforeCancel] = useState(false);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);

  const subscription = useMemo(
    () => (rawSub ? evaluateSubscriptionRules(rawSub) : null),
    [rawSub]
  );

  const invoices = useMemo(
    () =>
      allInvoices
        .filter((inv) => inv.restaurantId === restaurant.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [allInvoices, restaurant.id]
  );

  if (!subscription) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <p className="text-sm text-neutral-600">No encontramos una suscripción asociada a este local.</p>
      </div>
    );
  }

  const trialDaysLeft = getTrialDaysRemaining(subscription);
  const graceDaysLeft = getGraceDaysRemaining(subscription);
  const recurringTotalGs = getRecurringTotalGs(subscription, new Date(), platformPricing);
  const launchActive =
    Boolean(subscription.launch_price_until) &&
    new Date(subscription.launch_price_until!).getTime() > Date.now();
  const statusMeta = STATUS_META[subscription.status];

  const nextDueDate =
    subscription.status === 'trial'
      ? subscription.trial_ends_at
      : subscription.current_period_end ?? subscription.trial_ends_at;

  const handleCopyAlias = async () => {
    try {
      await navigator.clipboard.writeText(TEMBIU_PLAN.bankInfo.alias);
      setCopiedAlias(true);
      setTimeout(() => setCopiedAlias(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await uploadImage(file, 'receipts');
      setReceiptUrl(res.fullUrl);
      setReceiptMeta(`Comprobante WebP listo (${res.fullSizeKb} KB)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos subir el comprobante.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (!receiptUrl) {
      setError('Primero subí la imagen de tu comprobante de transferencia.');
      return;
    }
    setSubmittingPayment(true);
    setError(null);
    try {
      await submitSubscriptionTransferPayment({
        restaurantId: restaurant.id,
        receiptUrl,
        billingCycle: subscription.billingCycle,
      });
      setReceiptUrl(null);
      setReceiptMeta(null);
      setFeedback('¡Comprobante recibido! Tu plan Tembiú quedó activo y sin comisión.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al informar el pago.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleBranchDelta = async (delta: number) => {
    setError(null);
    setFeedback(null);
    await updateExtraBranches(restaurant.id, subscription.extra_branches + delta);
    setFeedback('Actualizamos tus sucursales en el plan.');
  };

  const handleSwitchCycle = async (cycle: 'monthly' | 'annual') => {
    if (cycle === subscription.billingCycle) return;
    setError(null);
    await switchSubscriptionBillingCycle(restaurant.id, cycle);
    setFeedback(
      cycle === 'annual'
        ? `Cambiaste a facturación anual (${formatGs(platformPricing.annualPriceGs)} · pagás 10 meses y usás 12).`
        : 'Cambiaste a facturación mensual.'
    );
  };

  const handleConfirmCancel = async () => {
    await cancelRestaurantSubscription(restaurant.id);
    setCancelModalOpen(false);
    setFeedback('Tu suscripción fue cancelada. Podés reactivarla cuando quieras subiendo un pago.');
  };

  const handleDemoPreset = async (preset: DemoSubscriptionPreset) => {
    setFeedback(null);
    setError(null);
    await applyDemoSubscriptionPreset(restaurant.id, preset);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
          Mi plan
        </h1>
        <p className="mt-0.5 text-sm text-neutral-500">
          Un único plan con todo incluido y 0% de comisión por pedido.
        </p>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Plan Summary Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Plan Details + Branches + Annual Switch */}
        <div className="lg:col-span-7 space-y-6">
          {/* Status & Pricing Card */}
          <section className="rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-neutral-500">Plan actual</p>
                <h2 className="mt-0.5 font-display text-xl font-extrabold text-neutral-950">
                  {subscription.planName}
                </h2>
                <p className={`mt-1 text-sm font-bold ${statusMeta.colorClass}`}>
                  {statusMeta.label}
                </p>
              </div>

              <div className="text-left sm:text-right tabular-nums">
                <p className="text-xs text-neutral-500">
                  {subscription.billingCycle === 'annual' ? 'Total anual' : 'Total mensual'}
                </p>
                <p className="text-2xl font-extrabold text-neutral-950">
                  {formatGs(recurringTotalGs)}
                </p>
                <p className="text-xs text-neutral-500">
                  {subscription.billingCycle === 'annual' ? 'por año' : 'por mes'}
                </p>
              </div>
            </div>

            {/* Key Dates & Launch Offer Details */}
            <div className="grid gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-xs text-neutral-500">Precio base</p>
                {launchActive ? (
                  <div className="mt-0.5 space-y-0.5 tabular-nums">
                    <p className="font-bold text-[#E8590C]">
                      Oferta lanzamiento: {formatGs(subscription.price_gs)} / mes
                    </p>
                    <p className="text-xs text-neutral-500">
                      Vigente hasta el {formatAsuncionDate(subscription.launch_price_until!)}. Luego{' '}
                      {formatGs(platformPricing.monthlyPriceGs)}/mes.
                    </p>
                  </div>
                ) : (
                  <p className="mt-0.5 font-bold text-neutral-950 tabular-nums">
                    {formatGs(platformPricing.monthlyPriceGs)} / mes
                  </p>
                )}
                {subscription.discount_note && (
                  <p className="mt-1 text-xs font-semibold text-emerald-700">
                    Descuento aplicado: {subscription.discount_note}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs text-neutral-500">
                  {subscription.status === 'trial'
                    ? 'Fin de prueba gratis'
                    : subscription.status === 'past_due'
                    ? 'Período de gracia (5 días)'
                    : 'Próximo vencimiento'}
                </p>
                <p className="mt-0.5 font-bold text-neutral-950 tabular-nums">
                  {subscription.status === 'trial_pending'
                    ? 'Empieza con tu 1er pedido (o a los 14 días)'
                    : nextDueDate
                    ? formatAsuncionDate(nextDueDate)
                    : 'Sin vencimiento activo'}
                </p>
                {trialDaysLeft !== null && (
                  <p className="text-xs font-semibold text-emerald-700 tabular-nums">
                    Te quedan {trialDaysLeft} {trialDaysLeft === 1 ? 'día' : 'días'} gratis
                  </p>
                )}
                {graceDaysLeft !== null && (
                  <p className="text-xs font-semibold text-amber-700 tabular-nums">
                    Te quedan {graceDaysLeft} {graceDaysLeft === 1 ? 'día' : 'días'} de gracia antes
                    de pasar a solo lectura
                  </p>
                )}
              </div>
            </div>

            {/* Extra Branches */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-4">
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
                <div>
                  <p className="text-sm font-bold text-neutral-950">Sucursales adicionales</p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    +{formatGs(platformPricing.extraBranchMonthlyGs)}/mes por cada sucursal extra.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={subscription.extra_branches === 0}
                  onClick={() => handleBranchDelta(-1)}
                  aria-label="Quitar sucursal"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-extrabold text-neutral-950 tabular-nums">
                  {subscription.extra_branches}
                </span>
                <button
                  type="button"
                  onClick={() => handleBranchDelta(1)}
                  aria-label="Agregar sucursal"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Switch to Annual / Monthly */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-4">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
                <div>
                  <p className="text-sm font-bold text-neutral-950">
                    {subscription.billingCycle === 'annual'
                      ? 'Estás en el Plan Anual'
                      : 'Pasate al Plan Anual y ahorrá 2 meses'}
                  </p>
                  <p className="text-xs text-neutral-500 tabular-nums">
                    Anual: {formatGs(platformPricing.annualPriceGs)}/año (pagás 10 meses, usás 12).
                  </p>
                </div>
              </div>

              {subscription.billingCycle === 'monthly' ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSwitchCycle('annual')}
                  className="whitespace-nowrap"
                >
                  Cambiar a anual ({formatGs(platformPricing.annualPriceGs)})
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSwitchCycle('monthly')}
                  className="whitespace-nowrap"
                >
                  Volver a mensual
                </Button>
              )}
            </div>
          </section>

          {/* Invoice History */}
          <section className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
            <div className="border-b border-neutral-100 px-6 py-4">
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Historial de facturas
              </h2>
            </div>

            {invoices.length === 0 ? (
              <p className="px-6 py-8 text-center text-xs text-neutral-500">
                Todavía no tenés facturas emitidas.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-neutral-100 bg-neutral-50/70 text-xs font-semibold text-neutral-500">
                      <th className="py-3 pl-6 pr-3">Período</th>
                      <th className="py-3 px-3">Vencimiento</th>
                      <th className="py-3 px-3 text-right">Monto</th>
                      <th className="py-3 pl-3 pr-6 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {invoices.map((inv) => {
                      const st = INVOICE_STATUS_LABELS[inv.status];
                      return (
                        <tr key={inv.id}>
                          <td className="py-3 pl-6 pr-3 font-medium text-neutral-900">
                            {inv.periodLabel}
                          </td>
                          <td className="py-3 px-3 text-xs text-neutral-600 whitespace-nowrap">
                            {formatAsuncionDate(inv.dueDate)}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-neutral-950 whitespace-nowrap">
                            {formatGs(inv.amountGs)}
                          </td>
                          <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                            <span className={`text-xs font-bold ${st.color}`}>{st.label}</span>
                            {inv.receiptUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewReceiptUrl(inv.receiptUrl!)}
                                className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-[#E8590C] hover:underline cursor-pointer"
                              >
                                <span>Comprobante</span>
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right: Bank Transfer Payment + Cancel Subscription */}
        <div className="lg:col-span-5 space-y-6">
          {/* Bank Transfer Upload Card */}
          <section className="rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <CreditCard className="h-5 w-5 text-[#E8590C]" />
              <div>
                <h2 className="font-display text-base font-extrabold text-neutral-950">
                  Pagar por transferencia
                </h2>
                <p className="text-xs text-neutral-500">
                  Subí tu comprobante y activamos tu período al instante.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-2 text-xs text-neutral-700">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-bold text-neutral-950">{TEMBIU_PLAN.bankInfo.bankName}</p>
                  <p>Titular: {TEMBIU_PLAN.bankInfo.accountHolder}</p>
                  <p>Cuenta: {TEMBIU_PLAN.bankInfo.accountNumber}</p>
                  <p>
                    Alias: <strong className="text-neutral-950">{TEMBIU_PLAN.bankInfo.alias}</strong>
                  </p>
                  <p>{TEMBIU_PLAN.bankInfo.documentId}</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyAlias}>
                  {copiedAlias ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedAlias ? 'Copiado' : 'Copiar'}</span>
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              <label
                htmlFor="plan-receipt-upload"
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-3 text-xs font-semibold text-neutral-800 hover:border-[#E8590C]"
              >
                <Upload className="h-4 w-4 text-[#E8590C]" />
                <span>
                  {uploading
                    ? 'Comprimiendo imagen...'
                    : receiptMeta || 'Adjuntar comprobante (foto o captura, máx. 5 MB)'}
                </span>
              </label>
              <input
                id="plan-receipt-upload"
                type="file"
                accept="image/*"
                onChange={handleUploadReceipt}
                className="sr-only"
              />

              <Button
                type="button"
                size="lg"
                disabled={submittingPayment || uploading}
                onClick={handleSubmitPayment}
                className="w-full bg-[#E8590C] hover:bg-[#d14d08] text-white tabular-nums"
              >
                {submittingPayment
                  ? 'Registrando pago...'
                  : `Informar transferencia · ${formatGs(recurringTotalGs)}`}
              </Button>
            </div>
          </section>

          {/* Cancel Plan Section */}
          <section className="rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-3">
            <h2 className="font-display text-sm font-extrabold text-neutral-950">
              ¿Querés cancelar tu suscripción?
            </h2>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Tus clientes son siempre tuyos. Antes de cancelar podés descargar toda tu base en
              CSV sin restricciones.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setExportedBeforeCancel(false);
                setCancelModalOpen(true);
              }}
              className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              Cancelar suscripción
            </Button>
          </section>
        </div>
      </div>

      {/* Discreet Demo State Switcher (for testing all trial/grace/suspended requirements) */}
      <section className="rounded-2xl border border-neutral-200 bg-neutral-100/70 p-4 space-y-2.5">
        <p className="text-xs font-semibold text-neutral-600">
          Simulador de estados del plan (para probar avisos, pantalla de pago y modo solo lectura)
        </p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'trial_pending', label: 'Antes del 1er pedido' },
              { id: 'trial_active', label: 'Prueba gratis (4 días)' },
              { id: 'trial_expired', label: 'Prueba vencida (pantalla pago)' },
              { id: 'past_due_grace', label: 'Atraso (3 días de gracia)' },
              { id: 'suspended', label: 'Suspendido (solo lectura)' },
              { id: 'active', label: 'Plan activo' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleDemoPreset(item.id)}
              className="min-h-[38px] rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 hover:border-[#E8590C] hover:text-neutral-950 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Cancel Subscription Modal with CSV Customer Export */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-extrabold text-neutral-950">
                Antes de cancelar tu plan
              </h3>
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-neutral-600">
              Descargá tu lista completa de clientes en CSV para llevarte todos tus contactos de
              WhatsApp, pedidos y segmentos.
            </p>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                exportCustomersToCsv(restaurant, customers, orders);
                setExportedBeforeCancel(true);
              }}
              className="w-full"
            >
              <Download className="h-4 w-4" />
              <span>
                {exportedBeforeCancel
                  ? 'CSV descargado · Volver a descargar'
                  : 'Descargar mis clientes en CSV'}
              </span>
            </Button>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setCancelModalOpen(false)}>
                Mantener mi plan
              </Button>
              <Button
                type="button"
                onClick={handleConfirmCancel}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Confirmar cancelación
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {previewReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="relative max-w-lg w-full rounded-2xl bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-neutral-950">Comprobante de transferencia</h3>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={previewReceiptUrl}
              alt="Comprobante de transferencia"
              referrerPolicy="no-referrer"
              className="max-h-[70dvh] w-full rounded-xl object-contain bg-neutral-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
