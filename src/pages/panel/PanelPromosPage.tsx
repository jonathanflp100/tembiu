import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Tag,
  Clock,
  Award,
  Check,
  Power,
} from 'lucide-react';
import type { AutoPromo, Coupon, DayOfWeek, Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDate } from '../../lib/datetime';
import { isAutoPromoActiveNow } from '../../lib/promos';
import {
  deleteAutoPromo,
  deleteCoupon,
  updateAutoPromo,
  updateCoupon,
} from '../../services/couponService';
import { updateRestaurantSettings } from '../../services/restaurantService';
import { CouponEditorModal } from '../../components/panel/promos/CouponEditorModal';
import { AutoPromoEditorModal } from '../../components/panel/promos/AutoPromoEditorModal';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Checkbox } from '../../components/ui/checkbox';

interface PanelPromosPageProps {
  restaurant: Restaurant;
  readOnly?: boolean;
}

type PromoTab = 'coupons' | 'auto_promos' | 'loyalty';

const SHORT_DAY_NAMES: Record<DayOfWeek, string> = {
  0: 'Dom',
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
};

export const PanelPromosPage: React.FC<PanelPromosPageProps> = ({
  restaurant,
  readOnly = false,
}) => {
  const allCoupons = useTembiuStore((s) => s.coupons);
  const allAutoPromos = useTembiuStore((s) => s.autoPromos);
  const allCategories = useTembiuStore((s) => s.categories);
  const allProducts = useTembiuStore((s) => s.products);
  const allCustomers = useTembiuStore((s) => s.customers);

  const [activeTab, setActiveTab] = useState<PromoTab>('coupons');

  // Coupon modal state
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  // Auto promo modal state
  const [autoPromoModalOpen, setAutoPromoModalOpen] = useState(false);
  const [editingAutoPromo, setEditingAutoPromo] = useState<AutoPromo | null>(null);

  // Loyalty settings state
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(restaurant.loyaltyEnabled !== false);
  const [stampsRequired, setStampsRequired] = useState(String(restaurant.loyaltyStampsRequired || 8));
  const [rewardProductId, setRewardProductId] = useState(restaurant.loyaltyRewardProductId ?? '');
  const [rewardLabel, setRewardLabel] = useState(restaurant.loyaltyRewardLabel || '');
  const [savingLoyalty, setSavingLoyalty] = useState(false);
  const [loyaltySaved, setLoyaltySaved] = useState(false);

  const coupons = useMemo(
    () => allCoupons.filter((c) => c.restaurantId === restaurant.id),
    [allCoupons, restaurant.id]
  );

  const autoPromos = useMemo(
    () => allAutoPromos.filter((p) => p.restaurantId === restaurant.id),
    [allAutoPromos, restaurant.id]
  );

  const categories = useMemo(
    () =>
      allCategories
        .filter((c) => c.restaurantId === restaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allCategories, restaurant.id]
  );

  const products = useMemo(
    () =>
      allProducts
        .filter((p) => p.restaurantId === restaurant.id && p.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allProducts, restaurant.id]
  );

  const loyaltyCustomers = useMemo(() => {
    const req = Math.max(1, restaurant.loyaltyStampsRequired || 8);
    const list = allCustomers.filter((c) => c.restaurantId === restaurant.id);
    const readyToRedeem = list.filter((c) => c.loyaltyStamps >= req);
    const closeToReward = list.filter(
      (c) => c.loyaltyStamps >= Math.max(1, req - 2) && c.loyaltyStamps < req
    );
    return { total: list.length, readyToRedeem, closeToReward };
  }, [allCustomers, restaurant.id, restaurant.loyaltyStampsRequired]);

  const handleSaveLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSavingLoyalty(true);
    try {
      const req = Math.min(20, Math.max(2, parseInt(stampsRequired, 10) || 8));
      const selectedProd = products.find((p) => p.id === rewardProductId);
      const label =
        rewardLabel.trim() ||
        (selectedProd ? `1 ${selectedProd.name} gratis` : '1 producto gratis');

      await updateRestaurantSettings(restaurant.id, {
        loyaltyEnabled,
        loyaltyStampsRequired: req,
        loyaltyRewardProductId: rewardProductId || undefined,
        loyaltyRewardLabel: label,
      });
      setRewardLabel(label);
      setLoyaltySaved(true);
      setTimeout(() => setLoyaltySaved(false), 2200);
    } finally {
      setSavingLoyalty(false);
    }
  };

  const formatCouponBenefit = (c: Coupon) => {
    if (c.type === 'free_delivery') return 'Envío gratis';
    if (c.type === 'percent') return `${c.value}% OFF`;
    return `${formatGs(c.value)} OFF`;
  };

  const formatAutoPromoScope = (promo: AutoPromo) => {
    if (promo.appliesTo === 'all') return 'Todo el menú';
    if (promo.appliesTo === 'category') {
      const cat = categories.find((c) => c.id === promo.categoryId);
      return cat ? `Categoría: ${cat.name}` : 'Categoría';
    }
    return `${promo.productIds?.length ?? 0} productos elegidos`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Promos y fidelidad
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Todo lo que activés acá se aplica al instante en tu menú /{restaurant.slug}.
          </p>
        </div>

        {!readOnly && activeTab === 'coupons' && (
          <Button
            type="button"
            onClick={() => {
              setEditingCoupon(null);
              setCouponModalOpen(true);
            }}
            className="bg-[#E8590C] hover:bg-[#d14d08] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo cupón</span>
          </Button>
        )}

        {!readOnly && activeTab === 'auto_promos' && (
          <Button
            type="button"
            onClick={() => {
              setEditingAutoPromo(null);
              setAutoPromoModalOpen(true);
            }}
            className="bg-[#E8590C] hover:bg-[#d14d08] text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva promo automática</span>
          </Button>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl bg-neutral-200/70 p-1">
        {(
          [
            { id: 'coupons', label: `Cupones (${coupons.length})`, icon: Tag },
            { id: 'auto_promos', label: `Automáticas (${autoPromos.length})`, icon: Clock },
            { id: 'loyalty', label: 'Tarjeta de sellos', icon: Award },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-4 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: COUPONS */}
      {activeTab === 'coupons' && (
        <div className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
          {coupons.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <Tag className="mx-auto h-9 w-9 text-neutral-300" />
              <p className="mt-3 text-sm font-bold text-neutral-900">
                Todavía no tenés cupones creados
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Creá un cupón de descuento o envío gratis para incentivar pedidos directos.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {coupons.map((coupon) => {
                const isExpired = new Date(coupon.validUntil).getTime() < Date.now();
                return (
                  <div
                    key={coupon.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-mono text-base font-extrabold tracking-tight text-neutral-950">
                          {coupon.code}
                        </span>
                        <span className="text-sm font-bold text-[#E8590C] tabular-nums">
                          {formatCouponBenefit(coupon)}
                        </span>
                        <span className="text-xs text-neutral-400" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            !coupon.isActive
                              ? 'text-neutral-400'
                              : isExpired
                              ? 'text-red-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {!coupon.isActive ? 'Pausado' : isExpired ? 'Vencido' : 'Activo'}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-500 tabular-nums">
                        Mínimo {formatGs(coupon.minOrderGs)} · Vigencia{' '}
                        {formatAsuncionDate(coupon.validFrom)} al{' '}
                        {formatAsuncionDate(coupon.validUntil)} · Usos: {coupon.currentUses}
                        {coupon.maxTotalUses ? `/${coupon.maxTotalUses}` : ''} · Máx.{' '}
                        {coupon.maxUsesPerCustomer}/cliente
                        {coupon.firstOrderOnly ? ' · Solo primer pedido' : ''}
                      </p>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => updateCoupon(coupon.id, { isActive: !coupon.isActive })}
                          className="whitespace-nowrap"
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{coupon.isActive ? 'Pausar' : 'Activar'}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Editar ${coupon.code}`}
                          onClick={() => {
                            setEditingCoupon(coupon);
                            setCouponModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Eliminar ${coupon.code}`}
                          onClick={() => deleteCoupon(coupon.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTOMATIC PROMOS BY DAY & TIME */}
      {activeTab === 'auto_promos' && (
        <div className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
          {autoPromos.length === 0 ? (
            <div className="py-14 px-6 text-center">
              <Clock className="mx-auto h-9 w-9 text-neutral-300" />
              <p className="mt-3 text-sm font-bold text-neutral-900">
                Sin promociones automáticas todavía
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Configurá reglas como “2x1 en pizzas los martes” o “Happy hour 18–20h”.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {autoPromos.map((promo) => {
                const runningNow = isAutoPromoActiveNow(promo);
                const daysLabel =
                  promo.daysOfWeek.length === 7
                    ? 'Todos los días'
                    : promo.daysOfWeek.map((d) => SHORT_DAY_NAMES[d]).join(', ');
                const ruleLabel =
                  promo.type === '2x1'
                    ? '2x1 automático'
                    : promo.type === 'percent_off'
                    ? `${promo.value}% OFF`
                    : `${formatGs(promo.value)} OFF`;

                return (
                  <div
                    key={promo.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <h3 className="text-sm font-bold text-neutral-950">{promo.name}</h3>
                        <span className="text-xs font-bold text-[#E8590C] tabular-nums">
                          {ruleLabel}
                        </span>
                        <span className="text-xs text-neutral-400" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            !promo.isActive
                              ? 'text-neutral-400'
                              : runningNow
                              ? 'text-emerald-700'
                              : 'text-neutral-600'
                          }`}
                        >
                          {!promo.isActive
                            ? 'Desactivada'
                            : runningNow
                            ? 'Activa ahora mismo'
                            : 'Programada'}
                        </span>
                      </div>

                      {promo.description && (
                        <p className="text-xs text-neutral-600">{promo.description}</p>
                      )}

                      <p className="text-xs text-neutral-500 tabular-nums">
                        {daysLabel} · {promo.startTime}–{promo.endTime} hs ·{' '}
                        {formatAutoPromoScope(promo)}
                      </p>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateAutoPromo(promo.id, { isActive: !promo.isActive })
                          }
                          className="whitespace-nowrap"
                        >
                          <Power className="h-3.5 w-3.5" />
                          <span>{promo.isActive ? 'Pausar' : 'Activar'}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Editar ${promo.name}`}
                          onClick={() => {
                            setEditingAutoPromo(promo);
                            setAutoPromoModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Eliminar ${promo.name}`}
                          onClick={() => deleteAutoPromo(promo.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LOYALTY STAMP CARD */}
      {activeTab === 'loyalty' && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Config Form */}
          <form
            onSubmit={handleSaveLoyalty}
            className="lg:col-span-7 rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-lg font-extrabold text-neutral-950">
                Tarjeta de sellos automática
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Cada pedido válido suma 1 sello al WhatsApp del cliente. Al completar los sellos,
                el producto gratis se aplica automáticamente en el checkout.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
              <Checkbox
                id="loyalty-enabled"
                disabled={readOnly}
                checked={loyaltyEnabled}
                onCheckedChange={(v) => setLoyaltyEnabled(v === true)}
              />
              <label
                htmlFor="loyalty-enabled"
                className="text-sm font-semibold text-neutral-900 cursor-pointer"
              >
                Activar programa de sellos en {restaurant.name}
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="loy-stamps">Sellos necesarios para ganar</Label>
                <Input
                  id="loy-stamps"
                  type="number"
                  min={2}
                  max={20}
                  disabled={readOnly}
                  value={stampsRequired}
                  onChange={(e) => setStampsRequired(e.target.value)}
                  className="tabular-nums"
                />
                <p className="text-[11px] text-neutral-500">
                  Recomendado: 8 pedidos para fidelizar sin perder margen.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="loy-prod">Producto gratis a regalar</Label>
                <select
                  id="loy-prod"
                  disabled={readOnly}
                  value={rewardProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setRewardProductId(pid);
                    const prod = products.find((p) => p.id === pid);
                    if (prod) {
                      setRewardLabel(`1 ${prod.name} gratis`);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-[#E8590C] focus:outline-none disabled:bg-neutral-50"
                >
                  <option value="">Elegí un producto del menú</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatGs(p.priceGs)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loy-label">Texto que ve el cliente</Label>
              <Input
                id="loy-label"
                disabled={readOnly}
                value={rewardLabel}
                onChange={(e) => setRewardLabel(e.target.value)}
                placeholder="Ej: 1 Lomito Clásico gratis"
              />
            </div>

            {!readOnly && (
              <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-100">
                <Button
                  type="submit"
                  disabled={savingLoyalty}
                  className="bg-[#E8590C] hover:bg-[#d14d08] text-white"
                >
                  {loyaltySaved ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Cambios guardados</span>
                    </>
                  ) : (
                    <span>Guardar fidelidad</span>
                  )}
                </Button>
              </div>
            )}
          </form>

          {/* Live Stamp Card Preview + Progress */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
              <p className="text-xs font-semibold text-neutral-500">
                Vista previa para el cliente
              </p>
              <div className="rounded-xl bg-[#16120F] p-5 text-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold">
                    {restaurant.name}
                  </span>
                  <span className="text-xs text-neutral-400 tabular-nums">
                    6 / {Math.max(2, parseInt(stampsRequired, 10) || 8)} sellos
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Array.from({
                    length: Math.min(12, Math.max(2, parseInt(stampsRequired, 10) || 8)),
                  }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                        idx < 6
                          ? 'bg-[#E8590C] text-white'
                          : 'border border-white/15 bg-white/5 text-neutral-400'
                      }`}
                    >
                      {idx < 6 ? '✓' : idx + 1}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-neutral-300">
                  Premio al completar: <strong className="text-white">{rewardLabel || 'Producto gratis'}</strong>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-neutral-950">Estado de tus clientes</h3>
              <div className="grid grid-cols-2 gap-3 text-sm tabular-nums">
                <div>
                  <p className="text-xs text-neutral-500">Listos para canjear</p>
                  <p className="mt-0.5 text-xl font-extrabold text-emerald-700">
                    {loyaltyCustomers.readyToRedeem.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">A 1–2 pedidos del premio</p>
                  <p className="mt-0.5 text-xl font-extrabold text-neutral-950">
                    {loyaltyCustomers.closeToReward.length}
                  </p>
                </div>
              </div>
              {loyaltyCustomers.readyToRedeem.length > 0 && (
                <p className="text-xs text-neutral-500">
                  Ej: {loyaltyCustomers.readyToRedeem[0].name} (
                  {loyaltyCustomers.readyToRedeem[0].loyaltyStamps} sellos) recibirá el premio
                  automáticamente en su próximo pedido en /{restaurant.slug}/checkout.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <CouponEditorModal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        restaurantId={restaurant.id}
        editingCoupon={editingCoupon}
      />

      <AutoPromoEditorModal
        open={autoPromoModalOpen}
        onClose={() => setAutoPromoModalOpen(false)}
        restaurantId={restaurant.id}
        categories={categories}
        products={products}
        editingPromo={editingAutoPromo}
      />
    </div>
  );
};
