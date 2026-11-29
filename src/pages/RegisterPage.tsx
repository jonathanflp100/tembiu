import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { useTembiuStore } from '../store/useTembiuStore';
import { registerNewRestaurantAccount } from '../services';
import { computeAdminDashboardMetrics } from '../lib/adminAnalytics';
import { formatGs } from '../lib/currency';
import { formatPhonePY } from '../lib/phone';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Step1BrandPreview } from '../components/onboarding/Step1BrandPreview';
import { Step2MenuImport } from '../components/onboarding/Step2MenuImport';
import { Step3HoursAndZone } from '../components/onboarding/Step3HoursAndZone';
import { Step4Payments } from '../components/onboarding/Step4Payments';
import { OnboardingCompleteScreen } from '../components/onboarding/OnboardingCompleteScreen';

type WizardStep = 0 | 1 | 2 | 3 | 4 | 5;

const WIZARD_STEPS: Array<{ num: 1 | 2 | 3 | 4; label: string }> = [
  { num: 1, label: 'Logo y color' },
  { num: 2, label: 'Tu menú' },
  { num: 3, label: 'Horarios y zona' },
  { num: 4, label: 'Pagos' },
];

export const RegisterPage: React.FC = () => {
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const orders = useTembiuStore((s) => s.orders);
  const products = useTembiuStore((s) => s.products);
  const invoices = useTembiuStore((s) => s.invoices);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const [step, setStep] = useState<WizardStep>(0);
  const [createdRestaurantId, setCreatedRestaurantId] = useState<string | null>(null);

  // Account creation form state (Step 0)
  const [restaurantName, setRestaurantName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submittingAccount, setSubmittingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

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

  const activeRestaurant = useMemo(
    () => restaurants.find((r) => r.id === createdRestaurantId) ?? null,
    [restaurants, createdRestaurantId]
  );

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError(null);
    setSubmittingAccount(true);
    try {
      const result = await registerNewRestaurantAccount({
        restaurantName,
        whatsapp,
        email,
        password,
      });
      setCreatedRestaurantId(result.restaurant.id);
      setStep(1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : 'No pudimos crear tu cuenta.');
    } finally {
      setSubmittingAccount(false);
    }
  };

  const goToStep = (next: WizardStep) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh bg-[#F7F6F3] text-neutral-900">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8590C] text-lg">
              🍲
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
              Tembiú
            </span>
          </Link>

          {step === 0 ? (
            <Link
              to="/panel"
              className="text-sm font-bold text-neutral-600 transition-colors hover:text-neutral-950"
            >
              ¿Ya tenés cuenta? Ingresá
            </Link>
          ) : step < 5 && activeRestaurant ? (
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-500">
              <span className="hidden sm:inline">{activeRestaurant.name}</span>
              <span className="text-neutral-300 hidden sm:inline">·</span>
              <span className="text-[#E8590C]">Paso {step} de 4</span>
            </div>
          ) : (
            <Link
              to="/panel/pedidos"
              className="text-sm font-bold text-[#E8590C] hover:underline"
            >
              Ir a mi panel →
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* STEP 0: Account Creation */}
        {step === 0 && (
          <div className="mx-auto max-w-5xl">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left Value Summary */}
              <div className="space-y-6 lg:col-span-5 lg:pt-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
                    Empezá hoy sin riesgo
                  </p>
                  <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                    Creá tu menú gratis en minutos
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                    Después de crear tu cuenta te guiamos en 4 pasos rápidos: logo y color, carga
                    de tu carta con IA, horarios y zona en el mapa, y tus formas de pago.
                  </p>
                </div>

                {metrics.launchSlotsRemaining > 0 && (
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/80 p-4">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#E8590C]">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>Oferta de lanzamiento disponible</span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-neutral-900">
                      Quedan {metrics.launchSlotsRemaining}{' '}
                      {metrics.launchSlotsRemaining === 1 ? 'lugar' : 'lugares'} a{' '}
                      <span className="tabular-nums">
                        {formatGs(platformPricing.launchMonthlyPriceGs)}/mes
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      Precio fijo asegurado por {platformPricing.launchDurationMonths} meses
                      (en lugar de {formatGs(platformPricing.monthlyPriceGs)}/mes).
                    </p>
                  </div>
                )}

                <ul className="space-y-3 text-sm text-neutral-700">
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E8590C]" />
                    <span>
                      <strong>Probalo gratis 7 días desde tu primer pedido.</strong> No pedimos
                      tarjeta para crear tu cuenta.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#E8590C]" />
                    <span>
                      <strong>0% comisión por pedido.</strong> Cobrás el 100% directo al cliente.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#E8590C]" />
                    <span>
                      <strong>Importá tu menú con IA</strong> pegando texto o subiendo una foto.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Right Account Form */}
              <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
                <h2 className="font-display text-xl font-extrabold text-neutral-950">
                  Datos de tu restaurante
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Con este correo vas a entrar siempre a tu panel de pedidos.
                </p>

                {accountError && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                    {accountError}
                  </div>
                )}

                <form onSubmit={handleCreateAccount} className="mt-5 space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-name">Nombre del restaurante</Label>
                    <div className="relative">
                      <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <Input
                        id="reg-name"
                        type="text"
                        required
                        value={restaurantName}
                        onChange={(e) => setRestaurantName(e.target.value)}
                        placeholder="Ej. Empanadas Ña Marta"
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-whatsapp">WhatsApp del local (+595)</Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <Input
                        id="reg-whatsapp"
                        type="tel"
                        inputMode="numeric"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(formatPhonePY(e.target.value))}
                        placeholder="0981 234 567"
                        className="pl-10 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-email">Correo electrónico</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <Input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="dueno@tulocal.com"
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password">Contraseña (mínimo 6 caracteres)</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <Input
                        id="reg-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="pl-10"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={submittingAccount}
                    className="mt-2 min-h-[52px] w-full bg-[#E8590C] text-base font-bold text-white hover:bg-[#C94A07]"
                  >
                    <span>
                      {submittingAccount ? 'Creando tu cuenta...' : 'Crear cuenta y armar mi menú'}
                    </span>
                    <ArrowRight className="h-5 w-5" />
                  </Button>
                </form>

                <p className="mt-4 text-center text-xs text-neutral-500">
                  Al registrarte empezás en modo prueba gratuita. Podés cancelar en cualquier
                  momento.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STEPS 1..4 PROGRESS STEPPER */}
        {step >= 1 && step <= 4 && activeRestaurant && (
          <div className="space-y-7">
            <nav aria-label="Pasos de configuración" className="mx-auto max-w-3xl">
              <ol className="grid grid-cols-4 gap-2 sm:gap-4">
                {WIZARD_STEPS.map((s) => {
                  const isDone = step > s.num;
                  const isCurrent = step === s.num;
                  return (
                    <li key={s.num}>
                      <button
                        type="button"
                        onClick={() => {
                          if (s.num <= step) goToStep(s.num);
                        }}
                        disabled={s.num > step}
                        className={`flex min-h-[44px] w-full flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors sm:flex-row sm:gap-2 ${
                          isCurrent
                            ? 'border-[#E8590C] bg-white text-neutral-950 shadow-xs'
                            : isDone
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 cursor-pointer hover:bg-emerald-50'
                            : 'border-neutral-200 bg-white/60 text-neutral-400 cursor-not-allowed'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                            isCurrent
                              ? 'bg-[#E8590C] text-white'
                              : isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-neutral-200 text-neutral-500'
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : s.num}
                        </span>
                        <span className="mt-1 text-[11px] font-bold sm:mt-0 sm:text-xs">
                          {s.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {step === 1 && (
              <Step1BrandPreview restaurant={activeRestaurant} onNext={() => goToStep(2)} />
            )}

            {step === 2 && (
              <Step2MenuImport
                restaurant={activeRestaurant}
                onBack={() => goToStep(1)}
                onNext={() => goToStep(3)}
              />
            )}

            {step === 3 && (
              <Step3HoursAndZone
                restaurant={activeRestaurant}
                onBack={() => goToStep(2)}
                onNext={() => goToStep(4)}
              />
            )}

            {step === 4 && (
              <Step4Payments
                restaurant={activeRestaurant}
                onBack={() => goToStep(3)}
                onComplete={() => goToStep(5)}
              />
            )}
          </div>
        )}

        {/* FINAL CELEBRATION SCREEN */}
        {step === 5 && activeRestaurant && (
          <OnboardingCompleteScreen restaurant={activeRestaurant} />
        )}
      </main>
    </div>
  );
};
