import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, Save } from 'lucide-react';
import { useTembiuStore } from '../../store/useTembiuStore';
import { updatePlatformPricing } from '../../services/adminService';
import { INITIAL_PLATFORM_PRICING } from '../../mock/adminSeed';
import { formatGs } from '../../lib/currency';
import { formatAsuncionDateTime } from '../../lib/datetime';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

export const AdminPricingPage: React.FC = () => {
  const platformPricing = useTembiuStore((s) => s.platformPricing);
  const subscriptions = useTembiuStore((s) => s.subscriptions);

  const [monthlyPriceGs, setMonthlyPriceGs] = useState(String(platformPricing.monthlyPriceGs));
  const [annualPriceGs, setAnnualPriceGs] = useState(String(platformPricing.annualPriceGs));
  const [extraBranchMonthlyGs, setExtraBranchMonthlyGs] = useState(
    String(platformPricing.extraBranchMonthlyGs)
  );
  const [launchMonthlyPriceGs, setLaunchMonthlyPriceGs] = useState(
    String(platformPricing.launchMonthlyPriceGs)
  );
  const [launchMaxRestaurants, setLaunchMaxRestaurants] = useState(
    String(platformPricing.launchMaxRestaurants)
  );
  const [launchDurationMonths, setLaunchDurationMonths] = useState(
    String(platformPricing.launchDurationMonths)
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const parsed = useMemo(() => {
    const monthly = Math.max(0, Math.round(Number(monthlyPriceGs) || 0));
    const annual = Math.max(0, Math.round(Number(annualPriceGs) || 0));
    const branch = Math.max(0, Math.round(Number(extraBranchMonthlyGs) || 0));
    const launch = Math.max(0, Math.round(Number(launchMonthlyPriceGs) || 0));
    const maxSlots = Math.max(1, Math.round(Number(launchMaxRestaurants) || 20));
    const months = Math.max(1, Math.round(Number(launchDurationMonths) || 12));
    const annualSavings = Math.max(0, monthly * 12 - annual);
    return { monthly, annual, branch, launch, maxSlots, months, annualSavings };
  }, [
    monthlyPriceGs,
    annualPriceGs,
    extraBranchMonthlyGs,
    launchMonthlyPriceGs,
    launchMaxRestaurants,
    launchDurationMonths,
  ]);

  const launchSlotsUsed = useMemo(
    () =>
      subscriptions.filter(
        (s) =>
          s.status !== 'cancelled' &&
          (s.is_launch_offer ||
            (s.launch_price_until && new Date(s.launch_price_until).getTime() > Date.now()))
      ).length,
    [subscriptions]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePlatformPricing({
      monthlyPriceGs: parsed.monthly,
      annualPriceGs: parsed.annual,
      extraBranchMonthlyGs: parsed.branch,
      launchMonthlyPriceGs: parsed.launch,
      launchMaxRestaurants: parsed.maxSlots,
      launchDurationMonths: parsed.months,
    });
    setSavedNotice(
      'Precios actualizados. Los nuevos valores ya se reflejan en los paneles y en el registro de auditoría.'
    );
  };

  const handleRestoreDefaults = () => {
    setMonthlyPriceGs(String(INITIAL_PLATFORM_PRICING.monthlyPriceGs));
    setAnnualPriceGs(String(INITIAL_PLATFORM_PRICING.annualPriceGs));
    setExtraBranchMonthlyGs(String(INITIAL_PLATFORM_PRICING.extraBranchMonthlyGs));
    setLaunchMonthlyPriceGs(String(INITIAL_PLATFORM_PRICING.launchMonthlyPriceGs));
    setLaunchMaxRestaurants(String(INITIAL_PLATFORM_PRICING.launchMaxRestaurants));
    setLaunchDurationMonths(String(INITIAL_PLATFORM_PRICING.launchDurationMonths));
    setSavedNotice(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Precios del plan único
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Un solo plan todo incluido, mensualidad fija en guaraníes y 0% de comisión por pedido.
          </p>
        </div>
        <p className="text-xs text-neutral-500 tabular-nums">
          Último cambio: {formatAsuncionDateTime(platformPricing.updatedAt)}
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Editable Pricing Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-6"
        >
          <div className="space-y-4">
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Tarifas estándar
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="price-monthly">Plan mensual (Gs.)</Label>
                <Input
                  id="price-monthly"
                  type="number"
                  min={0}
                  step={5000}
                  value={monthlyPriceGs}
                  onChange={(e) => {
                    setMonthlyPriceGs(e.target.value);
                    setSavedNotice(null);
                  }}
                  required
                />
                <p className="text-xs text-neutral-500 tabular-nums">
                  Se muestra como <strong>{formatGs(parsed.monthly)}/mes</strong>
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="price-annual">Plan anual (Gs.)</Label>
                <Input
                  id="price-annual"
                  type="number"
                  min={0}
                  step={10000}
                  value={annualPriceGs}
                  onChange={(e) => {
                    setAnnualPriceGs(e.target.value);
                    setSavedNotice(null);
                  }}
                  required
                />
                <p className="text-xs text-neutral-500 tabular-nums">
                  Ahorro vs 12 meses: <strong>{formatGs(parsed.annualSavings)}</strong>
                </p>
              </div>
            </div>

            <div className="space-y-1.5 max-w-sm">
              <Label htmlFor="price-branch">Sucursal adicional (Gs. / mes)</Label>
              <Input
                id="price-branch"
                type="number"
                min={0}
                step={5000}
                value={extraBranchMonthlyGs}
                onChange={(e) => {
                  setExtraBranchMonthlyGs(e.target.value);
                  setSavedNotice(null);
                }}
                required
              />
              <p className="text-xs text-neutral-500 tabular-nums">
                Cada sucursal extra suma <strong>{formatGs(parsed.branch)}/mes</strong>
              </p>
            </div>
          </div>

          <div className="border-t border-neutral-100 pt-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-neutral-950">
                Oferta de lanzamiento
              </h2>
              <p className="text-xs text-neutral-500">
                Precio promocional fijo para los primeros locales que se sumen a Tembiú.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="price-launch">Mensual oferta (Gs.)</Label>
                <Input
                  id="price-launch"
                  type="number"
                  min={0}
                  step={5000}
                  value={launchMonthlyPriceGs}
                  onChange={(e) => {
                    setLaunchMonthlyPriceGs(e.target.value);
                    setSavedNotice(null);
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="launch-slots">Cupo máximo locales</Label>
                <Input
                  id="launch-slots"
                  type="number"
                  min={1}
                  max={500}
                  value={launchMaxRestaurants}
                  onChange={(e) => {
                    setLaunchMaxRestaurants(e.target.value);
                    setSavedNotice(null);
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="launch-months">Duración (meses)</Label>
                <Input
                  id="launch-months"
                  type="number"
                  min={1}
                  max={36}
                  value={launchDurationMonths}
                  onChange={(e) => {
                    setLaunchDurationMonths(e.target.value);
                    setSavedNotice(null);
                  }}
                  required
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
            <Button type="button" variant="outline" onClick={handleRestoreDefaults}>
              <RotateCcw className="h-4 w-4" />
              <span>Restaurar valores base</span>
            </Button>

            <Button type="submit" className="bg-[#E8590C] hover:bg-[#d14d08] text-white">
              <Save className="h-4 w-4" />
              <span>Guardar precios</span>
            </Button>
          </div>
        </form>

        {/* Live Preview Card */}
        <aside className="lg:col-span-5 rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#E8590C]">Vista previa para restaurantes</p>
            <h2 className="mt-1 font-display text-xl font-extrabold text-neutral-950">
              Tembiú · Todo incluido
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              0% de comisión por pedido · 7 días gratis desde el primer pedido.
            </p>
          </div>

          <div className="space-y-3 border-t border-neutral-100 pt-4 text-sm tabular-nums">
            <div className="flex items-baseline justify-between">
              <span className="text-neutral-600">Plan mensual regular</span>
              <strong className="text-neutral-950">{formatGs(parsed.monthly)} / mes</strong>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-neutral-600">Plan anual</span>
              <strong className="text-neutral-950">{formatGs(parsed.annual)} / año</strong>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-neutral-600">Sucursal extra</span>
              <strong className="text-neutral-950">+{formatGs(parsed.branch)} / mes</strong>
            </div>
          </div>

          <div className="rounded-xl border border-orange-200 bg-orange-50/80 p-4 space-y-2 tabular-nums">
            <p className="text-xs font-bold text-[#E8590C]">Oferta de lanzamiento vigente</p>
            <p className="font-display text-2xl font-extrabold text-neutral-950">
              {formatGs(parsed.launch)}{' '}
              <span className="text-xs font-semibold text-neutral-600">/ mes</span>
            </p>
            <p className="text-xs text-neutral-700">
              Para los primeros <strong>{parsed.maxSlots}</strong> locales durante{' '}
              <strong>{parsed.months} meses</strong>.
            </p>
            <p className="text-xs font-semibold text-neutral-800 pt-1">
              Cupos ocupados: {launchSlotsUsed} de {parsed.maxSlots} · Quedan{' '}
              {Math.max(0, parsed.maxSlots - launchSlotsUsed)} disponibles
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
