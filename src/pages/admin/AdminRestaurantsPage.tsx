import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  LogIn,
  Clock,
  Percent,
  Ban,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  X,
} from 'lucide-react';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  computeAdminDashboardMetrics,
  SUBSCRIPTION_STATUS_META,
  type AdminRestaurantRow,
} from '../../lib/adminAnalytics';
import {
  applySubscriptionDiscount,
  extendRestaurantTrial,
  impersonateRestaurant,
  reactivateRestaurantAccount,
  suspendRestaurantAccount,
} from '../../services/adminService';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDate } from '../../lib/datetime';
import type { SubscriptionStatus } from '../../types';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

type FilterTab = 'all' | 'at_risk' | SubscriptionStatus;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Activos' },
  { id: 'trial', label: 'Prueba' },
  { id: 'trial_pending', label: 'Sin 1er pedido' },
  { id: 'past_due', label: 'Pago pendiente' },
  { id: 'suspended', label: 'Suspendidos' },
  { id: 'cancelled', label: 'Cancelados' },
  { id: 'at_risk', label: 'En riesgo' },
];

type ModalState =
  | { type: 'extend_trial'; row: AdminRestaurantRow }
  | { type: 'discount'; row: AdminRestaurantRow }
  | { type: 'suspend'; row: AdminRestaurantRow }
  | { type: 'reactivate'; row: AdminRestaurantRow }
  | null;

export const AdminRestaurantsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const orders = useTembiuStore((s) => s.orders);
  const products = useTembiuStore((s) => s.products);
  const invoices = useTembiuStore((s) => s.invoices);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const initialTab = (searchParams.get('status') as FilterTab) || 'all';
  const [activeTab, setActiveTab] = useState<FilterTab>(
    FILTER_TABS.some((t) => t.id === initialTab) ? initialTab : 'all'
  );
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal form states
  const [extraDays, setExtraDays] = useState(7);
  const [actionReason, setActionReason] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed' | 'clear'>('percent');
  const [discountValue, setDiscountValue] = useState('20');
  const [discountNote, setDiscountNote] = useState('');

  const metrics = useMemo(
    () =>
      computeAdminDashboardMetrics({
        restaurants,
        subscriptions,
        orders,
        products,
        invoices,
        pricing: platformPricing,
      }),
    [restaurants, subscriptions, orders, products, invoices, platformPricing]
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return metrics.rows.filter((row) => {
      if (activeTab === 'at_risk' && !row.churnRisk.isAtRisk) return false;
      if (activeTab !== 'all' && activeTab !== 'at_risk' && row.status !== activeTab) return false;
      if (!q) return true;
      return (
        row.restaurant.name.toLowerCase().includes(q) ||
        row.restaurant.slug.toLowerCase().includes(q) ||
        row.restaurant.city.toLowerCase().includes(q)
      );
    });
  }, [metrics.rows, activeTab, query]);

  const handleSelectTab = (tab: FilterTab) => {
    setActiveTab(tab);
    if (tab === 'all') {
      searchParams.delete('status');
    } else {
      searchParams.set('status', tab);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const handleImpersonate = async (row: AdminRestaurantRow) => {
    await impersonateRestaurant(row.restaurant.id);
    navigate('/panel/pedidos');
  };

  const openModal = (next: ModalState) => {
    setActionReason('');
    if (next?.type === 'extend_trial') {
      setExtraDays(7);
    }
    if (next?.type === 'discount') {
      const sub = next.row.subscription;
      if (sub?.discount_fixed_gs) {
        setDiscountType('fixed');
        setDiscountValue(String(sub.discount_fixed_gs));
      } else {
        setDiscountType('percent');
        setDiscountValue(String(sub?.discount_percent ?? 20));
      }
      setDiscountNote(sub?.discount_note ?? '');
    }
    setModal(next);
  };

  const handleConfirmExtendTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.type !== 'extend_trial') return;
    await extendRestaurantTrial({
      restaurantId: modal.row.restaurant.id,
      extraDays,
      reason: actionReason,
    });
    setFeedback(
      `Prueba extendida +${extraDays} días para ${modal.row.restaurant.name}. Registrado en auditoría.`
    );
    setModal(null);
  };

  const handleConfirmDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.type !== 'discount') return;
    await applySubscriptionDiscount({
      restaurantId: modal.row.restaurant.id,
      discountType,
      value: Number(discountValue) || 0,
      note: discountNote,
    });
    setFeedback(
      discountType === 'clear'
        ? `Descuento eliminado en ${modal.row.restaurant.name}.`
        : `Descuento aplicado en ${modal.row.restaurant.name}. Registrado en auditoría.`
    );
    setModal(null);
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.type !== 'suspend') return;
    await suspendRestaurantAccount({
      restaurantId: modal.row.restaurant.id,
      reason: actionReason,
    });
    setFeedback(
      `${modal.row.restaurant.name} fue suspendido (panel solo lectura y menú fuera de servicio).`
    );
    setModal(null);
  };

  const handleConfirmReactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.type !== 'reactivate') return;
    await reactivateRestaurantAccount({
      restaurantId: modal.row.restaurant.id,
      reason: actionReason,
    });
    setFeedback(`${modal.row.restaurant.name} fue reactivado y volvió a estado Activo.`);
    setModal(null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Restaurantes
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Control de cuentas, actividad de pedidos, pruebas gratis y soporte con acceso directo.
          </p>
        </div>
        <p className="text-xs font-semibold text-neutral-500 tabular-nums">
          Mostrando {filteredRows.length} de {metrics.rows.length} locales
        </p>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar aviso"
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filter Bar */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, slug o ciudad..."
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? metrics.rows.length
                : tab.id === 'at_risk'
                ? metrics.atRiskRows.length
                : metrics.statusCounts[tab.id];
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                  isActive
                    ? 'bg-[#16120F] text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-950'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Restaurants Table */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-semibold text-neutral-700">
              No encontramos restaurantes con ese filtro.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('');
                handleSelectTab('all');
              }}
            >
              Ver todos los locales
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-xs font-semibold text-neutral-500">
                  <th className="py-3.5 pl-5 pr-3">Restaurante</th>
                  <th className="py-3.5 px-3">Estado</th>
                  <th className="py-3.5 px-3 text-right">Precio</th>
                  <th className="py-3.5 px-3">Alta</th>
                  <th className="py-3.5 px-3">1er pedido</th>
                  <th className="py-3.5 px-3">Último pedido</th>
                  <th className="py-3.5 px-3 text-right">Pedidos 30d</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredRows.map((row) => {
                  const st = SUBSCRIPTION_STATUS_META[row.status];
                  const sub = row.subscription;
                  const canSuspend = row.status !== 'suspended' && row.status !== 'cancelled';
                  const canReactivate =
                    row.status === 'suspended' ||
                    row.status === 'cancelled' ||
                    row.status === 'past_due';

                  return (
                    <tr key={row.restaurant.id} className="hover:bg-neutral-50/70 transition-colors">
                      {/* Restaurant Info */}
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <div className="flex items-start gap-2.5 min-w-[200px]">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                            style={{ backgroundColor: `${row.restaurant.primaryColor}18` }}
                          >
                            {row.restaurant.logoEmoji}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-neutral-950 truncate">
                                {row.restaurant.name}
                              </p>
                              <a
                                href={`/${row.restaurant.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Abrir menú /${row.restaurant.slug}`}
                                className="text-neutral-400 hover:text-[#E8590C]"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                            <p className="text-xs text-neutral-500">
                              /{row.restaurant.slug} · {row.restaurant.city}
                            </p>
                            {row.churnRisk.isAtRisk && (
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>{row.churnRisk.reason}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <p className={`text-xs font-bold ${st.colorClass}`}>{st.label}</p>
                        {row.status === 'trial' && sub?.trial_ends_at && (
                          <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                            Vence {formatAsuncionDate(sub.trial_ends_at)}
                          </p>
                        )}
                        {sub?.is_launch_offer && row.status !== 'cancelled' && (
                          <p className="mt-0.5 text-[11px] text-[#E8590C] font-medium">
                            Oferta lanzamiento
                          </p>
                        )}
                      </td>

                      {/* Price */}
                      <td className="py-3.5 px-3 align-top text-right whitespace-nowrap tabular-nums">
                        <p className="font-bold text-neutral-950">
                          {formatGs(row.effectivePeriodGs)}
                          <span className="text-[11px] font-normal text-neutral-500">
                            {sub?.billingCycle === 'annual' ? '/año' : '/mes'}
                          </span>
                        </p>
                        {sub?.billingCycle === 'annual' && (
                          <p className="text-[11px] text-neutral-500">
                            MRR: {formatGs(row.effectiveMonthlyGs)}/mes
                          </p>
                        )}
                        {sub && sub.extra_branches > 0 && (
                          <p className="text-[11px] text-neutral-500">
                            +{sub.extra_branches}{' '}
                            {sub.extra_branches === 1 ? 'sucursal' : 'sucursales'}
                          </p>
                        )}
                        {sub?.discount_note && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            {sub.discount_note}
                          </p>
                        )}
                      </td>

                      {/* Dates */}
                      <td className="py-3.5 px-3 align-top text-xs text-neutral-700 whitespace-nowrap tabular-nums">
                        {formatAsuncionDate(row.signupAt)}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs text-neutral-700 whitespace-nowrap tabular-nums">
                        {row.firstOrderAt ? formatAsuncionDate(row.firstOrderAt) : '—'}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs text-neutral-700 whitespace-nowrap tabular-nums">
                        {row.lastOrderAt ? formatAsuncionDate(row.lastOrderAt) : '—'}
                      </td>

                      {/* Orders 30d */}
                      <td className="py-3.5 px-3 align-top text-right whitespace-nowrap tabular-nums">
                        <p className="font-bold text-neutral-950">{row.ordersLast30d}</p>
                        <p className="text-[11px] text-neutral-500">{row.ordersLast14d} en 14d</p>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-5 align-top">
                        <div className="flex flex-wrap justify-end gap-1.5 min-w-[230px]">
                          <button
                            type="button"
                            onClick={() => handleImpersonate(row)}
                            title="Entrar al panel como este restaurante (se registra en auditoría)"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#E8590C] px-2.5 text-xs font-semibold text-white hover:bg-[#d14d08] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            <span>Entrar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal({ type: 'extend_trial', row })}
                            title="Extender días de prueba gratis"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Prueba</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal({ type: 'discount', row })}
                            title="Aplicar o quitar descuento"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Percent className="h-3.5 w-3.5" />
                            <span>Descuento</span>
                          </button>

                          {canSuspend && (
                            <button
                              type="button"
                              onClick={() => openModal({ type: 'suspend', row })}
                              title="Suspender cuenta"
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>Suspender</span>
                            </button>
                          )}

                          {canReactivate && (
                            <button
                              type="button"
                              onClick={() => openModal({ type: 'reactivate', row })}
                              title="Reactivar cuenta"
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Reactivar</span>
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

      {/* Extend Trial Modal */}
      {modal?.type === 'extend_trial' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmExtendTrial}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Extender prueba gratis
                </h3>
                <p className="text-xs text-neutral-500">{modal.row.restaurant.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              <Label>Días adicionales</Label>
              <div className="grid grid-cols-4 gap-2">
                {[3, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setExtraDays(d)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums cursor-pointer ${
                      extraDays === d
                        ? 'border-[#E8590C] bg-orange-50 text-[#E8590C]'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                    }`}
                  >
                    +{d} días
                  </button>
                ))}
              </div>
              <Input
                type="number"
                min={1}
                max={90}
                value={extraDays}
                onChange={(e) => setExtraDays(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="trial-reason">Motivo (queda en auditoría)</Label>
              <Input
                id="trial-reason"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Ej. Están cargando fotos del menú"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-[#E8590C] hover:bg-[#d14d08] text-white">
                Extender +{extraDays} días
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Apply Discount Modal */}
      {modal?.type === 'discount' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmDiscount}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Aplicar descuento
                </h3>
                <p className="text-xs text-neutral-500">{modal.row.restaurant.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'percent', label: 'Porcentaje (%)' },
                  { id: 'fixed', label: 'Monto fijo (Gs.)' },
                  { id: 'clear', label: 'Quitar' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDiscountType(opt.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                    discountType === opt.id
                      ? 'border-[#E8590C] bg-orange-50 text-[#E8590C]'
                      : 'border-neutral-200 bg-white text-neutral-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {discountType !== 'clear' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="discount-val">
                    {discountType === 'percent' ? 'Porcentaje de descuento (%)' : 'Monto en guaraníes'}
                  </Label>
                  <Input
                    id="discount-val"
                    type="number"
                    min={1}
                    max={discountType === 'percent' ? 100 : 3500000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="discount-note">Nota interna</Label>
                  <Input
                    id="discount-note"
                    value={discountNote}
                    onChange={(e) => setDiscountNote(e.target.value)}
                    placeholder="Ej. Descuento retención 3 meses"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-[#E8590C] hover:bg-[#d14d08] text-white">
                Guardar descuento
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Suspend Modal */}
      {modal?.type === 'suspend' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmSuspend}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Suspender restaurante
                </h3>
                <p className="text-xs text-neutral-500">{modal.row.restaurant.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-neutral-600">
              El panel del restaurante pasará a modo solo lectura y su menú público mostrará
              &ldquo;Temporalmente fuera de servicio&rdquo; hasta que sea reactivado.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="suspend-reason">Motivo de suspensión</Label>
              <Input
                id="suspend-reason"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Ej. Factura vencida sin comprobante"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-red-600 hover:bg-red-700 text-white">
                Confirmar suspensión
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Reactivate Modal */}
      {modal?.type === 'reactivate' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmReactivate}
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-neutral-950">
                  Reactivar restaurante
                </h3>
                <p className="text-xs text-neutral-500">{modal.row.restaurant.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-neutral-600">
              La cuenta volverá a estado <strong>Activo</strong> con un nuevo período de vigencia y
              se restaurará el acceso completo al panel y al menú público.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="reactivate-reason">Nota (opcional)</Label>
              <Input
                id="reactivate-reason"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Ej. Regularizó transferencia bancaria"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                Cancelar
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Reactivar cuenta
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
