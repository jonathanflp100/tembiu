import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, TrendingDown } from 'lucide-react';
import { formatGs } from '../../lib/currency';

interface SavingsCalculatorProps {
  monthlyPriceGs: number;
  launchPriceGs: number;
  launchSlotsRemaining: number;
}

const SALES_PRESETS = [
  { label: 'Gs. 15M', value: 15_000_000 },
  { label: 'Gs. 30M', value: 30_000_000 },
  { label: 'Gs. 60M', value: 60_000_000 },
  { label: 'Gs. 100M', value: 100_000_000 },
];

const COMMISSION_PRESETS = [20, 25, 28, 30];

export const SavingsCalculator: React.FC<SavingsCalculatorProps> = ({
  monthlyPriceGs,
  launchPriceGs,
  launchSlotsRemaining,
}) => {
  const [monthlySalesGs, setMonthlySalesGs] = useState<number>(30_000_000);
  const [commissionPct, setCommissionPct] = useState<number>(25);

  const currentCommissionGs = Math.round((monthlySalesGs * commissionPct) / 100);
  const tembiuMonthlyGs = monthlyPriceGs;
  const monthlySavingsGs = Math.max(0, currentCommissionGs - tembiuMonthlyGs);
  const annualSavingsGs = monthlySavingsGs * 12;

  const tembiuLaunchSavingsYear = Math.max(0, currentCommissionGs - launchPriceGs) * 12;

  const maxBar = Math.max(currentCommissionGs, tembiuMonthlyGs, 1);
  const tembiuBarPct = Math.max(4, Math.round((tembiuMonthlyGs / maxBar) * 100));

  const handleSalesInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setMonthlySalesGs(0);
      return;
    }
    const parsed = Math.min(500_000_000, parseInt(digits, 10));
    setMonthlySalesGs(parsed);
  };

  return (
    <section id="calculadora" className="scroll-mt-20 border-t border-neutral-200/80 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
            Calculadora de ahorro
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
            ¿Cuánto ahorrás?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-neutral-600">
            Poné cuánto vendés por mes en apps de delivery y la comisión que te descuentan.
            Mirá la diferencia real en tu bolsillo.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Controls Column */}
          <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-6 sm:p-8 lg:col-span-6">
            <div className="space-y-8">
              {/* Monthly Sales */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="calc-monthly-sales"
                    className="text-sm font-bold text-neutral-900"
                  >
                    Tus ventas mensuales por apps
                  </label>
                  <span className="font-display text-xl font-extrabold tabular-nums text-neutral-950">
                    {formatGs(monthlySalesGs)}
                  </span>
                </div>

                <div className="mt-3 flex items-center rounded-xl border border-neutral-300 bg-white px-3.5 focus-within:border-[#E8590C] focus-within:ring-2 focus-within:ring-[#E8590C]/15">
                  <span className="text-sm font-bold text-neutral-500">Gs.</span>
                  <input
                    id="calc-monthly-sales"
                    type="text"
                    inputMode="numeric"
                    value={monthlySalesGs > 0 ? monthlySalesGs.toLocaleString('es-PY') : ''}
                    onChange={(e) => handleSalesInputChange(e.target.value)}
                    placeholder="30.000.000"
                    className="h-12 w-full bg-transparent px-2.5 text-base font-bold tabular-nums text-neutral-950 outline-none"
                  />
                </div>

                <input
                  type="range"
                  aria-label="Ventas mensuales en guaraníes"
                  min={5_000_000}
                  max={150_000_000}
                  step={1_000_000}
                  value={Math.min(150_000_000, Math.max(5_000_000, monthlySalesGs))}
                  onChange={(e) => setMonthlySalesGs(Number(e.target.value))}
                  className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-lg bg-neutral-200 accent-[#E8590C]"
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  {SALES_PRESETS.map((preset) => {
                    const active = monthlySalesGs === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setMonthlySalesGs(preset.value)}
                        className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'border-[#16120F] bg-[#16120F] text-white'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Commission % */}
              <div className="border-t border-neutral-200/80 pt-7">
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="calc-commission-pct"
                    className="text-sm font-bold text-neutral-900"
                  >
                    Comisión que pagás hoy por pedido
                  </label>
                  <span className="font-display text-xl font-extrabold tabular-nums text-[#E8590C]">
                    {commissionPct}%
                  </span>
                </div>

                <input
                  id="calc-commission-pct"
                  type="range"
                  min={10}
                  max={35}
                  step={1}
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(Number(e.target.value))}
                  className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-lg bg-neutral-200 accent-[#E8590C]"
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  {COMMISSION_PRESETS.map((pct) => {
                    const active = commissionPct === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setCommissionPct(pct)}
                        className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'border-[#E8590C] bg-[#E8590C] text-white'
                            : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="mt-7 text-xs leading-relaxed text-neutral-500">
              Cálculo estimado sobre el monto bruto mensual que pasa por aplicaciones con comisión.
              Con Tembiú pagás siempre lo mismo, vendas 100 o 5.000 pedidos al mes.
            </p>
          </div>

          {/* Results Column */}
          <div className="flex flex-col justify-between rounded-2xl bg-[#16120F] p-6 text-white sm:p-8 lg:col-span-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-400">
                Comparativa mensual
              </p>

              {/* Visual Bar Comparison */}
              <div className="mt-5 space-y-5">
                <div>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-neutral-300">
                      Pagás hoy en comisiones ({commissionPct}%)
                    </span>
                    <span className="font-display text-lg font-extrabold tabular-nums text-red-400">
                      {formatGs(currentCommissionGs)}
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-red-500/80 transition-all duration-300" />
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-neutral-300">
                      Con Tembiú (mensualidad fija, 0% comisión)
                    </span>
                    <span className="font-display text-lg font-extrabold tabular-nums text-white">
                      {formatGs(tembiuMonthlyGs)}
                    </span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#E8590C] transition-all duration-300"
                      style={{ width: `${tembiuBarPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Savings Highlight */}
              <div className="mt-8 grid gap-5 border-t border-white/10 pt-7 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                    Ahorrás por mes
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-emerald-400 sm:text-4xl">
                    {formatGs(monthlySavingsGs)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                    Ahorrás en 1 año
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#FF924C] sm:text-4xl">
                    {formatGs(annualSavingsGs)}
                  </p>
                </div>
              </div>

              {launchSlotsRemaining > 0 && currentCommissionGs > launchPriceGs && (
                <div className="mt-6 flex items-start gap-2.5 border-t border-white/10 pt-5 text-xs text-neutral-300">
                  <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-[#FF924C]" />
                  <span>
                    Con la oferta de lanzamiento a{' '}
                    <strong className="text-white tabular-nums">{formatGs(launchPriceGs)}/mes</strong>{' '}
                    por 12 meses, tu ahorro anual sube a{' '}
                    <strong className="text-emerald-400 tabular-nums">
                      {formatGs(tembiuLaunchSavingsYear)}
                    </strong>
                    .
                  </span>
                </div>
              )}
            </div>

            <div className="mt-8">
              <Link
                to="/registro"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E8590C] px-6 text-sm font-bold text-white transition-colors hover:bg-[#C94A07]"
              >
                <span>Empezá a ahorrar · Crear mi menú gratis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-2.5 text-center text-xs text-neutral-400">
                Sin tarjeta de crédito · Probalo gratis 7 días desde tu primer pedido
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
