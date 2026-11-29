import React, { useState } from 'react';
import {
  CreditCard,
  Copy,
  Check,
  Upload,
  AlertCircle,
  ShieldAlert,
  Download,
} from 'lucide-react';
import type { BillingCycle, Restaurant, Subscription } from '../../../types';
import { useTembiuStore } from '../../../store/useTembiuStore';
import {
  TEMBIU_PLAN,
  getGraceDaysRemaining,
  getRecurringTotalGs,
  submitSubscriptionTransferPayment,
} from '../../../services/restaurantService';
import { uploadImage } from '../../../services/uploadService';
import { exportCustomersToCsv } from '../../../services/customerService';
import { formatGs } from '../../../lib/currency';
import { formatAsuncionDate } from '../../../lib/datetime';
import { Button } from '../../ui/button';

interface TrialExpiredPaywallProps {
  restaurant: Restaurant;
  subscription: Subscription;
  canManagePlan: boolean;
}

export const TrialExpiredPaywall: React.FC<TrialExpiredPaywallProps> = ({
  restaurant,
  subscription,
  canManagePlan,
}) => {
  const customers = useTembiuStore((s) => s.customers);
  const orders = useTembiuStore((s) => s.orders);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(subscription.billingCycle);
  const [copiedAlias, setCopiedAlias] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMeta, setReceiptMeta] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const graceDays = getGraceDaysRemaining(subscription) ?? 5;
  const previewSub: Subscription = { ...subscription, billingCycle: selectedCycle };
  const totalToPay = getRecurringTotalGs(previewSub, new Date(), platformPricing);
  const launchValidUntil = subscription.launch_price_until
    ? formatAsuncionDate(subscription.launch_price_until)
    : null;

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
    try {
      const res = await uploadImage(file, 'receipts');
      setReceiptUrl(res.fullUrl);
      setReceiptMeta(`Comprobante WebP cargado (${res.fullSizeKb} KB)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos procesar el comprobante.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!receiptUrl) {
      setError('Subí la foto o captura de tu transferencia antes de confirmar.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitSubscriptionTransferPayment({
        restaurantId: restaurant.id,
        receiptUrl,
        billingCycle: selectedCycle,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos registrar el pago.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-amber-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E8590C] text-white">
            <CreditCard className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
              Tu prueba gratis de 7 días terminó
            </h1>
            <p className="text-sm text-neutral-600">
              Activá tu plan <strong>{TEMBIU_PLAN.name}</strong> para seguir recibiendo pedidos sin
              comisión en <strong>/{restaurant.slug}</strong>.
            </p>
          </div>
        </div>

        {/* 5-day grace period notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="tabular-nums">
            Tenés <strong>{graceDays} {graceDays === 1 ? 'día' : 'días'} de gracia</strong>. Si no
            registrás tu pago al finalizar ese plazo, tu panel pasará a modo solo lectura y tu menú
            mostrará “Temporalmente fuera de servicio” (tus datos nunca se borran).
          </p>
        </div>

        {!canManagePlan ? (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-sm text-neutral-700">
            Pedile al <strong>Dueño</strong> de {restaurant.name} que ingrese con su cuenta para
            subir el comprobante y activar el plan.
          </div>
        ) : (
          <>
            {/* Billing Cycle Switch */}
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectedCycle('monthly')}
                className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  selectedCycle === 'monthly'
                    ? 'border-[#E8590C] bg-orange-50/50'
                    : 'border-neutral-200 bg-white hover:bg-neutral-50'
                }`}
              >
                <p className="text-xs font-semibold text-[#E8590C]">Oferta de lanzamiento</p>
                <p className="mt-1 text-xl font-extrabold text-neutral-950 tabular-nums">
                  {formatGs(subscription.price_gs)}
                  <span className="text-xs font-normal text-neutral-500"> / mes</span>
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {launchValidUntil
                    ? `Precio congelado hasta el ${launchValidUntil} (luego ${formatGs(
                        platformPricing.monthlyPriceGs
                      )}/mes).`
                    : `Precio regular ${formatGs(platformPricing.monthlyPriceGs)}/mes.`}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedCycle('annual')}
                className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  selectedCycle === 'annual'
                    ? 'border-[#E8590C] bg-orange-50/50'
                    : 'border-neutral-200 bg-white hover:bg-neutral-50'
                }`}
              >
                <p className="text-xs font-semibold text-emerald-700">
                  Plan Anual · Pagás 10 meses, usás 12
                </p>
                <p className="mt-1 text-xl font-extrabold text-neutral-950 tabular-nums">
                  {formatGs(platformPricing.annualPriceGs)}
                  <span className="text-xs font-normal text-neutral-500"> / año</span>
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Ahorrás {formatGs(Math.max(0, platformPricing.monthlyPriceGs * 12 - platformPricing.annualPriceGs))} al
                  año respecto al precio regular.
                </p>
              </button>
            </div>

            {/* Bank Transfer Box */}
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 text-xs text-neutral-700">
                  <p className="text-sm font-bold text-neutral-950">
                    Transferí {formatGs(totalToPay)} a la cuenta de Tembiú
                  </p>
                  <p>{TEMBIU_PLAN.bankInfo.bankName}</p>
                  <p>Titular: {TEMBIU_PLAN.bankInfo.accountHolder}</p>
                  <p>Cuenta: {TEMBIU_PLAN.bankInfo.accountNumber}</p>
                  <p>
                    Alias: <strong className="text-neutral-950">{TEMBIU_PLAN.bankInfo.alias}</strong> ·{' '}
                    {TEMBIU_PLAN.bankInfo.documentId}
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleCopyAlias}>
                  {copiedAlias ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  <span>{copiedAlias ? 'Alias copiado' : 'Copiar alias'}</span>
                </Button>
              </div>

              <div className="border-t border-neutral-200 pt-4 space-y-3">
                <label
                  htmlFor="paywall-receipt"
                  className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-3 text-xs font-semibold text-neutral-800 hover:border-[#E8590C]"
                >
                  <Upload className="h-4 w-4 text-[#E8590C]" />
                  <span>
                    {uploading
                      ? 'Comprimiendo comprobante...'
                      : receiptMeta || 'Subir foto del comprobante de transferencia (máx. 5 MB)'}
                  </span>
                </label>
                <input
                  id="paywall-receipt"
                  type="file"
                  accept="image/*"
                  onChange={handleUploadReceipt}
                  className="sr-only"
                />

                {error && (
                  <div className="flex items-center gap-2 text-xs font-medium text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => exportCustomersToCsv(restaurant, customers, orders)}
                  >
                    <Download className="h-4 w-4" />
                    <span>Exportar mis clientes (CSV)</span>
                  </Button>

                  <Button
                    type="button"
                    size="lg"
                    disabled={submitting || uploading}
                    onClick={handleConfirmPayment}
                    className="bg-[#E8590C] hover:bg-[#d14d08] text-white tabular-nums"
                  >
                    {submitting
                      ? 'Activando plan...'
                      : `Informar pago · ${formatGs(totalToPay)}`}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
