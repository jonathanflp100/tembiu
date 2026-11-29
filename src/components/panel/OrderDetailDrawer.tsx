import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  MapPin,
  ExternalLink,
  Printer,
  MessageCircle,
  Edit3,
  Plus,
  Minus,
  Trash2,
  Truck,
  FileText,
  History,
  Save,
} from 'lucide-react';
import type { Driver, Order, OrderItem, OrderStatus, PanelUser, Product, Restaurant } from '../../types';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../ui/sheet';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDateTime, formatAsuncionTime } from '../../lib/datetime';
import { buildWhatsAppUrl, formatPhonePY } from '../../lib/phone';
import {
  acceptOrderWithEta,
  assignOrderDriver,
  editOrderBeforeDispatch,
  getAllowedNextStatuses,
  ORDER_STATUS_LABELS,
  setOrderPaymentVerification,
  updateOrderStatus,
} from '../../services/orderService';
import { getEffectiveProductPrice } from '../../lib/pricing';
import { generateId } from '../../lib/utils';
import { useTembiuStore } from '../../store/useTembiuStore';
import type { ThermalTicketType } from './ThermalTicket';

interface OrderDetailDrawerProps {
  order: Order | null;
  restaurant: Restaurant;
  drivers: Driver[];
  products: Product[];
  panelUser: PanelUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPrint: (order: Order, type: ThermalTicketType) => void;
}

const CANCEL_PRESETS = [
  'Cliente solicitó cancelar',
  'Sin stock en cocina',
  'Demora excesiva',
  'Otro',
] as const;

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  restaurant,
  drivers,
  products,
  panelUser,
  open,
  onOpenChange,
  onPrint,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Cancel/reject UI
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelPreset, setCancelPreset] = useState<string>(CANCEL_PRESETS[0]);
  const [cancelCustom, setCancelCustom] = useState('');

  // Edit before dispatch UI
  const [isEditing, setIsEditing] = useState(false);
  const [draftItems, setDraftItems] = useState<OrderItem[]>([]);
  const [draftAddress, setDraftAddress] = useState<Order['deliveryAddress']>(undefined);
  const [addProductId, setAddProductId] = useState('');

  useEffect(() => {
    setErrorMsg(null);
    setShowCancelBox(false);
    setIsEditing(false);
    if (order) {
      setDraftItems(order.items);
      setDraftAddress(order.deliveryAddress);
    }
  }, [order?.id, open]);

  if (!order) return null;

  const allowedNext = getAllowedNextStatuses(order);
  const forwardNext: OrderStatus | undefined = allowedNext.find(
    (s) => s !== 'rejected' && s !== 'cancelled'
  );
  const failNext: OrderStatus | undefined = allowedNext.find(
    (s) => s === 'rejected' || s === 'cancelled'
  );

  const canEdit = ['pending', 'confirmed', 'preparing', 'ready'].includes(order.status);
  const activeDrivers = drivers.filter((d) => d.isActive);
  const selectedDriver = drivers.find((d) => d.id === order.driverId);

  const mapsUrl = order.deliveryAddress
    ? `https://www.google.com/maps/search/?api=1&query=${order.deliveryAddress.lat},${order.deliveryAddress.lng}`
    : null;

  const buildDriverWhatsAppMessage = () => {
    const addr = order.deliveryAddress;
    const paymentLine =
      order.paymentMethod === 'cash'
        ? order.cashChangeGs && order.cashChangeGs > 0
          ? `Cobrar en EFECTIVO: ${formatGs(order.totalGs)} (paga con ${formatGs(order.cashPayWithGs || 0)} · llevar vuelto ${formatGs(order.cashChangeGs)})`
          : `Cobrar en EFECTIVO: ${formatGs(order.totalGs)} (monto exacto)`
        : order.paymentMethod === 'transfer'
        ? order.paymentVerificationStatus === 'verified'
          ? 'TRANSFERENCIA YA VERIFICADA (No cobrar)'
          : `TRANSFERENCIA A VERIFICAR (${formatGs(order.totalGs)})`
        : `Cobrar con POS: ${formatGs(order.totalGs)}`;

    return [
      `🛵 *Pedido ${order.orderNumber} - ${restaurant.name}*`,
      `Cliente: ${order.customerName} (${formatPhonePY(order.customerPhone)})`,
      addr ? `Dirección: ${addr.street} ${addr.number}, ${addr.neighborhood}` : '',
      addr?.reference ? `Referencia: ${addr.reference}` : '',
      mapsUrl ? `Mapa: ${mapsUrl}` : '',
      paymentLine,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleAdvanceStatus = async () => {
    if (!forwardNext) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await updateOrderStatus(order.id, forwardNext, {
        driverId: order.driverId,
        actor: panelUser.name,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptEta = async (eta: 20 | 30 | 45 | 60) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const updated = await acceptOrderWithEta(order.id, eta, panelUser.name);
      if (useTembiuStore.getState().printerSettings.autoPrintOnAccept) {
        onPrint(updated, 'kitchen');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo aceptar.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmFail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failNext) return;
    const reason = cancelPreset === 'Otro' ? cancelCustom.trim() : cancelPreset;
    if (!reason) {
      setErrorMsg('Indicá un motivo obligatorio.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await updateOrderStatus(order.id, failNext, {
        reason,
        actor: panelUser.name,
      });
      setShowCancelBox(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo completar la acción.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await editOrderBeforeDispatch({
        orderId: order.id,
        items: draftItems,
        deliveryAddress: draftAddress,
        actor: panelUser.name,
        summary: `Editó ítems/datos del pedido (${draftItems.reduce((s, i) => s + i.quantity, 0)} unidades)`,
      });
      setIsEditing(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al guardar los cambios.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDraftProduct = () => {
    const prod = products.find((p) => p.id === addProductId);
    if (!prod) return;
    const unitPrice = getEffectiveProductPrice(prod);
    setDraftItems((prev) => [
      ...prev,
      {
        id: generateId('oi'),
        productId: prod.id,
        name_snapshot: prod.name,
        unit_price: unitPrice,
        options: [],
        options_unit_total: 0,
        quantity: 1,
        line_total: unitPrice,
        emoji: prod.emoji,
      },
    ]);
    setAddProductId('');
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="p-0 overflow-hidden md:max-w-xl">
        {/* Header */}
        <div className="shrink-0 border-b border-neutral-200 px-5 py-4 pr-14">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle className="font-mono text-xl font-extrabold text-neutral-950 tabular-nums">
              {order.orderNumber}
            </SheetTitle>
            <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-xs font-bold text-neutral-800">
              {ORDER_STATUS_LABELS[order.status]}
            </span>
            {order.isScheduled && order.scheduledFor && (
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 tabular-nums">
                Programado {formatAsuncionTime(order.scheduledFor)} hs
              </span>
            )}
          </div>
          <SheetDescription className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
            <span>{order.customerName}</span>
            <span>·</span>
            <span>{formatPhonePY(order.customerPhone)}</span>
            <span>·</span>
            <span>{formatAsuncionDateTime(order.createdAt)}</span>
          </SheetDescription>

          {/* Quick Utility Row: Print & Live Tracking Link */}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPrint(order, 'kitchen')}
            >
              <Printer className="h-4 w-4" />
              <span>Imprimir cocina</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPrint(order, 'delivery')}
            >
              <Printer className="h-4 w-4" />
              <span>Imprimir entrega</span>
            </Button>
            <a
              href={`/pedido/${order.trackingToken}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-200 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Link cliente</span>
            </a>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Items Section (+ Edit before dispatch) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-neutral-950">Productos del pedido</h3>
              {canEdit && !isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftItems(order.items);
                    setDraftAddress(order.deliveryAddress);
                    setIsEditing(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#E8590C] hover:bg-orange-50 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Editar antes de salir</span>
                </button>
              )}
            </div>

            {!isEditing ? (
              <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200/80 bg-neutral-50/50 px-4">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-bold text-neutral-950">
                        <span className="tabular-nums">{item.quantity}x</span> {item.name_snapshot}
                      </p>
                      <span className="shrink-0 text-sm font-bold text-neutral-900 tabular-nums">
                        {formatGs(item.line_total)}
                      </span>
                    </div>

                    {item.options.length > 0 && (
                      <ul className="pl-4 text-xs text-neutral-600 space-y-0.5">
                        {item.options.map((opt) => (
                          <li key={`${opt.optionGroupId}_${opt.optionId}`}>
                            + {opt.quantity > 1 ? `${opt.quantity}x ` : ''}
                            {opt.name}
                            {opt.priceGs > 0 ? ` (${formatGs(opt.priceGs)})` : ''}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Highlighted yellow observation */}
                    {item.note && (
                      <div className="mt-1.5 rounded-lg border border-amber-300 bg-amber-200/90 px-2.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-950">
                        {item.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              /* Edit Before Dispatch Form */
              <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-3">
                <p className="text-xs font-bold text-orange-900">
                  Editando pedido (quedará registrado a nombre de {panelUser.name})
                </p>

                <div className="space-y-2">
                  {draftItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-neutral-200 bg-white p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-neutral-900">
                          {item.name_snapshot}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) =>
                                prev.map((i) =>
                                  i.id === item.id
                                    ? { ...i, quantity: Math.max(1, i.quantity - 1) }
                                    : i
                                )
                              )
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) =>
                                prev.map((i) =>
                                  i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
                                )
                              )
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) => prev.filter((i) => i.id !== item.id))
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <Input
                        value={item.note || ''}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((i) =>
                              i.id === item.id ? { ...i, note: e.target.value.slice(0, 140) } : i
                            )
                          )
                        }
                        placeholder="Observación (ej: sin cebolla)"
                        className="text-xs"
                      />
                    </div>
                  ))}
                </div>

                {/* Add item quick selector */}
                <div className="flex gap-2">
                  <select
                    value={addProductId}
                    onChange={(e) => setAddProductId(e.target.value)}
                    className="min-h-[44px] flex-1 rounded-xl border border-neutral-200 bg-white px-3 text-xs"
                  >
                    <option value="">+ Agregar otro producto...</option>
                    {products
                      .filter((p) => p.isActive && !p.isSoldOut && p.priceGs > 0)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatGs(getEffectiveProductPrice(p))})
                        </option>
                      ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={!addProductId}
                    onClick={handleAddDraftProduct}
                  >
                    Sumar
                  </Button>
                </div>

                {draftAddress && (
                  <div className="space-y-2 pt-2 border-t border-orange-200/60">
                    <p className="text-xs font-bold text-neutral-800">Editar referencia / dirección</p>
                    <Input
                      value={draftAddress.reference}
                      onChange={(e) =>
                        setDraftAddress({ ...draftAddress, reference: e.target.value })
                      }
                      placeholder="Referencia"
                      className="text-xs"
                    />
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy || draftItems.length === 0}
                    onClick={handleSaveEdit}
                  >
                    <Save className="h-4 w-4" />
                    <span>Guardar cambios</span>
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* Address + Reference + Abrir en Maps */}
          {order.fulfillmentType === 'delivery' && order.deliveryAddress && (
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 text-sm">
                  <p className="flex items-center gap-1.5 font-bold text-neutral-950">
                    <MapPin className="h-4 w-4 text-[#E8590C]" />
                    <span>
                      {order.deliveryAddress.street} {order.deliveryAddress.number}
                    </span>
                  </p>
                  <p className="text-xs text-neutral-600">
                    Barrio {order.deliveryAddress.neighborhood} · Zona{' '}
                    <strong>{order.deliveryAddress.zoneName}</strong>
                  </p>
                  <p className="text-xs font-medium text-neutral-800">
                    Referencia: {order.deliveryAddress.reference}
                  </p>
                </div>

                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Abrir en Maps</span>
                  </a>
                )}
              </div>
            </section>
          )}

          {/* Totals, Payment & Transfer Verification */}
          <section className="rounded-2xl border border-neutral-200/80 bg-white p-4 space-y-3 text-sm tabular-nums">
            <div className="space-y-1">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span>{formatGs(order.subtotalGs)}</span>
              </div>
              {order.discountGs > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Descuento {order.couponCode ? `(${order.couponCode})` : ''}</span>
                  <span>-{formatGs(order.discountGs)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Envío</span>
                <span>{order.deliveryFeeGs > 0 ? formatGs(order.deliveryFeeGs) : 'Gratis'}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-100 pt-2 text-base font-extrabold text-neutral-950">
                <span>Total</span>
                <span>{formatGs(order.totalGs)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-neutral-50 p-3 text-xs space-y-2">
              <p className="font-bold text-neutral-900">
                Pago:{' '}
                {order.paymentMethod === 'cash'
                  ? order.cashPayWithGs
                    ? `Efectivo · paga con ${formatGs(order.cashPayWithGs)} · vuelto ${formatGs(order.cashChangeGs || 0)}`
                    : 'Efectivo (monto exacto)'
                  : order.paymentMethod === 'transfer'
                  ? 'Transferencia bancaria'
                  : 'POS en la entrega'}
              </p>

              {order.paymentMethod === 'transfer' && (
                <div className="space-y-2 pt-1">
                  {order.transferReceiptUrl ? (
                    <a
                      href={order.transferReceiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-neutral-200 bg-white"
                    >
                      <img
                        src={order.transferReceiptUrl}
                        alt="Comprobante de transferencia"
                        referrerPolicy="no-referrer"
                        className="max-h-44 w-full object-contain"
                      />
                    </a>
                  ) : (
                    <p className="text-neutral-500">
                      El cliente no adjuntó foto de comprobante (verificá en tu banco).
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOrderPaymentVerification(order.id, 'verified', panelUser.name)
                      }
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        order.paymentVerificationStatus === 'verified'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Pago verificado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setOrderPaymentVerification(order.id, 'not_received', panelUser.name)
                      }
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        order.paymentVerificationStatus === 'not_received'
                          ? 'border-red-600 bg-red-600 text-white'
                          : 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                      }`}
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Pago no recibido</span>
                    </button>
                  </div>
                </div>
              )}

              {order.invoiceRuc && (
                <p className="flex items-center gap-1.5 pt-1 text-neutral-700">
                  <FileText className="h-3.5 w-3.5 text-neutral-400" />
                  <span>
                    Factura: <strong>RUC {order.invoiceRuc}</strong>
                    {order.invoiceBusinessName ? ` · ${order.invoiceBusinessName}` : ''}
                  </span>
                </p>
              )}
            </div>
          </section>

          {/* Driver Assignment & WhatsApp Dispatch */}
          {order.fulfillmentType === 'delivery' &&
            !['rejected', 'cancelled'].includes(order.status) && (
              <section className="rounded-2xl border border-neutral-200/80 bg-white p-4 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-neutral-950">
                  <Truck className="h-4 w-4 text-[#E8590C]" />
                  <span>Repartidor</span>
                </h3>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={order.driverId || ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        assignOrderDriver(order.id, e.target.value, panelUser.name);
                      }
                    }}
                    className="min-h-[44px] flex-1 rounded-xl border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-900"
                  >
                    <option value="">Elegí un repartidor...</option>
                    {activeDrivers.map((drv) => (
                      <option key={drv.id} value={drv.id}>
                        {drv.name} ({formatPhonePY(drv.phone)})
                      </option>
                    ))}
                  </select>

                  {selectedDriver ? (
                    <Button asChild variant="whatsapp">
                      <a
                        href={buildWhatsAppUrl(selectedDriver.phone, buildDriverWhatsAppMessage())}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Enviar al repartidor</span>
                      </a>
                    </Button>
                  ) : (
                    <Button type="button" variant="whatsapp" disabled>
                      <MessageCircle className="h-4 w-4" />
                      <span>Enviar al repartidor</span>
                    </Button>
                  )}
                </div>
              </section>
            )}

          {/* Cancel / Reject with mandatory reason */}
          {failNext && (
            <section className="space-y-2">
              {!showCancelBox ? (
                <button
                  type="button"
                  onClick={() => setShowCancelBox(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-bold text-red-600 hover:underline cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  <span>
                    {failNext === 'rejected' ? 'Rechazar pedido' : 'Cancelar pedido con motivo'}
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={handleConfirmFail}
                  className="rounded-2xl border border-red-200 bg-red-50/60 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-red-900">
                    Indicá el motivo para {failNext === 'rejected' ? 'rechazar' : 'cancelar'}:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CANCEL_PRESETS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setCancelPreset(p)}
                        className={`min-h-[40px] rounded-lg border px-2 text-xs font-semibold cursor-pointer ${
                          cancelPreset === p
                            ? 'border-red-600 bg-white text-red-700'
                            : 'border-red-200/60 bg-white/70 text-neutral-700'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  {cancelPreset === 'Otro' && (
                    <Input
                      required
                      value={cancelCustom}
                      onChange={(e) => setCancelCustom(e.target.value)}
                      placeholder="Escribí el motivo..."
                    />
                  )}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCancelBox(false)}
                    >
                      Volver
                    </Button>
                    <Button type="submit" variant="destructive" size="sm" disabled={busy}>
                      Confirmar {failNext === 'rejected' ? 'rechazo' : 'cancelación'}
                    </Button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Audit Trail: Status History & Edit History */}
          <section className="rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-neutral-700">
              <History className="h-3.5 w-3.5" />
              <span>Historial de cambios</span>
            </h3>
            <ul className="space-y-1 text-xs text-neutral-600">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="flex items-baseline justify-between gap-2">
                  <span>
                    <strong>{ORDER_STATUS_LABELS[h.status]}</strong>
                    {h.actor ? ` · ${h.actor}` : ''}
                    {h.reason ? ` (${h.reason})` : ''}
                  </span>
                  <span className="shrink-0 tabular-nums text-neutral-400">
                    {formatAsuncionTime(h.timestamp)}
                  </span>
                </li>
              ))}
              {order.editHistory?.map((ed) => (
                <li key={ed.id} className="flex items-baseline justify-between gap-2 text-orange-800">
                  <span>
                    <strong>{ed.actor}:</strong> {ed.summary}
                  </span>
                  <span className="shrink-0 tabular-nums text-orange-500">
                    {formatAsuncionTime(ed.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Sticky Bottom Status Action */}
        {(order.status === 'pending' || forwardNext) && (
          <div className="shrink-0 border-t border-neutral-200 bg-white px-5 py-4 pb-safe">
            {order.status === 'pending' ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-neutral-700">
                  Aceptar pedido con tiempo estimado:
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {([20, 30, 45, 60] as const).map((min) => (
                    <Button
                      key={min}
                      type="button"
                      disabled={busy}
                      onClick={() => handleAcceptEta(min)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white tabular-nums"
                    >
                      {min} min
                    </Button>
                  ))}
                </div>
              </div>
            ) : forwardNext ? (
              <Button
                type="button"
                size="lg"
                disabled={busy}
                onClick={handleAdvanceStatus}
                className="w-full bg-[#E8590C] hover:bg-[#C94A07] text-white justify-between"
              >
                <span>Avanzar a “{ORDER_STATUS_LABELS[forwardNext]}”</span>
                <ArrowRight className="h-5 w-5" />
              </Button>
            ) : null}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
