import React, { useEffect, useState } from 'react';
import {
  Banknote,
  Landmark,
  CreditCard,
  Check,
  Copy,
  Download,
  QrCode,
  UserPlus,
  Trash2,
  Globe,
  Printer,
  Share2,
} from 'lucide-react';
import type { PanelUser, PanelUserRole, Restaurant } from '../../../types';
import { useTembiuStore } from '../../../store/useTembiuStore';
import {
  invitePanelUser,
  MAX_PANEL_USERS_PER_RESTAURANT,
  removePanelUser,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  updatePanelUserRole,
  updateRestaurantSettings,
} from '../../../services';
import {
  generateMenuQrPdf,
  generateQrDataUrl,
  generateTableQrPdf,
} from '../../../lib/qrPdf';
import { formatPhonePY } from '../../../lib/phone';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';

// === 1. PAYMENTS SECTION ===
export const PaymentsSettingsSection: React.FC<{
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}> = ({ restaurant, onSaved }) => {
  const [cash, setCash] = useState(restaurant.acceptedPayments?.cash ?? true);
  const [transfer, setTransfer] = useState(restaurant.acceptedPayments?.transfer ?? true);
  const [pos, setPos] = useState(restaurant.acceptedPayments?.pos ?? true);
  const [bank, setBank] = useState(restaurant.bankTransferInfo);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cash && !transfer && !pos) {
      setError('Tenés que dejar al menos un medio de pago habilitado.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        acceptedPayments: { cash, transfer, pos },
        bankTransferInfo: bank,
      });
      onSaved('Medios de pago y datos de transferencia guardados.');
    } finally {
      setSaving(false);
    }
  };

  const methods = [
    {
      key: 'cash',
      label: 'Efectivo (con vuelto)',
      icon: Banknote,
      active: cash,
      toggle: () => setCash((v) => !v),
    },
    {
      key: 'transfer',
      label: 'Transferencia bancaria',
      icon: Landmark,
      active: transfer,
      toggle: () => setTransfer((v) => !v),
    },
    {
      key: 'pos',
      label: 'POS en la entrega',
      icon: CreditCard,
      active: pos,
      toggle: () => setPos((v) => !v),
    },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Medios de pago aceptados
          </h2>
          <p className="text-xs text-neutral-500">
            Los clientes solo verán las opciones activas al confirmar su pedido.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {methods.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.key}
                type="button"
                onClick={m.toggle}
                className={`flex min-h-[60px] items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  m.active
                    ? 'border-[#E8590C] bg-[#E8590C]/5 text-neutral-950'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-500'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold">
                  <Icon className={`h-4 w-4 ${m.active ? 'text-[#E8590C]' : 'text-neutral-400'}`} />
                  {m.label}
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                    m.active
                      ? 'border-[#E8590C] bg-[#E8590C] text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {m.active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Datos para transferencia bancaria
          </h2>
          <p className="text-xs text-neutral-500">
            Se muestran en el checkout cuando el cliente elige pagar por transferencia.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="bk-name">Banco / Entidad</Label>
            <Input
              id="bk-name"
              value={bank.bankName}
              onChange={(e) => setBank({ ...bank, bankName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-holder">Titular</Label>
            <Input
              id="bk-holder"
              value={bank.accountHolder}
              onChange={(e) => setBank({ ...bank, accountHolder: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-acc">Número de cuenta</Label>
            <Input
              id="bk-acc"
              value={bank.accountNumber}
              onChange={(e) => setBank({ ...bank, accountNumber: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-alias">Alias (SIPAP)</Label>
            <Input
              id="bk-alias"
              value={bank.alias}
              onChange={(e) => setBank({ ...bank, alias: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="bk-doc">RUC o CI</Label>
            <Input
              id="bk-doc"
              value={bank.documentId}
              onChange={(e) => setBank({ ...bank, documentId: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={saving}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar pagos'}
        </Button>
      </div>
    </form>
  );
};

// === 2. ORDERS & PRINTING SECTION ===
export const OrdersSettingsSection: React.FC<{
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}> = ({ restaurant, onSaved }) => {
  const printerSettings = useTembiuStore((s) => s.printerSettings);
  const setPrinterSettings = useTembiuStore((s) => s.setPrinterSettings);

  const [autoAccept, setAutoAccept] = useState(Boolean(restaurant.autoAcceptOrders));
  const [allowScheduling, setAllowScheduling] = useState(restaurant.allowScheduling ?? true);
  const [defaultEta, setDefaultEta] = useState<20 | 30 | 45 | 60>(
    restaurant.defaultEtaMinutes ?? 30
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        autoAcceptOrders: autoAccept,
        allowScheduling,
        defaultEtaMinutes: defaultEta,
      });
      onSaved('Preferencias de pedidos e impresión guardadas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="font-display text-base font-extrabold text-neutral-950">
          Flujo de pedidos
        </h2>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setAutoAccept((v) => !v)}
            className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left cursor-pointer ${
              autoAccept ? 'border-[#E8590C] bg-[#E8590C]/5' : 'border-neutral-200 bg-white'
            }`}
          >
            <div>
              <p className="text-sm font-bold text-neutral-950">Aceptar pedidos automáticamente</p>
              <p className="text-xs text-neutral-500">
                Los pedidos nuevos pasan directo a “Confirmado” con tu tiempo estándar.
              </p>
            </div>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                autoAccept
                  ? 'border-[#E8590C] bg-[#E8590C] text-white'
                  : 'border-neutral-300 bg-white'
              }`}
            >
              {autoAccept && <Check className="h-3.5 w-3.5 stroke-[3]" />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAllowScheduling((v) => !v)}
            className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left cursor-pointer ${
              allowScheduling ? 'border-[#E8590C] bg-[#E8590C]/5' : 'border-neutral-200 bg-white'
            }`}
          >
            <div>
              <p className="text-sm font-bold text-neutral-950">Permitir pedidos programados</p>
              <p className="text-xs text-neutral-500">
                Deja que tus clientes programen entregas en franjas de 15 minutos.
              </p>
            </div>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                allowScheduling
                  ? 'border-[#E8590C] bg-[#E8590C] text-white'
                  : 'border-neutral-300 bg-white'
              }`}
            >
              {allowScheduling && <Check className="h-3.5 w-3.5 stroke-[3]" />}
            </span>
          </button>
        </div>

        <div className="space-y-2 pt-1">
          <Label>Tiempo estándar al aceptar</Label>
          <div className="grid grid-cols-4 gap-2">
            {([20, 30, 45, 60] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setDefaultEta(mins)}
                className={`min-h-[44px] rounded-xl border text-sm font-bold tabular-nums cursor-pointer ${
                  defaultEta === mins
                    ? 'border-[#E8590C] bg-[#E8590C] text-white'
                    : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Printer className="h-5 w-5 text-[#E8590C]" />
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Impresión térmica
          </h2>
        </div>

        <button
          type="button"
          onClick={() =>
            setPrinterSettings({ autoPrintOnAccept: !printerSettings.autoPrintOnAccept })
          }
          className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left cursor-pointer ${
            printerSettings.autoPrintOnAccept
              ? 'border-[#E8590C] bg-[#E8590C]/5'
              : 'border-neutral-200 bg-white'
          }`}
        >
          <div>
            <p className="text-sm font-bold text-neutral-950">Imprimir automático al aceptar</p>
            <p className="text-xs text-neutral-500">
              Abre la comanda de cocina y entrega apenas aceptás un pedido.
            </p>
          </div>
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
              printerSettings.autoPrintOnAccept
                ? 'border-[#E8590C] bg-[#E8590C] text-white'
                : 'border-neutral-300 bg-white'
            }`}
          >
            {printerSettings.autoPrintOnAccept && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
        </button>

        <div className="space-y-2">
          <Label>Ancho del rollo térmico</Label>
          <div className="grid grid-cols-2 gap-2 max-w-xs">
            {(['58mm', '80mm'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPrinterSettings({ paperWidth: w })}
                className={`min-h-[44px] rounded-xl border text-sm font-bold cursor-pointer ${
                  printerSettings.paperWidth === w
                    ? 'border-neutral-900 bg-neutral-900 text-white'
                    : 'border-neutral-200 bg-white text-neutral-700'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="lg"
          disabled={saving}
          onClick={handleSave}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar ajustes de pedidos'}
        </Button>
      </div>
    </div>
  );
};

// === 3. TABLES & QR PDF SECTION ===
export const TablesSettingsSection: React.FC<{
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}> = ({ restaurant, onSaved }) => {
  const [tableCount, setTableCount] = useState(restaurant.tableCount || 10);
  const [sampleQr, setSampleQr] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tembiu.com.py';
  const sampleUrl = `${origin}/${restaurant.slug}?mesa=1`;

  useEffect(() => {
    generateQrDataUrl(sampleUrl, 260).then(setSampleQr);
  }, [sampleUrl]);

  const handleSaveCount = async () => {
    const clean = Math.max(1, Math.min(100, Math.round(tableCount)));
    setTableCount(clean);
    await updateRestaurantSettings(restaurant.id, { tableCount: clean });
    onSaved(`Cantidad de mesas actualizada a ${clean}.`);
  };

  const handleDownloadPdf = async () => {
    setGenerating(true);
    try {
      await updateRestaurantSettings(restaurant.id, { tableCount });
      await generateTableQrPdf(restaurant, tableCount, origin);
      onSaved(`Descargamos el PDF con ${tableCount} QRs de mesa.`);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-5">
      <div>
        <h2 className="font-display text-base font-extrabold text-neutral-950">
          Mesas y QR para pedir en el salón
        </h2>
        <p className="text-xs text-neutral-500">
          Cada QR abre tu menú con la modalidad “Comer aquí · Mesa N” ya seleccionada.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tbl-count">Cantidad de mesas (1 a 100)</Label>
            <div className="flex gap-2">
              <Input
                id="tbl-count"
                type="number"
                min={1}
                max={100}
                value={tableCount}
                onChange={(e) => setTableCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-32 tabular-nums font-bold"
              />
              <Button type="button" variant="outline" onClick={handleSaveCount}>
                Guardar cantidad
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs space-y-1">
            <p className="font-bold text-neutral-800">Formato de enlaces generados:</p>
            <p className="font-mono text-neutral-600">/{restaurant.slug}?mesa=1</p>
            <p className="font-mono text-neutral-600">/{restaurant.slug}?mesa=2</p>
            <p className="font-mono text-neutral-400">... hasta Mesa {tableCount}</p>
          </div>

          <Button
            type="button"
            size="lg"
            disabled={generating}
            onClick={handleDownloadPdf}
            className="w-full sm:w-auto bg-[#E8590C] text-white hover:bg-[#d14e09]"
          >
            <Download className="h-4 w-4" />
            <span>
              {generating ? 'Generando PDF...' : `Descargar PDF (${tableCount} QRs de mesa)`}
            </span>
          </Button>
        </div>

        {/* Live QR Card Preview */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50/70 p-5 text-center">
          <div className="w-52 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div
              className="px-3 py-2.5 text-white"
              style={{ backgroundColor: restaurant.primaryColor }}
            >
              <p className="truncate text-xs font-extrabold">{restaurant.name}</p>
              <p className="text-[10px] opacity-90">Escaneá y pedí desde tu mesa</p>
            </div>
            <div className="p-3.5">
              <p className="font-display text-lg font-extrabold text-neutral-950">MESA 1</p>
              {sampleQr ? (
                <img src={sampleQr} alt="QR Mesa 1" className="mx-auto mt-1 h-32 w-32" />
              ) : (
                <div className="mx-auto mt-1 flex h-32 w-32 items-center justify-center">
                  <QrCode className="h-10 w-10 text-neutral-300" />
                </div>
              )}
              <p className="mt-1 text-[10px] text-neutral-400">/{restaurant.slug}?mesa=1</p>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-neutral-500">Vista previa de cada tarjeta (4 por hoja A4)</p>
        </div>
      </div>
    </div>
  );
};

// === 4. MARKETING MATERIAL SECTION ===
export const MarketingSettingsSection: React.FC<{
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}> = ({ restaurant, onSaved }) => {
  const [menuQr, setMenuQr] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<'a4' | 'sticker' | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tembiu.com.py';
  const publicUrl = restaurant.customDomain?.trim()
    ? `https://${restaurant.customDomain.trim().replace(/^https?:\/\//, '')}`
    : `${origin}/${restaurant.slug}`;

  useEffect(() => {
    generateQrDataUrl(publicUrl, 300).then(setMenuQr);
  }, [publicUrl]);

  const igBioText = `${restaurant.logoEmoji} ${restaurant.name} · ${restaurant.city}
📍 ${restaurant.address}
🛵 Pedí directo sin intermediarios 👇
${publicUrl}`;

  const waStatusText = `¡Ya podés hacer tu pedido directo en ${restaurant.name}! ${restaurant.logoEmoji}
Entrá a nuestro menú digital, armá tu pedido en segundos y te lo llevamos o pasás a retirar:
👉 ${publicUrl}
📲 Consultas: ${formatPhonePY(restaurant.whatsapp)}`;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownload = async (format: 'a4' | 'sticker') => {
    setDownloading(format);
    try {
      await generateMenuQrPdf(restaurant, format, origin);
      onSaved(
        format === 'a4'
          ? 'Descargamos el cartel QR tamaño A4 en PDF.'
          : 'Descargamos la plancha de adhesivos QR en PDF.'
      );
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* QR PDF Downloads */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-[#E8590C]" />
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              QR del menú listo para imprimir
            </h2>
            <p className="text-xs text-neutral-500">
              Pegalo en tu mostrador, vidriera y en cada bolsa de delivery para ahorrar comisiones.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl border border-neutral-200 bg-white p-2">
            {menuQr && <img src={menuQr} alt="QR del menú" className="h-full w-full" />}
          </div>
          <div className="flex-1 space-y-3">
            <div className="rounded-xl bg-neutral-50 px-3.5 py-2.5 text-xs font-mono text-neutral-700 break-all">
              {publicUrl}
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                disabled={downloading !== null}
                onClick={() => handleDownload('a4')}
                className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
              >
                <Download className="h-4 w-4" />
                <span>{downloading === 'a4' ? 'Generando...' : 'Descargar QR A4 (PDF)'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={downloading !== null}
                onClick={() => handleDownload('sticker')}
              >
                <Download className="h-4 w-4" />
                <span>
                  {downloading === 'sticker' ? 'Generando...' : 'Descargar adhesivos (PDF)'}
                </span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Ready-to-copy texts */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-950">
              <Share2 className="h-4 w-4 text-[#E8590C]" />
              Bio de Instagram
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => copyText('ig', igBioText)}
            >
              {copiedKey === 'ig' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === 'ig' ? 'Copiado' : 'Copiar'}</span>
            </Button>
          </div>
          <pre className="whitespace-pre-wrap rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 font-sans text-xs leading-relaxed text-neutral-800">
            {igBioText}
          </pre>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-neutral-950">
              <Share2 className="h-4 w-4 text-emerald-600" />
              Estado de WhatsApp
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => copyText('wa', waStatusText)}
            >
              {copiedKey === 'wa' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === 'wa' ? 'Copiado' : 'Copiar'}</span>
            </Button>
          </div>
          <pre className="whitespace-pre-wrap rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 font-sans text-xs leading-relaxed text-neutral-800">
            {waStatusText}
          </pre>
        </div>
      </div>
    </div>
  );
};

// === 5. USERS SECTION (OWNER ONLY, MAX 5) ===
export const UsersSettingsSection: React.FC<{
  restaurant: Restaurant;
  currentUser: PanelUser;
  onSaved: (msg: string) => void;
}> = ({ restaurant, currentUser, onSaved }) => {
  const allPanelUsers = useTembiuStore((s) => s.panelUsers);
  const users = allPanelUsers.filter((u) => u.restaurantId === restaurant.id);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<PanelUserRole>('cashier');
  const [error, setError] = useState<string | null>(null);

  const atLimit = users.length >= MAX_PANEL_USERS_PER_RESTAURANT;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await invitePanelUser({ restaurantId: restaurant.id, name, email, role });
      setName('');
      setEmail('');
      setRole('cashier');
      onSaved('Invitación creada. El usuario ya puede ingresar con contraseña inicial 123456.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos invitar al usuario.');
    }
  };

  const handleRoleChange = async (userId: string, nextRole: PanelUserRole) => {
    setError(null);
    try {
      await updatePanelUserRole(userId, nextRole);
      onSaved('Papel del usuario actualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cambiar el papel.');
    }
  };

  const handleRemove = async (userId: string) => {
    setError(null);
    try {
      await removePanelUser(userId);
      onSaved('Usuario eliminado del equipo.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos eliminar al usuario.');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Usuarios del panel
            </h2>
            <p className="text-xs text-neutral-500">
              Invitá hasta {MAX_PANEL_USERS_PER_RESTAURANT} personas y definí qué puede ver cada una.
            </p>
          </div>
          <span className="rounded-xl bg-neutral-100 px-3 py-1.5 text-xs font-bold text-neutral-800 tabular-nums">
            {users.length} / {MAX_PANEL_USERS_PER_RESTAURANT} usuarios
          </span>
        </div>

        {/* Invite Form */}
        <form
          onSubmit={handleInvite}
          className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3"
        >
          <p className="text-xs font-bold text-neutral-800">Invitar nuevo integrante</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              disabled={atLimit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre (ej: Ana Caja)"
              className="bg-white"
            />
            <Input
              type="email"
              required
              disabled={atLimit}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@donpepe.com"
              className="bg-white"
            />
            <select
              disabled={atLimit}
              value={role}
              onChange={(e) => setRole(e.target.value as PanelUserRole)}
              className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900"
            >
              {(['owner', 'manager', 'cashier', 'kitchen'] as const).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-neutral-500">{ROLE_DESCRIPTIONS[role]}</p>
            <Button
              type="submit"
              disabled={atLimit}
              className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{atLimit ? 'Límite de 5 alcanzado' : 'Invitar usuario'}</span>
            </Button>
          </div>
        </form>

        {/* Users List */}
        <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-neutral-950">
                  {u.name}{' '}
                  {u.id === currentUser.id && (
                    <span className="text-xs font-semibold text-[#E8590C]">(Vos)</span>
                  )}
                </p>
                <p className="text-xs text-neutral-500">{u.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value as PanelUserRole)}
                  className="min-h-[40px] rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-900"
                >
                  {(['owner', 'manager', 'cashier', 'kitchen'] as const).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                {u.id !== currentUser.id && (
                  <button
                    type="button"
                    onClick={() => handleRemove(u.id)}
                    aria-label={`Eliminar ${u.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// === 6. CUSTOM DOMAIN & DNS INSTRUCTIONS ===
export const DomainSettingsSection: React.FC<{
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}> = ({ restaurant, onSaved }) => {
  const [domain, setDomain] = useState(restaurant.customDomain || '');
  const [saving, setSaving] = useState(false);
  const [copiedRecord, setCopiedRecord] = useState<string | null>(null);

  const cleanDomain = domain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const isApex = cleanDomain && cleanDomain.split('.').length <= 2;

  const copyValue = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedRecord(key);
      setTimeout(() => setCopiedRecord(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, { customDomain: cleanDomain });
      onSaved(
        cleanDomain
          ? `Dominio ${cleanDomain} guardado. Configurá tus registros DNS para activarlo.`
          : 'Dominio propio removido. Seguís operando con tu enlace de Tembiú.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[#E8590C]" />
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Dominio propio
            </h2>
            <p className="text-xs text-neutral-500">
              Conectá tu propio dominio (ej: pedidos.donpepe.com.py). El restaurante compra y paga
              su dominio en NIC.py, GoDaddy o Cloudflare; el certificado SSL está incluido.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="custom-domain">Tu dominio o subdominio</Label>
          <Input
            id="custom-domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="Ej: pedidos.donpepe.com.py"
          />
          <p className="text-[11px] text-neutral-500">
            Tu enlace gratuito siempre seguirá activo: <strong>tembiu.com.py/{restaurant.slug}</strong>
          </p>
        </div>

        {/* DNS Instructions Table */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
          <p className="text-xs font-bold text-neutral-900">
            Instrucciones de configuración DNS (copiá en tu proveedor de dominio)
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="pb-2 pr-3 font-semibold">Tipo</th>
                  <th className="pb-2 pr-3 font-semibold">Host / Nombre</th>
                  <th className="pb-2 pr-3 font-semibold">Valor / Destino</th>
                  <th className="pb-2 font-semibold text-right">Copiar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 font-mono text-[11px]">
                {!isApex ? (
                  <tr>
                    <td className="py-2.5 pr-3 font-bold text-[#E8590C]">CNAME</td>
                    <td className="py-2.5 pr-3 text-neutral-800">
                      {cleanDomain ? cleanDomain.split('.')[0] : 'pedidos'}
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-800">cname.tembiu.com.py</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => copyValue('cname', 'cname.tembiu.com.py')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 font-sans text-[11px] font-semibold text-neutral-700 cursor-pointer"
                      >
                        {copiedRecord === 'cname' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedRecord === 'cname' ? 'Copiado' : 'Copiar'}
                      </button>
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td className="py-2.5 pr-3 font-bold text-[#E8590C]">A</td>
                    <td className="py-2.5 pr-3 text-neutral-800">@</td>
                    <td className="py-2.5 pr-3 text-neutral-800">76.76.21.21</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => copyValue('a', '76.76.21.21')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 font-sans text-[11px] font-semibold text-neutral-700 cursor-pointer"
                      >
                        {copiedRecord === 'a' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedRecord === 'a' ? 'Copiado' : 'Copiar'}
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-neutral-500">
            La propagación DNS suele demorar entre 15 minutos y 24 horas. El certificado HTTPS se emite automáticamente.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={saving}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar dominio'}
        </Button>
      </div>
    </form>
  );
};
