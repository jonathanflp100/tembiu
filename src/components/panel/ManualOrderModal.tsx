import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Minus, Trash2, Search, PhoneCall } from 'lucide-react';
import type {
  CartItem,
  FulfillmentType,
  Order,
  PanelUser,
  PaymentMethod,
  Product,
  Restaurant,
} from '../../types';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '../ui/sheet';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { cleanPhonePY, formatPhonePY, isValidPhonePY } from '../../lib/phone';
import { formatGs, formatGsDigits, parseGsInput } from '../../lib/currency';
import { buildOrderItemsFromCatalog, getEffectiveProductPrice } from '../../lib/pricing';
import { generateId } from '../../lib/utils';
import { createManualOrder, findCustomerByPhone } from '../../services';

interface ManualOrderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restaurant: Restaurant;
  products: Product[];
  panelUser: PanelUser;
  onOrderCreated: (order: Order) => void;
}

export const ManualOrderModal: React.FC<ManualOrderModalProps> = ({
  open,
  onOpenChange,
  restaurant,
  products,
  panelUser,
  onOrderCreated,
}) => {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [matchedBadge, setMatchedBadge] = useState<string | null>(null);
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('delivery');
  const [tableNumber, setTableNumber] = useState('');
  const [zoneId, setZoneId] = useState(restaurant.deliveryZones[0]?.id || '');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [reference, setReference] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashPayWithRaw, setCashPayWithRaw] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [items, setItems] = useState<CartItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Reset when opened
  useEffect(() => {
    if (open) {
      setPhone('');
      setName('');
      setMatchedBadge(null);
      setFulfillmentType('delivery');
      setTableNumber('');
      setZoneId(restaurant.deliveryZones[0]?.id || '');
      setStreet('');
      setNumber('');
      setNeighborhood('');
      setReference('');
      setPaymentMethod('cash');
      setCashPayWithRaw('');
      setProductQuery('');
      setItems([]);
      setErrorMsg(null);
    }
  }, [open, restaurant.deliveryZones]);

  // Customer phone auto-lookup
  useEffect(() => {
    const cleaned = cleanPhonePY(phone);
    if (!isValidPhonePY(cleaned)) {
      setMatchedBadge(null);
      return;
    }
    let cancelled = false;
    findCustomerByPhone(restaurant.id, cleaned).then((cust) => {
      if (cancelled) return;
      if (cust) {
        setMatchedBadge(`Cliente encontrado (${cust.totalOrders} pedidos previos)`);
        setName(cust.name);
        if (cust.savedAddresses.length > 0) {
          const a = cust.savedAddresses[0];
          setStreet(a.street);
          setNumber(a.number);
          setNeighborhood(a.neighborhood);
          setReference(a.reference);
        }
      } else {
        setMatchedBadge('Cliente nuevo');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [phone, restaurant.id]);

  const availableProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products
      .filter((p) => p.isActive && !p.isSoldOut && p.priceGs > 0)
      .filter((p) => !q || p.name.toLowerCase().includes(q));
  }, [products, productQuery]);

  const { items: resolvedItems, subtotalGs } = useMemo(
    () => buildOrderItemsFromCatalog(items, products),
    [items, products]
  );

  const selectedZone = restaurant.deliveryZones.find((z) => z.id === zoneId);
  const deliveryFeeGs = fulfillmentType === 'delivery' ? selectedZone?.feeGs || 0 : 0;
  const totalGs = subtotalGs + deliveryFeeGs;
  const cashPayWithGs = parseGsInput(cashPayWithRaw);
  const vueltoGs = cashPayWithGs > totalGs ? cashPayWithGs - totalGs : 0;

  const handleQuickAdd = (product: Product) => {
    // Auto-select first required option if any so manual entry stays super fast
    const defaultOptions: CartItem['selectedOptions'] = [];
    for (const g of product.optionGroups) {
      if (g.required && g.options.length > 0) {
        for (let i = 0; i < Math.min(g.minSelect, g.options.length); i++) {
          defaultOptions.push({
            optionGroupId: g.id,
            optionId: g.options[i].id,
            quantity: 1,
          });
        }
      }
    }

    setItems((prev) => [
      ...prev,
      {
        cartItemId: generateId('ci'),
        productId: product.id,
        quantity: 1,
        selectedOptions: defaultOptions,
        note: '',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await createManualOrder({
        restaurantId: restaurant.id,
        items,
        customerName: name,
        customerPhone: phone,
        fulfillmentType,
        tableNumber: fulfillmentType === 'dine_in' ? tableNumber : undefined,
        deliveryAddress:
          fulfillmentType === 'delivery'
            ? {
                street,
                number,
                neighborhood,
                reference,
                zoneId,
              }
            : undefined,
        paymentMethod,
        cashPayWithGs: paymentMethod === 'cash' && cashPayWithGs > 0 ? cashPayWithGs : undefined,
        actor: panelUser.name,
      });
      onOrderCreated(created);
      onOpenChange(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al crear el pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="p-0 overflow-hidden md:max-w-xl">
        <div className="shrink-0 border-b border-neutral-200 px-5 py-4 pr-14">
          <SheetTitle className="flex items-center gap-2 font-display text-lg font-extrabold text-neutral-950">
            <PhoneCall className="h-5 w-5 text-[#E8590C]" />
            <span>Nuevo pedido manual</span>
          </SheetTitle>
          <SheetDescription className="text-xs text-neutral-500">
            Cargá pedidos por teléfono o mostrador. Ingresa directo a En preparación.
          </SheetDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
                {errorMsg}
              </div>
            )}

            {/* 1. Customer Phone Lookup */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="man-phone">WhatsApp del cliente *</Label>
                <Input
                  id="man-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(formatPhonePY(e.target.value))}
                  placeholder="0981 123 456"
                />
                {matchedBadge && (
                  <p className="text-[11px] font-semibold text-emerald-700">{matchedBadge}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="man-name">Nombre *</Label>
                <Input
                  id="man-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre del cliente"
                />
              </div>
            </div>

            {/* 2. Modalidad */}
            <div className="space-y-2">
              <Label>Modalidad</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'delivery', label: 'Delivery' },
                    { id: 'pickup', label: 'Mostrador' },
                    { id: 'dine_in', label: 'Mesa' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFulfillmentType(m.id)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      fulfillmentType === m.id
                        ? 'border-[#E8590C] bg-orange-50 text-[#E8590C]'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {fulfillmentType === 'dine_in' && (
                <Input
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="Número de mesa (ej: 4)"
                  required
                />
              )}

              {fulfillmentType === 'delivery' && (
                <div className="space-y-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold"
                  >
                    {restaurant.deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        Zona {z.name} · Envío {formatGs(z.feeGs)}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      className="col-span-2 text-xs"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Calle *"
                      required
                    />
                    <Input
                      className="text-xs"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                      placeholder="Nro."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      className="text-xs"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Barrio *"
                      required
                    />
                    <Input
                      className="text-xs"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Referencia *"
                      required
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 3. Product Picker */}
            <div className="space-y-2.5">
              <Label>Agregar productos</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Buscá producto para agregar..."
                  className="pl-9 text-xs"
                />
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
                {availableProducts.slice(0, 10).map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleQuickAdd(prod)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-neutral-50 cursor-pointer"
                  >
                    <span className="font-semibold text-neutral-900 truncate">
                      {prod.emoji} {prod.name}
                    </span>
                    <span className="shrink-0 font-bold text-[#E8590C] tabular-nums">
                      + {formatGs(getEffectiveProductPrice(prod))}
                    </span>
                  </button>
                ))}
              </div>

              {/* Selected Items */}
              {resolvedItems.length > 0 && (
                <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                  {resolvedItems.map((ri, idx) => (
                    <div key={ri.id} className="space-y-1.5 border-b border-neutral-200/60 pb-2 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-neutral-900 truncate">
                          {ri.name_snapshot}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, quantity: Math.max(1, it.quantity - 1) } : it
                                )
                              )
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold tabular-nums">
                            {ri.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setItems((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, quantity: it.quantity + 1 } : it
                                )
                              )
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={items[idx]?.note || ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, note: e.target.value.slice(0, 140) } : it
                            )
                          )
                        }
                        placeholder="Aclaración (ej: sin cebolla)"
                        className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Payment */}
            <div className="space-y-2">
              <Label>Forma de pago</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'cash', label: 'Efectivo' },
                    { id: 'transfer', label: 'Transferencia' },
                    { id: 'pos', label: 'POS' },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'border-[#E8590C] bg-orange-50 text-[#E8590C]'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>

              {paymentMethod === 'cash' && (
                <div className="space-y-1">
                  <Input
                    inputMode="numeric"
                    value={cashPayWithRaw}
                    onChange={(e) =>
                      setCashPayWithRaw(formatGsDigits(parseGsInput(e.target.value)))
                    }
                    placeholder="¿Con cuánto paga? (opcional, ej: 100.000)"
                    className="text-xs tabular-nums"
                  />
                  {vueltoGs > 0 && (
                    <p className="text-xs font-bold text-emerald-700 tabular-nums">
                      Vuelto: {formatGs(vueltoGs)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Submit Footer */}
          <div className="shrink-0 border-t border-neutral-200 bg-white px-5 py-4 pb-safe">
            <Button
              type="submit"
              size="lg"
              disabled={submitting || items.length === 0}
              className="w-full bg-[#E8590C] hover:bg-[#C94A07] text-white justify-between tabular-nums"
            >
              <span>{submitting ? 'Guardando...' : 'Crear pedido manual'}</span>
              <span>{formatGs(totalGs)}</span>
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
