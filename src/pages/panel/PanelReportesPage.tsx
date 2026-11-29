import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Download,
  TrendingUp,
  TrendingDown,
  Calculator,
  Wallet,
  Clock,
} from 'lucide-react';
import type { Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  computeCashClosing,
  computeReportAnalytics,
  resolveReportDateRange,
  CHANNEL_LABELS,
  PAYMENT_LABELS,
  getOrderChannel,
  type CashShiftType,
  type ReportPeriodPreset,
} from '../../lib/analytics';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDateTime, getAsuncionParts } from '../../lib/datetime';
import { downloadXlsx } from '../../lib/exportFiles';
import { updateRestaurantSettings } from '../../services/restaurantService';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

interface PanelReportesPageProps {
  restaurant: Restaurant;
  readOnly?: boolean;
}

const PAYMENT_COLORS = ['#E8590C', '#16A34A', '#2563EB'];
const CHANNEL_COLORS = ['#16120F', '#E8590C', '#64748B'];

function formatShortGsAxis(val: number): string {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${Math.round(val / 1000)}k`;
  return String(val);
}

export const PanelReportesPage: React.FC<PanelReportesPageProps> = ({
  restaurant,
  readOnly = false,
}) => {
  const orders = useTembiuStore((s) => s.orders);
  const todayStr = getAsuncionParts().dateStr;

  const [preset, setPreset] = useState<ReportPeriodPreset>('30d');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date(Date.now() - 14 * 86400000);
    return getAsuncionParts(d).dateStr;
  });
  const [customTo, setCustomTo] = useState(todayStr);

  // Commission comparison % (configurable by restaurant, persisted)
  const [commissionPct, setCommissionPct] = useState<number>(
    restaurant.commissionComparePercent ?? 25
  );

  // Cash closing filters
  const [cashDate, setCashDate] = useState(todayStr);
  const [cashShift, setCashShift] = useState<CashShiftType>('all');

  // Heatmap hovered cell tooltip
  const [hoveredCell, setHoveredCell] = useState<{
    dayLabel: string;
    hour: number;
    orders: number;
    salesGs: number;
  } | null>(null);

  const bounds = useMemo(
    () => resolveReportDateRange(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  const report = useMemo(
    () => computeReportAnalytics(restaurant.id, orders, bounds),
    [restaurant.id, orders, bounds]
  );

  // Monthly savings calculation (always reflects "Este mes" or selected period clearly)
  const monthBounds = useMemo(() => resolveReportDateRange('this_month'), []);
  const monthReport = useMemo(
    () => computeReportAnalytics(restaurant.id, orders, monthBounds),
    [restaurant.id, orders, monthBounds]
  );

  // Use selected period sales if month sales is 0 (e.g. start of month), otherwise month sales
  const savingsBaseSalesGs =
    monthReport.kpis.salesGs > 0 ? monthReport.kpis.salesGs : report.kpis.salesGs;
  const savingsLabelContext =
    monthReport.kpis.salesGs > 0 ? 'este mes' : `en ${bounds.label.toLowerCase()}`;
  const estimatedCommissionSavedGs = Math.round((savingsBaseSalesGs * commissionPct) / 100);

  const cashClosing = useMemo(
    () => computeCashClosing(restaurant.id, orders, cashDate, cashShift),
    [restaurant.id, orders, cashDate, cashShift]
  );

  const handleCommissionChange = async (nextPct: number) => {
    const clamped = Math.min(45, Math.max(5, Math.round(nextPct)));
    setCommissionPct(clamped);
    if (!readOnly) {
      await updateRestaurantSettings(restaurant.id, { commissionComparePercent: clamped });
    }
  };

  const handleExportExcel = () => {
    downloadXlsx(`reporte-${restaurant.slug}-${bounds.label.replace(/\s+/g, '-').toLowerCase()}.xlsx`, [
      {
        name: 'Resumen KPIs',
        headers: ['Indicador', 'Período actual', 'Período anterior'],
        rows: [
          ['Período', bounds.label, 'Período anterior equivalente'],
          ['Ventas totales (Gs)', report.kpis.salesGs, report.kpis.prevSalesGs],
          ['Pedidos válidos', report.kpis.orderCount, report.kpis.prevOrderCount],
          ['Ticket promedio (Gs)', report.kpis.avgTicketGs, report.kpis.prevAvgTicketGs],
          [
            'Tiempo promedio entrega (min)',
            report.kpis.avgDeliveryMinutes ?? 'N/D',
            report.kpis.prevAvgDeliveryMinutes ?? 'N/D',
          ],
          [
            `Ahorro estimado vs app (${commissionPct}%)`,
            Math.round((report.kpis.salesGs * commissionPct) / 100),
            '',
          ],
        ],
      },
      {
        name: 'Ventas por día',
        headers: ['Fecha', 'Pedidos', 'Ventas (Gs)'],
        rows: report.dailySales.map((d) => [d.dateStr, d.orders, d.salesGs]),
      },
      {
        name: 'Productos más vendidos',
        headers: ['Producto', 'Unidades vendidas', 'Ventas (Gs)'],
        rows: report.topProducts.map((p) => [p.name, p.quantity, p.salesGs]),
      },
      {
        name: 'Barrios y Canales',
        headers: ['Tipo', 'Nombre', 'Pedidos', 'Ventas (Gs)'],
        rows: [
          ...report.salesByNeighborhood.map((n) => ['Barrio', n.neighborhood, n.orders, n.salesGs]),
          ...report.salesByPayment.map((p) => ['Pago', p.label, p.orders, p.salesGs]),
          ...report.salesByChannel.map((c) => ['Canal', c.label, c.orders, c.salesGs]),
        ],
      },
      {
        name: 'Cierre de caja',
        headers: ['Fecha', 'Turno', 'Medio de pago', 'Pedidos', 'Total (Gs)'],
        rows: cashClosing.byPayment.map((row) => [
          cashClosing.dateStr,
          cashShift === 'all' ? 'Todos' : cashShift === 'lunch' ? 'Almuerzo' : 'Cena',
          row.label,
          row.orders,
          row.totalGs,
        ]),
      },
      {
        name: 'Detalle pedidos',
        headers: ['Número', 'Fecha y hora', 'Cliente', 'Canal', 'Medio de pago', 'Total (Gs)'],
        rows: report.validOrders.map((o) => [
          o.orderNumber,
          formatAsuncionDateTime(o.createdAt),
          o.customerName,
          CHANNEL_LABELS[getOrderChannel(o)],
          PAYMENT_LABELS[o.paymentMethod],
          o.totalGs,
        ]),
      },
    ]);
  };

  const getHeatCellClass = (count: number, max: number) => {
    if (count === 0 || max === 0) return 'bg-neutral-100 text-neutral-400';
    const ratio = count / max;
    if (ratio >= 0.8) return 'bg-[#E8590C] text-white font-bold';
    if (ratio >= 0.55) return 'bg-[#F76707]/80 text-white font-semibold';
    if (ratio >= 0.3) return 'bg-orange-300/80 text-neutral-900 font-semibold';
    return 'bg-orange-100 text-orange-900';
  };

  const renderDelta = (pct: number | null, invertGood = false) => {
    if (pct === null) {
      return <span className="text-xs text-neutral-400">Sin base anterior</span>;
    }
    const positive = pct >= 0;
    const isGood = invertGood ? !positive : positive;
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
          isGood ? 'text-emerald-700' : 'text-red-600'
        }`}
      >
        {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
        <span>
          {positive ? '+' : ''}
          {pct}% vs. período anterior
        </span>
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Period Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Reportes
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Rendimiento comercial de {restaurant.name} en hora de Paraguay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-neutral-200/70 p-1">
            {(
              [
                { id: 'today', label: 'Hoy' },
                { id: '7d', label: '7 días' },
                { id: '30d', label: '30 días' },
                { id: 'this_month', label: 'Este mes' },
                { id: 'custom', label: 'Personalizado' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreset(opt.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  preset === opt.id
                    ? 'bg-white text-neutral-950 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleExportExcel}
            className="whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Exportar Excel</span>
          </Button>
        </div>
      </div>

      {/* Custom date range pickers */}
      {preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <label htmlFor="rep-from" className="text-xs font-semibold text-neutral-600">
              Desde
            </label>
            <Input
              id="rep-from"
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="rep-to" className="text-xs font-semibold text-neutral-600">
              Hasta
            </label>
            <Input
              id="rep-to"
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="w-40"
            />
          </div>
        </div>
      )}

      {/* HIGHLIGHTED CARD: "Ahorro del mes" */}
      <section className="rounded-2xl bg-[#16120F] p-6 text-white">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-semibold text-[#FF922B]">
              Ahorro del mes · 0% de comisión por pedido
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance">
              Vendiste{' '}
              <span className="text-[#FF922B] tabular-nums">
                {formatGs(savingsBaseSalesGs)}
              </span>{' '}
              por tu canal propio ({savingsLabelContext}). En una app con{' '}
              <span className="tabular-nums">{commissionPct}%</span> de comisión habrías pagado{' '}
              <span className="underline decoration-[#E8590C] underline-offset-4 tabular-nums">
                {formatGs(estimatedCommissionSavedGs)}
              </span>
              .
            </h2>
            <p className="text-xs text-neutral-400">
              Con Tembiú pagás una mensualidad fija y cada venta directa queda en tu caja.
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-white/15 bg-white/5 p-4 space-y-2">
            <label
              htmlFor="comm-pct"
              className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300"
            >
              <Calculator className="h-3.5 w-3.5 text-[#FF922B]" />
              <span>Comisión a comparar (%)</span>
            </label>
            <div className="flex items-center gap-1.5">
              {[20, 25, 30].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleCommissionChange(v)}
                  className={`min-h-[38px] rounded-lg px-2.5 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                    commissionPct === v
                      ? 'bg-[#E8590C] text-white'
                      : 'bg-white/10 text-neutral-300 hover:bg-white/15'
                  }`}
                >
                  {v}%
                </button>
              ))}
              <input
                id="comm-pct"
                type="number"
                min={5}
                max={45}
                value={commissionPct}
                onChange={(e) => handleCommissionChange(Number(e.target.value) || 25)}
                className="h-[38px] w-16 rounded-lg border border-white/20 bg-white/10 px-2 text-center text-xs font-bold text-white tabular-nums focus:border-[#E8590C] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards with Period-over-Period Comparison */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-neutral-500">Ventas ({bounds.label})</p>
          <p className="mt-1.5 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {formatGs(report.kpis.salesGs)}
          </p>
          <div className="mt-2">{renderDelta(report.kpis.salesDeltaPct)}</div>
        </div>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-neutral-500">Pedidos válidos</p>
          <p className="mt-1.5 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {report.kpis.orderCount}
          </p>
          <div className="mt-2">{renderDelta(report.kpis.ordersDeltaPct)}</div>
        </div>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-neutral-500">Ticket promedio</p>
          <p className="mt-1.5 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {formatGs(report.kpis.avgTicketGs)}
          </p>
          <div className="mt-2">{renderDelta(report.kpis.ticketDeltaPct)}</div>
        </div>

        <div className="rounded-2xl border border-neutral-200/90 bg-white p-5">
          <p className="text-xs font-semibold text-neutral-500">Tiempo promedio de entrega</p>
          <p className="mt-1.5 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {report.kpis.avgDeliveryMinutes !== null
              ? `${report.kpis.avgDeliveryMinutes} min`
              : '—'}
          </p>
          <div className="mt-2">
            {report.kpis.deliveryTimeDeltaMinutes !== null ? (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                  report.kpis.deliveryTimeDeltaMinutes <= 0
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {report.kpis.deliveryTimeDeltaMinutes > 0 ? '+' : ''}
                  {report.kpis.deliveryTimeDeltaMinutes} min vs. período anterior
                </span>
              </span>
            ) : (
              <span className="text-xs text-neutral-400">Calculado en pedidos entregados</span>
            )}
          </div>
        </div>
      </div>

      {/* ROW 1: Daily Sales Chart (Recharts) */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Ventas por día
            </h2>
            <p className="text-xs text-neutral-500">
              Evolución diaria en guaraníes durante {bounds.label.toLowerCase()}.
            </p>
          </div>
          <span className="text-xs font-semibold text-neutral-500 tabular-nums">
            Total: {formatGs(report.kpis.salesGs)}
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={report.dailySales}
              margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="tembiuSalesGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E8590C" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#E8590C" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#737373' }}
                tickLine={false}
                axisLine={{ stroke: '#E5E5E5' }}
              />
              <YAxis
                tickFormatter={formatShortGsAxis}
                tick={{ fontSize: 11, fill: '#737373' }}
                tickLine={false}
                axisLine={false}
                width={52}
              />
              <Tooltip
                formatter={(value: unknown) => [formatGs(Number(value) || 0), 'Ventas']}
                labelFormatter={(lbl) => `Fecha ${lbl}`}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #E5E5E5',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="salesGs"
                stroke="#E8590C"
                strokeWidth={2.5}
                fill="url(#tembiuSalesGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ROW 2: Heatmap Day of Week x Hour */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Mapa de calor · Día de la semana × hora
            </h2>
            <p className="text-xs text-neutral-500">
              Identificá tus horas pico para reforzar cocina y repartidores (hora Paraguay).
            </p>
          </div>
          <div className="text-xs text-neutral-600 tabular-nums">
            {hoveredCell ? (
              <span>
                <strong>
                  {hoveredCell.dayLabel} {String(hoveredCell.hour).padStart(2, '0')}:00
                </strong>{' '}
                · {hoveredCell.orders} {hoveredCell.orders === 1 ? 'pedido' : 'pedidos'} ·{' '}
                {formatGs(hoveredCell.salesGs)}
              </span>
            ) : (
              <span>Pasá el cursor o tocá una celda para ver el detalle</span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[640px] space-y-1.5">
            {/* Hour header */}
            <div className="grid grid-cols-[44px_repeat(15,minmax(0,1fr))] gap-1 text-[11px] text-neutral-500 tabular-nums">
              <div />
              {report.heatmap.hours.map((h) => (
                <div key={h} className="text-center font-medium">
                  {String(h).padStart(2, '0')}h
                </div>
              ))}
            </div>

            {/* 7 Day rows */}
            {report.heatmap.days.map((day) => (
              <div
                key={day.dayOfWeek}
                className="grid grid-cols-[44px_repeat(15,minmax(0,1fr))] gap-1 items-center"
              >
                <span className="text-xs font-semibold text-neutral-600">{day.label}</span>
                {report.heatmap.hours.map((hour) => {
                  const cell = report.heatmap.cells[`${day.dayOfWeek}_${hour}`] ?? {
                    orders: 0,
                    salesGs: 0,
                  };
                  return (
                    <button
                      key={hour}
                      type="button"
                      onMouseEnter={() =>
                        setHoveredCell({
                          dayLabel: day.label,
                          hour,
                          orders: cell.orders,
                          salesGs: cell.salesGs,
                        })
                      }
                      onFocus={() =>
                        setHoveredCell({
                          dayLabel: day.label,
                          hour,
                          orders: cell.orders,
                          salesGs: cell.salesGs,
                        })
                      }
                      onClick={() =>
                        setHoveredCell({
                          dayLabel: day.label,
                          hour,
                          orders: cell.orders,
                          salesGs: cell.salesGs,
                        })
                      }
                      className={`h-8 rounded-md text-[11px] tabular-nums transition-transform hover:scale-[1.04] cursor-pointer ${getHeatCellClass(
                        cell.orders,
                        report.heatmap.maxOrders
                      )}`}
                      title={`${day.label} ${String(hour).padStart(2, '0')}:00 · ${cell.orders} pedidos`}
                    >
                      {cell.orders > 0 ? cell.orders : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 text-[11px] text-neutral-500">
          <span>Menos pedidos</span>
          <span className="h-3 w-4 rounded-xs bg-neutral-100 border border-neutral-200" />
          <span className="h-3 w-4 rounded-xs bg-orange-100" />
          <span className="h-3 w-4 rounded-xs bg-orange-300/80" />
          <span className="h-3 w-4 rounded-xs bg-[#F76707]/80" />
          <span className="h-3 w-4 rounded-xs bg-[#E8590C]" />
          <span>Hora pico</span>
        </div>
      </section>

      {/* ROW 3: Top Products & Sales by Neighborhood (Recharts) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Products */}
        <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Productos más vendidos
            </h2>
            <p className="text-xs text-neutral-500">Top por unidades vendidas en el período.</p>
          </div>

          {report.topProducts.length === 0 ? (
            <p className="py-10 text-center text-xs text-neutral-400">
              Sin ventas registradas en este período.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.topProducts}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#737373' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={140}
                    tick={{ fontSize: 11, fill: '#262626' }}
                  />
                  <Tooltip
                    formatter={(value: unknown, _name, item) => [
                      `${Number(value)} u. · ${formatGs(item.payload.salesGs)}`,
                      'Vendido',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5E5E5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="quantity" fill="#E8590C" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Sales by Neighborhood */}
        <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Ventas por barrio
            </h2>
            <p className="text-xs text-neutral-500">Facturación en guaraníes por zona de entrega.</p>
          </div>

          {report.salesByNeighborhood.length === 0 ? (
            <p className="py-10 text-center text-xs text-neutral-400">
              Sin ventas registradas en este período.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.salesByNeighborhood}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={formatShortGsAxis}
                    tick={{ fontSize: 11, fill: '#737373' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="neighborhood"
                    width={120}
                    tick={{ fontSize: 11, fill: '#262626' }}
                  />
                  <Tooltip
                    formatter={(value: unknown, _name, item) => [
                      `${formatGs(Number(value) || 0)} (${item.payload.orders} pedidos)`,
                      'Ventas',
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5E5E5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="salesGs" fill="#16120F" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* ROW 4: Payment Methods & Channels (Recharts) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Payment Method Donut */}
        <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Ventas por forma de pago
            </h2>
            <p className="text-xs text-neutral-500">Participación sobre el total facturado.</p>
          </div>

          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={report.salesByPayment}
                    dataKey="salesGs"
                    nameKey="label"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {report.salesByPayment.map((entry, idx) => (
                      <Cell key={entry.method} fill={PAYMENT_COLORS[idx % PAYMENT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [formatGs(Number(value) || 0), 'Total']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5E5E5',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3 text-sm tabular-nums">
              {report.salesByPayment.map((row, idx) => (
                <div key={row.method} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-xs"
                      style={{ backgroundColor: PAYMENT_COLORS[idx % PAYMENT_COLORS.length] }}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-neutral-900 truncate">{row.label}</p>
                      <p className="text-xs text-neutral-500">
                        {row.orders} pedidos · {row.sharePct}%
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-neutral-950 shrink-0">
                    {formatGs(row.salesGs)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Sales by Channel */}
        <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Pedidos por canal
            </h2>
            <p className="text-xs text-neutral-500">
              Link directo, QR de mesa y pedidos manuales cargados en mostrador.
            </p>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.salesByChannel}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#262626' }} />
                <YAxis tick={{ fontSize: 11, fill: '#737373' }} allowDecimals={false} />
                <Tooltip
                  formatter={(value: unknown, _name, item) => [
                    `${Number(value)} pedidos · ${formatGs(item.payload.salesGs)}`,
                    'Canal',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E5E5E5',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="orders" radius={[8, 8, 0, 0]} barSize={44}>
                  {report.salesByChannel.map((entry, idx) => (
                    <Cell key={entry.channel} fill={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-neutral-100 pt-3 text-xs tabular-nums">
            {report.salesByChannel.map((c) => (
              <div key={c.channel}>
                <p className="text-neutral-500">{c.label}</p>
                <p className="font-bold text-neutral-950">
                  {c.orders} ({c.sharePct}%) · {formatGs(c.salesGs)}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ROW 5: Cash Closing by Shift (Cierre de caja por turno) */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-5 w-5 text-[#E8590C]" />
            <div>
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Cierre de caja por turno
              </h2>
              <p className="text-xs text-neutral-500">
                Totales por medio de pago para cuadrar tu caja al final del turno.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              value={cashDate}
              onChange={(e) => setCashDate(e.target.value)}
              className="w-40"
            />
            <div className="flex items-center gap-1 rounded-xl bg-neutral-100 p-1">
              {(
                [
                  { id: 'all', label: 'Todo el día' },
                  { id: 'lunch', label: 'Almuerzo (06–16h)' },
                  { id: 'dinner', label: 'Cena (16–06h)' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCashShift(s.id)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    cashShift === s.id
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-semibold text-neutral-500">
                <th className="py-2.5 pr-4">Forma de pago</th>
                <th className="py-2.5 px-4 text-right">Cantidad de pedidos</th>
                <th className="py-2.5 pl-4 text-right">Total cobrado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 tabular-nums">
              {cashClosing.byPayment.map((row) => (
                <tr key={row.method}>
                  <td className="py-3 pr-4 font-semibold text-neutral-900">{row.label}</td>
                  <td className="py-3 px-4 text-right text-neutral-700">{row.orders}</td>
                  <td className="py-3 pl-4 text-right font-bold text-neutral-950">
                    {formatGs(row.totalGs)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-neutral-200 font-extrabold text-neutral-950 tabular-nums">
                <td className="pt-3 pr-4">Total del turno</td>
                <td className="pt-3 px-4 text-right">{cashClosing.totalOrders}</td>
                <td className="pt-3 pl-4 text-right text-base text-[#E8590C]">
                  {formatGs(cashClosing.grossSalesGs)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutral-500 tabular-nums">
          <span>Descuentos otorgados: {formatGs(cashClosing.discountsGs)}</span>
          <span>Envíos cobrados: {formatGs(cashClosing.deliveryFeesGs)}</span>
        </div>
      </section>
    </div>
  );
};
