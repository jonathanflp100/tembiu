import React from 'react';
import type { Order, Restaurant } from '../../types';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDateTime, formatAsuncionTime } from '../../lib/datetime';
import { formatPhonePY } from '../../lib/phone';

export type ThermalTicketType = 'kitchen' | 'delivery';

interface ThermalTicketProps {
  order: Order | null;
  restaurant: Restaurant | null;
  type: ThermalTicketType;
  paperWidth: '58mm' | '80mm';
}

export const ThermalTicket: React.FC<ThermalTicketProps> = ({
  order,
  restaurant,
  type,
  paperWidth,
}) => {
  if (!order || !restaurant) return null;

  const widthClass = paperWidth === '58mm' ? 'thermal-print-58mm' : 'thermal-print-80mm';

  const fulfillmentLabel =
    order.fulfillmentType === 'delivery'
      ? 'DELIVERY'
      : order.fulfillmentType === 'pickup'
      ? 'RETIRO EN LOCAL'
      : `MESA ${order.tableNumber || ''}`;

  return (
    <div className={`thermal-print-root ${widthClass}`} aria-hidden="true">
      {type === 'kitchen' ? (
        /* === VIA COCINA: LETRA GRANDE, SIN PRECIOS === */
        <div className="space-y-2 text-black">
          <div className="text-center border-b-2 border-dashed border-black pb-2">
            <div className="text-xs font-bold uppercase">*** COMANDA COCINA ***</div>
            <div className="text-2xl font-black tracking-tight mt-1">{order.orderNumber}</div>
            <div className="text-sm font-bold uppercase mt-0.5">{fulfillmentLabel}</div>
            <div className="text-xs mt-0.5">
              {formatAsuncionDateTime(order.createdAt)}
              {order.isScheduled && order.scheduledFor
                ? ` · PROG: ${formatAsuncionTime(order.scheduledFor)} hs`
                : ''}
            </div>
          </div>

          <div className="divide-y divide-dashed divide-black">
            {order.items.map((item) => (
              <div key={item.id} className="py-2">
                <div className="text-lg font-black leading-tight">
                  {item.quantity}x {item.name_snapshot}
                </div>
                {item.options.length > 0 && (
                  <div className="mt-1 pl-2 text-sm font-bold leading-snug">
                    {item.options.map((opt) => (
                      <div key={`${opt.optionGroupId}_${opt.optionId}`}>
                        + {opt.quantity > 1 ? `${opt.quantity}x ` : ''}
                        {opt.name}
                      </div>
                    ))}
                  </div>
                )}
                {item.note && (
                  <div className="mt-1.5 border-2 border-black p-1 text-base font-black uppercase leading-tight">
                    OBS: {item.note}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t-2 border-dashed border-black pt-2 text-center text-xs font-bold">
            Cliente: {order.customerName}
          </div>
        </div>
      ) : (
        /* === VIA ENTREGA: CLIENTE, DIRECCION, REFERENCIA, TOTAL, PAGO Y VUELTO === */
        <div className="space-y-2 text-black">
          <div className="text-center border-b border-dashed border-black pb-2">
            <div className="text-base font-black uppercase">{restaurant.name}</div>
            <div className="text-xs">{restaurant.address}</div>
            <div className="text-lg font-black mt-1">
              PEDIDO {order.orderNumber} · {fulfillmentLabel}
            </div>
            <div className="text-xs">
              {formatAsuncionDateTime(order.createdAt)}
              {order.isScheduled && order.scheduledFor
                ? ` · PROG ${formatAsuncionTime(order.scheduledFor)} hs`
                : ''}
            </div>
          </div>

          <div className="border-b border-dashed border-black pb-2 space-y-0.5">
            <div className="font-bold">Cliente: {order.customerName}</div>
            <div>Tel: {formatPhonePY(order.customerPhone)}</div>
            {order.fulfillmentType === 'delivery' && order.deliveryAddress && (
              <>
                <div className="font-bold mt-1">
                  Dir: {order.deliveryAddress.street} {order.deliveryAddress.number}
                </div>
                <div>Barrio: {order.deliveryAddress.neighborhood} ({order.deliveryAddress.zoneName})</div>
                <div className="font-bold">Ref: {order.deliveryAddress.reference}</div>
              </>
            )}
            {order.invoiceRuc && (
              <div className="pt-1">
                Factura RUC: {order.invoiceRuc}
                {order.invoiceBusinessName ? ` · ${order.invoiceBusinessName}` : ''}
              </div>
            )}
          </div>

          <div className="border-b border-dashed border-black pb-2 space-y-1">
            {order.items.map((item) => (
              <div key={item.id}>
                <div className="flex justify-between gap-2 font-bold">
                  <span>
                    {item.quantity}x {item.name_snapshot}
                  </span>
                  <span>{formatGs(item.line_total)}</span>
                </div>
                {item.options.length > 0 && (
                  <div className="pl-2 text-[10px]">
                    {item.options
                      .map((o) => `${o.quantity > 1 ? `${o.quantity}x ` : ''}${o.name}`)
                      .join(', ')}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-b border-dashed border-black pb-2 space-y-0.5">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>{formatGs(order.subtotalGs)}</span>
            </div>
            {order.discountGs > 0 && (
              <div className="flex justify-between">
                <span>Descuento:</span>
                <span>-{formatGs(order.discountGs)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Envío:</span>
              <span>{order.deliveryFeeGs > 0 ? formatGs(order.deliveryFeeGs) : 'Gratis'}</span>
            </div>
            <div className="flex justify-between text-base font-black pt-1">
              <span>TOTAL:</span>
              <span>{formatGs(order.totalGs)}</span>
            </div>
          </div>

          <div className="space-y-0.5 font-bold">
            <div>
              Pago:{' '}
              {order.paymentMethod === 'cash'
                ? 'EFECTIVO'
                : order.paymentMethod === 'transfer'
                ? `TRANSFERENCIA (${order.paymentVerificationStatus === 'verified' ? 'VERIFICADO' : 'A VERIFICAR'})`
                : 'POS EN ENTREGA'}
            </div>
            {order.paymentMethod === 'cash' && order.cashPayWithGs && (
              <>
                <div>Paga con: {formatGs(order.cashPayWithGs)}</div>
                <div className="text-sm font-black">
                  VUELTO: {formatGs(order.cashChangeGs || 0)}
                </div>
              </>
            )}
          </div>

          <div className="pt-2 text-center text-[10px]">
            Gracias por tu pedido · Tembiú
          </div>
        </div>
      )}
    </div>
  );
};
