import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  LogIn,
  MessageCircle,
  TrendingUp,
  ShoppingBag,
  Users,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  computeAdminDashboardMetrics,
  SUBSCRIPTION_STATUS_META,
} from '../../lib/adminAnalytics';
import { impersonateRestaurant } from '../../services/adminService';
import { formatGs } from '../../lib/currency';
import { buildWhatsAppUrl } from '../../lib/phone';
import type { SubscriptionStatus } from '../../types';
import { Button } from '../../components/ui/button';

const STATUS_ORDER: SubscriptionStatus[] = [
  'trial_pending',
  'trial',
  'active',
  'past_due',
  'suspended',
  'cancelled',
];

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const orders = useTembiuStore((s) => s.orders);
  const products = useTembiuStore((s) => s.products);
  const invoices = useTembiuStore((s) => s.invoices);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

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

  const launchProgressPct = Math.min(
    100,
    Math.round((metrics.launchSlotsUsed / metrics.launchMaxSlots) * 100)
  );

  const pendingReviewInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'pending_review' || i.status === 'overdue').length,
    [invoices]
  );

  const handleImpersonate = async (restaurantId: string) => {
    await impersonateRestaurant(restaurantId);
    navigate('/panel/pedidos');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Resumen de plataforma
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Estado general de Tembiú en Paraguay · {restaurants.length} locales registrados.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pendingReviewInvoices > 0 && (
            <Link
              to="/admin/facturas"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              <span>
                {pendingReviewInvoices}{' '}
                {pendingReviewInvoices === 1
                  ? 'factura requiere atención'
                  : 'facturas requieren atención'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <Link
            to="/admin/restaurantes"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#16120F] px-4 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors whitespace-nowrap"
          >
            <span>Gestionar locales</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* MRR */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
            <span>MRR mensual</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="font-display text-2xl font-extrabold text-neutral-950 tabular-nums">
            {formatGs(metrics.mrrGs)}
          </p>
          <p className="text-xs text-neutral-500 tabular-nums">
            ARR proyectado: {formatGs(metrics.arrProjectedGs)} · {metrics.statusCounts.active}{' '}
            {metrics.statusCounts.active === 1 ? 'local activo' : 'locales activos'}
          </p>
        </div>

        {/* Orders Today & Month */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
            <span>Pedidos procesados</span>
            <ShoppingBag className="h-4 w-4 text-[#E8590C]" />
          </div>
          <div className="flex items-baseline gap-3 tabular-nums">
            <p className="font-display text-2xl font-extrabold text-neutral-950">
              {metrics.ordersToday} <span className="text-sm font-semibold text-neutral-500">hoy</span>
            </p>
            <span className="text-neutral-300">/</span>
            <p className="text-base font-bold text-neutral-700">
              {metrics.ordersThisMonth} <span className="text-xs font-medium text-neutral-500">este mes</span>
            </p>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            Volumen procesado del mes: {formatGs(metrics.gmvThisMonthGs)}
          </p>
        </div>

        {/* New & Cancelled This Month */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
            <span>Altas y bajas del mes</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <div className="flex items-baseline gap-4 tabular-nums">
            <div>
              <span className="font-display text-2xl font-extrabold text-emerald-700">
                +{metrics.newThisMonth}
              </span>
              <span className="ml-1 text-xs text-neutral-500">nuevos</span>
            </div>
            <span className="text-neutral-300">·</span>
            <div>
              <span className="font-display text-2xl font-extrabold text-red-600">
                -{metrics.cancelledThisMonth}
              </span>
              <span className="ml-1 text-xs text-neutral-500">cancelados</span>
            </div>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            Variación neta del mes:{' '}
            <strong className="text-neutral-800">
              {metrics.newThisMonth - metrics.cancelledThisMonth >= 0 ? '+' : ''}
              {metrics.newThisMonth - metrics.cancelledThisMonth}
            </strong>{' '}
            locales
          </p>
        </div>

        {/* Launch Offer Remaining Slots */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
            <span>Oferta de lanzamiento</span>
            <Sparkles className="h-4 w-4 text-[#E8590C]" />
          </div>
          <p className="font-display text-2xl font-extrabold text-neutral-950 tabular-nums">
            {metrics.launchSlotsRemaining}{' '}
            <span className="text-sm font-semibold text-neutral-500">
              de {metrics.launchMaxSlots} disponibles
            </span>
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full bg-[#E8590C] transition-all"
              style={{ width: `${launchProgressPct}%` }}
            />
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            {metrics.launchSlotsUsed} ocupados · {formatGs(platformPricing.launchMonthlyPriceGs)}/mes
            por {platformPricing.launchDurationMonths} meses
          </p>
        </div>
      </section>

      {/* Restaurants by Status Strip */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Restaurantes por estado
            </h2>
            <p className="text-xs text-neutral-500">
              Tocá cualquier estado para filtrar la lista completa de locales.
            </p>
          </div>
          <span className="text-xs font-semibold text-neutral-500 tabular-nums">
            Total: {restaurants.length} locales
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STATUS_ORDER.map((status) => {
            const meta = SUBSCRIPTION_STATUS_META[status];
            const count = metrics.statusCounts[status];
            return (
              <Link
                key={status}
                to={`/admin/restaurantes?status=${status}`}
                className="group rounded-xl border border-neutral-200/80 bg-neutral-50/60 p-3.5 hover:border-[#E8590C] hover:bg-white transition-colors space-y-1.5"
              >
                <p className="text-xs font-semibold text-neutral-600 truncate">{meta.shortLabel}</p>
                <p className={`font-display text-2xl font-extrabold tabular-nums ${meta.colorClass}`}>
                  {count}
                </p>
                <p className="text-[11px] font-mono text-neutral-400 truncate">{status}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Churn Risk Alert Section */}
      <section className="rounded-2xl border border-amber-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/70 px-5 py-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Riesgo de cancelación ({metrics.atRiskRows.length})
              </h2>
              <p className="text-xs text-neutral-600">
                Locales en prueba sin pedidos hace 3+ días, o pagantes con menos de 10 pedidos en
                los últimos 14 días.
              </p>
            </div>
          </div>
          <Link
            to="/admin/restaurantes?status=at_risk"
            className="text-xs font-bold text-[#E8590C] hover:underline whitespace-nowrap"
          >
            Ver todos en Restaurantes →
          </Link>
        </div>

        {metrics.atRiskRows.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-neutral-500">
            ¡Excelente! Ningún restaurante cumple criterios de riesgo de cancelación hoy.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {metrics.atRiskRows.map((row) => {
              const statusMeta = SUBSCRIPTION_STATUS_META[row.status];
              const waMessage = `¡Hola ${row.restaurant.name}! Te escribimos del equipo de Tembiú. Vimos que esta semana bajaron tus pedidos por tu canal propio. ¿Te ayudamos a activar una promo o compartir tu link?`;
              return (
                <div
                  key={row.restaurant.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${row.restaurant.primaryColor}18` }}
                    >
                      {row.restaurant.logoEmoji}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="font-bold text-sm text-neutral-950 truncate">
                          {row.restaurant.name}
                        </p>
                        <span className="text-neutral-300">·</span>
                        <span className={`text-xs font-semibold ${statusMeta.colorClass}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-amber-800">
                        {row.churnRisk.reason}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                        {row.restaurant.city} · {row.ordersLast14d} pedidos (14d) ·{' '}
                        {row.ordersLast30d} pedidos (30d)
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={buildWhatsAppUrl(row.restaurant.whatsapp, waMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Escribir por WhatsApp</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleImpersonate(row.restaurant.id)}
                      className="whitespace-nowrap"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Entrar al local</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-Column Analytics: Onboarding Funnel + 14d Orders Chart */}
      <section className="grid gap-6 lg:grid-cols-12 items-stretch">
        {/* Onboarding Funnel */}
        <div className="lg:col-span-5 rounded-2xl border border-neutral-200/90 bg-white p-5 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Embudo de onboarding
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Recorrido real desde el registro hasta el primer pago de suscripción.
            </p>
          </div>

          <div className="space-y-4">
            {metrics.funnel.map((step, idx) => (
              <div key={step.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-bold text-neutral-950">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="ml-2 text-xs text-neutral-500">{step.description}</span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-extrabold text-neutral-950">{step.count}</span>
                    <span className="ml-1.5 text-xs text-neutral-500">
                      ({step.percentOfTotal}%)
                    </span>
                  </div>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-lg bg-neutral-100">
                  <div
                    className="h-full rounded-lg transition-all"
                    style={{
                      width: `${Math.max(step.count > 0 ? 8 : 0, step.percentOfTotal)}%`,
                      backgroundColor:
                        idx === 0
                          ? '#16120F'
                          : idx === 1
                          ? '#475569'
                          : idx === 2
                          ? '#E8590C'
                          : '#16A34A',
                    }}
                  />
                </div>

                {idx > 0 && (
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    Conversión desde etapa anterior: {step.conversionFromPrev}%
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-100 pt-3 text-xs text-neutral-500 flex items-center justify-between tabular-nums">
            <span>Conversión global (registro → pago)</span>
            <strong className="text-neutral-950">
              {metrics.funnel[3]?.percentOfTotal ?? 0}%
            </strong>
          </div>
        </div>

        {/* Daily Platform Orders Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-neutral-200/90 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Pedidos en la plataforma (últimos 14 días)
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Pedidos confirmados y entregados a través de todos los restaurantes en Tembiú.
              </p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-xs text-neutral-500">Volumen del mes</p>
              <p className="text-sm font-extrabold text-neutral-950">
                {formatGs(metrics.gmvThisMonthGs)}
              </p>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={metrics.dailyOrdersSeries}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="tembiuOrdersGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E8590C" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#E8590C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E5E7EB',
                    fontSize: 12,
                  }}
                  formatter={(value, name) => {
                    const num = typeof value === 'number' ? value : Number(value) || 0;
                    if (name === 'orders') return [`${num} pedidos`, 'Pedidos'];
                    return [formatGs(num), 'Volumen'];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="orders"
                  stroke="#E8590C"
                  strokeWidth={2.5}
                  fill="url(#tembiuOrdersGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
