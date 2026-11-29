import React, { useState } from 'react';
import { ArrowLeft, Banknote, Building2, Check, CreditCard, Rocket } from 'lucide-react';
import type { AcceptedPayments, BankTransferInfo, Restaurant } from '../../types';
import { updateRestaurantSettings } from '../../services';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface Step4PaymentsProps {
  restaurant: Restaurant;
  onBack: () => void;
  onComplete: () => void;
}

export const Step4Payments: React.FC<Step4PaymentsProps> = ({
  restaurant,
  onBack,
  onComplete,
}) => {
  const [payments, setPayments] = useState<AcceptedPayments>(
    restaurant.acceptedPayments ?? { cash: true, transfer: true, pos: true }
  );
  const [bank, setBank] = useState<BankTransferInfo>(
    restaurant.bankTransferInfo ?? {
      bankName: 'Banco Itaú Paraguay',
      accountHolder: restaurant.name,
      accountNumber: '',
      alias: '',
      documentId: '',
    }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleMethod = (key: keyof AcceptedPayments) => {
    setPayments((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!payments.cash && !payments.transfer && !payments.pos) {
      setError('Activá al menos una forma de pago para que tus clientes puedan confirmar pedidos.');
      return;
    }

    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        acceptedPayments: payments,
        bankTransferInfo: bank,
      });
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar las formas de pago.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleFinish}
      className="mx-auto max-w-3xl rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 space-y-6"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#E8590C]">
          Paso 4 de 4 · Último paso
        </p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
          ¿Cómo te van a pagar tus clientes?
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          Vos cobrás el 100% directo al cliente, sin retenciones ni intermediarios.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Payment Method Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            key: 'cash' as const,
            title: 'Efectivo',
            desc: 'El cliente avisa con cuánto paga para llevar vuelto.',
            icon: Banknote,
          },
          {
            key: 'transfer' as const,
            title: 'Transferencia',
            desc: 'Mostramos tu alias/cuenta y sube el comprobante.',
            icon: Building2,
          },
          {
            key: 'pos' as const,
            title: 'Tarjeta / POS',
            desc: 'El repartidor lleva tu maquinita POS contra entrega.',
            icon: CreditCard,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = payments[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleMethod(item.key)}
              className={`flex min-h-[120px] flex-col justify-between rounded-2xl border-2 p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[#E8590C] bg-orange-50/40'
                  : 'border-neutral-200 bg-white hover:border-neutral-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`h-5 w-5 ${active ? 'text-[#E8590C]' : 'text-neutral-400'}`} />
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                    active
                      ? 'border-[#E8590C] bg-[#E8590C] text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-extrabold text-neutral-950">{item.title}</p>
                <p className="mt-1 text-xs leading-snug text-neutral-500">{item.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bank Transfer Details when Transfer is Active */}
      {payments.transfer && (
        <div className="space-y-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-5">
          <div>
            <h3 className="font-display text-sm font-extrabold text-neutral-950">
              Datos para transferencia bancaria / SIPAP / Alias
            </h3>
            <p className="text-xs text-neutral-500">
              Tus clientes van a ver estos datos al elegir Transferencia en el checkout (podés
              completarlos o editarlos después en Ajustes).
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bank-name">Banco / Financiera / Billetera</Label>
              <Input
                id="bank-name"
                value={bank.bankName}
                onChange={(e) => setBank((b) => ({ ...b, bankName: e.target.value }))}
                placeholder="Ej. Banco Itaú, ueno bank, Continental"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bank-alias">Alias SIPAP</Label>
              <Input
                id="bank-alias"
                value={bank.alias}
                onChange={(e) => setBank((b) => ({ ...b, alias: e.target.value }))}
                placeholder="Ej. milocal.py o 0981234567"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bank-holder">Titular de la cuenta</Label>
              <Input
                id="bank-holder"
                value={bank.accountHolder}
                onChange={(e) => setBank((b) => ({ ...b, accountHolder: e.target.value }))}
                placeholder="Nombre o razón social"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bank-number">Número de cuenta</Label>
              <Input
                id="bank-number"
                value={bank.accountNumber}
                onChange={(e) => setBank((b) => ({ ...b, accountNumber: e.target.value }))}
                placeholder="Ej. 720-123456-7"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bank-doc">CI o RUC del titular</Label>
              <Input
                id="bank-doc"
                value={bank.documentId}
                onChange={(e) => setBank((b) => ({ ...b, documentId: e.target.value }))}
                placeholder="Ej. RUC 80012345-6 o CI 4.123.456"
              />
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-col-reverse gap-3 border-t border-neutral-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" onClick={onBack} className="min-h-[48px]">
          <ArrowLeft className="h-4 w-4" />
          <span>Volver</span>
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={saving}
          className="min-h-[48px] bg-[#E8590C] text-white hover:bg-[#C94A07]"
        >
          <Rocket className="h-4 w-4" />
          <span>{saving ? 'Publicando tu menú...' : 'Finalizar y poner mi menú online'}</span>
        </Button>
      </div>
    </form>
  );
};
