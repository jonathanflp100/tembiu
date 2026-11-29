import React, { useMemo, useState } from 'react';
import { Search, History } from 'lucide-react';
import { useTembiuStore } from '../../store/useTembiuStore';
import { AUDIT_ACTION_LABELS } from '../../services/adminService';
import { formatAsuncionDateTime } from '../../lib/datetime';
import type { AuditActionType } from '../../types';
import { Input } from '../../components/ui/input';

export const AdminAuditPage: React.FC = () => {
  const auditLogs = useTembiuStore((s) => s.auditLogs);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditActionType>('all');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        entry.targetName.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        AUDIT_ACTION_LABELS[entry.action].toLowerCase().includes(q)
      );
    });
  }, [auditLogs, query, actionFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Registro de auditoría
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Historial completo de quién hizo qué y cuándo en toda la plataforma Tembiú (hora de
            Asunción).
          </p>
        </div>
        <p className="text-xs font-semibold text-neutral-500 tabular-nums">
          {filteredLogs.length} de {auditLogs.length} eventos
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-neutral-200/90 bg-white p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por restaurante, detalle o usuario..."
            className="pl-10"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value as 'all' | AuditActionType)}
          aria-label="Filtrar por tipo de acción"
          className="h-11 rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#E8590C]/30"
        >
          <option value="all">Todas las acciones</option>
          {(Object.keys(AUDIT_ACTION_LABELS) as AuditActionType[]).map((actionKey) => (
            <option key={actionKey} value={actionKey}>
              {AUDIT_ACTION_LABELS[actionKey]}
            </option>
          ))}
        </select>
      </div>

      {/* Audit Table */}
      <section className="rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <History className="mx-auto h-7 w-7 text-neutral-300" />
            <p className="text-sm text-neutral-500">
              No encontramos eventos de auditoría con ese criterio.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-xs font-semibold text-neutral-500">
                  <th className="py-3.5 pl-5 pr-3">Fecha y hora</th>
                  <th className="py-3.5 px-3">Responsable</th>
                  <th className="py-3.5 px-3">Acción</th>
                  <th className="py-3.5 px-3">Objetivo</th>
                  <th className="py-3.5 pl-3 pr-5">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="py-3.5 pl-5 pr-3 text-xs text-neutral-600 whitespace-nowrap tabular-nums align-top">
                      {formatAsuncionDateTime(entry.timestamp)}
                    </td>
                    <td className="py-3.5 px-3 align-top whitespace-nowrap">
                      <p className="text-xs font-bold text-neutral-950">{entry.actorName}</p>
                      <p className="text-[11px] font-mono text-neutral-500">{entry.actorEmail}</p>
                    </td>
                    <td className="py-3.5 px-3 align-top whitespace-nowrap">
                      <span
                        className={`text-xs font-bold ${
                          entry.action === 'suspend_restaurant' ||
                          entry.action === 'reject_invoice_receipt' ||
                          entry.action === 'delete_announcement'
                            ? 'text-red-700'
                            : entry.action === 'impersonate_restaurant'
                            ? 'text-[#E8590C]'
                            : entry.action === 'verify_invoice_payment' ||
                              entry.action === 'record_manual_payment' ||
                              entry.action === 'reactivate_restaurant'
                            ? 'text-emerald-700'
                            : 'text-neutral-900'
                        }`}
                      >
                        {AUDIT_ACTION_LABELS[entry.action]}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top font-semibold text-neutral-900 whitespace-nowrap">
                      {entry.targetName}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 align-top text-xs text-neutral-600 leading-relaxed max-w-md">
                      {entry.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
