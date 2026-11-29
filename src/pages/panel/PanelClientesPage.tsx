import React, { useMemo, useState } from 'react';
import { Search, Download, MessageCircle, Users, ChevronRight } from 'lucide-react';
import type { Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  computeCustomerInsights,
  SEGMENT_META,
  type CustomerInsight,
  type CustomerSegment,
} from '../../lib/crm';
import { formatGs } from '../../lib/currency';
import { formatPhonePY } from '../../lib/phone';
import { formatAsuncionDate } from '../../lib/datetime';
import { exportCustomersToCsv } from '../../services/customerService';
import { CustomerDetailDrawer } from '../../components/panel/clientes/CustomerDetailDrawer';
import { CampaignBuilderModal } from '../../components/panel/clientes/CampaignBuilderModal';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';

interface PanelClientesPageProps {
  restaurant: Restaurant;
  readOnly?: boolean;
}

type SegmentFilter = 'all' | Exclude<CustomerSegment, 'regular'> | 'opt_in';

export const PanelClientesPage: React.FC<PanelClientesPageProps> = ({
  restaurant,
  readOnly = false,
}) => {
  const customers = useTembiuStore((s) => s.customers);
  const orders = useTembiuStore((s) => s.orders);
  const coupons = useTembiuStore((s) => s.coupons);

  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [campaignOpen, setCampaignOpen] = useState(false);

  const insights = useMemo(
    () => computeCustomerInsights(restaurant.id, customers, orders),
    [restaurant.id, customers, orders]
  );

  const segmentCounts = useMemo(() => {
    const counts = {
      all: insights.length,
      vip: 0,
      frecuente: 0,
      en_riesgo: 0,
      perdido: 0,
      nuevo: 0,
      opt_in: 0,
    };
    for (const item of insights) {
      if (item.segments.includes('vip')) counts.vip++;
      if (item.segments.includes('frecuente')) counts.frecuente++;
      if (item.segments.includes('en_riesgo')) counts.en_riesgo++;
      if (item.segments.includes('perdido')) counts.perdido++;
      if (item.segments.includes('nuevo')) counts.nuevo++;
      if (item.customer.marketingOptIn) counts.opt_in++;
    }
    return counts;
  }, [insights]);

  const filteredInsights = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return insights
      .filter((item) => {
        if (segmentFilter === 'opt_in') {
          if (!item.customer.marketingOptIn) return false;
        } else if (segmentFilter !== 'all') {
          if (!item.segments.includes(segmentFilter)) return false;
        }
        if (!q) return true;
        const phoneMatch =
          item.customer.phone.includes(q.replace(/\D/g, '')) && q.replace(/\D/g, '').length > 0;
        const nameMatch = item.customer.name.toLowerCase().includes(q);
        const tagMatch = (item.customer.tags ?? []).some((t) => t.toLowerCase().includes(q));
        return nameMatch || phoneMatch || tagMatch;
      })
      .sort((a, b) => b.totalSpentGs - a.totalSpentGs);
  }, [insights, segmentFilter, searchQuery]);

  const selectedInsight: CustomerInsight | null = useMemo(
    () => insights.find((i) => i.customer.id === selectedCustomerId) ?? null,
    [insights, selectedCustomerId]
  );

  const handleExportCsv = () => {
    exportCustomersToCsv(restaurant, customers, orders);
  };

  const filterButtons: Array<{ id: SegmentFilter; label: string; count: number }> = [
    { id: 'all', label: 'Todos', count: segmentCounts.all },
    { id: 'vip', label: 'VIP', count: segmentCounts.vip },
    { id: 'frecuente', label: 'Frecuentes', count: segmentCounts.frecuente },
    { id: 'nuevo', label: 'Nuevos', count: segmentCounts.nuevo },
    { id: 'en_riesgo', label: 'En riesgo', count: segmentCounts.en_riesgo },
    { id: 'perdido', label: 'Perdidos', count: segmentCounts.perdido },
    { id: 'opt_in', label: 'Aceptan promos', count: segmentCounts.opt_in },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Clientes
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Fichas creadas automáticamente por WhatsApp en {restaurant.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            className="whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV</span>
          </Button>
          <Button
            type="button"
            onClick={() => setCampaignOpen(true)}
            className="bg-[#E8590C] hover:bg-[#d14d08] text-white whitespace-nowrap shrink-0"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Campaña WhatsApp</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Total clientes</p>
          <p className="mt-1 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {segmentCounts.all}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {segmentCounts.nuevo} nuevos en 30 días
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Clientes VIP (top 10%)</p>
          <p className="mt-1 text-2xl font-extrabold text-neutral-950 tabular-nums">
            {segmentCounts.vip}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {segmentCounts.frecuente} frecuentes (4+ pedidos)
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Para recuperar</p>
          <p className="mt-1 text-2xl font-extrabold text-orange-700 tabular-nums">
            {segmentCounts.en_riesgo + segmentCounts.perdido}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {segmentCounts.en_riesgo} en riesgo · {segmentCounts.perdido} perdidos
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Con opt-in WhatsApp</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {segmentCounts.opt_in}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {segmentCounts.all > 0
              ? `${Math.round((segmentCounts.opt_in / segmentCounts.all) * 100)}% de tu base`
              : '0%'}
          </p>
        </div>
      </div>

      {/* Filters + Search Toolbar */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
        <div className="border-b border-neutral-200/80 p-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Interactive Segment Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
              {filterButtons.map((btn) => {
                const active = segmentFilter === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setSegmentFilter(btn.id)}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                      active
                        ? 'bg-white text-neutral-950 shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                  >
                    {btn.label} ({btn.count})
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nombre, WhatsApp o tag..."
                className="pl-10"
              />
            </div>
          </div>
        </div>

        {/* Table / Mobile List */}
        {filteredInsights.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
            <Users className="h-9 w-9 text-neutral-300" />
            <p className="mt-3 text-sm font-bold text-neutral-900">
              No encontramos clientes con ese filtro
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Probá limpiar la búsqueda o cambiar el segmento seleccionado.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200/80 bg-neutral-50/70 text-xs font-semibold text-neutral-500">
                    <th className="py-3 pl-5 pr-3">Nombre</th>
                    <th className="py-3 px-3">WhatsApp</th>
                    <th className="py-3 px-3 text-right">Pedidos</th>
                    <th className="py-3 px-3 text-right">Total gastado</th>
                    <th className="py-3 px-3">Último pedido</th>
                    <th className="py-3 pl-3 pr-5">Segmento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {filteredInsights.map((item) => {
                    const seg = SEGMENT_META[item.primarySegment];
                    return (
                      <tr
                        key={item.customer.id}
                        onClick={() => setSelectedCustomerId(item.customer.id)}
                        className="hover:bg-neutral-50/90 transition-colors cursor-pointer"
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="font-semibold text-neutral-950">
                            {item.customer.name}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {item.customer.marketingOptIn ? 'Acepta promos' : 'Sin opt-in'}
                            {item.customer.tags && item.customer.tags.length > 0
                              ? ` · ${item.customer.tags.slice(0, 2).join(', ')}`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-700 tabular-nums whitespace-nowrap">
                          {formatPhonePY(item.customer.phone)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-neutral-900 tabular-nums">
                          {item.totalOrders}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-neutral-950 tabular-nums whitespace-nowrap">
                          {formatGs(item.totalSpentGs)}
                        </td>
                        <td className="py-3 px-3 text-xs text-neutral-600 tabular-nums whitespace-nowrap">
                          {item.lastOrderAt ? formatAsuncionDate(item.lastOrderAt) : '—'}
                          {item.daysSinceLastOrder !== null && (
                            <span className="text-neutral-400">
                              {' '}
                              · hace {item.daysSinceLastOrder}d
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold ${seg.textClass}`}>
                              {item.segments.map((s) => SEGMENT_META[s].label).join(' · ')}
                            </span>
                            <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-neutral-100 md:hidden">
              {filteredInsights.map((item) => {
                const seg = SEGMENT_META[item.primarySegment];
                return (
                  <button
                    key={item.customer.id}
                    type="button"
                    onClick={() => setSelectedCustomerId(item.customer.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-neutral-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-neutral-950 truncate">
                        {item.customer.name}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                        {formatPhonePY(item.customer.phone)} ·{' '}
                        <span className={`font-semibold ${seg.textClass}`}>{seg.label}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                        {item.totalOrders} pedidos · {formatGs(item.totalSpentGs)}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Customer Detail Drawer */}
      <CustomerDetailDrawer
        restaurant={restaurant}
        insight={selectedInsight}
        open={Boolean(selectedInsight)}
        onOpenChange={(open) => {
          if (!open) setSelectedCustomerId(null);
        }}
        readOnly={readOnly}
      />

      {/* Campaign Builder Modal */}
      <CampaignBuilderModal
        open={campaignOpen}
        onClose={() => setCampaignOpen(false)}
        restaurant={restaurant}
        insights={insights}
        coupons={coupons}
      />
    </div>
  );
};
