import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChefHat, ClipboardList, UtensilsCrossed, Store, ShieldCheck } from 'lucide-react';
import { useTembiuStore } from '../store/useTembiuStore';
import { resetDefaultTembiuMetadata } from '../lib/pwa';
import { formatGs } from '../lib/currency';

export const LandingPlaceholderPage: React.FC = () => {
  const restaurants = useTembiuStore((s) => s.restaurants);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  useEffect(() => {
    resetDefaultTembiuMetadata();
  }, []);

  return (
    <div className="min-h-dvh bg-[#F8F9FA] text-neutral-900">
      {/* Clean 3-Zone Top Bar */}
      <header className="border-b border-neutral-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-neutral-950 whitespace-nowrap shrink-0"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8590C] text-lg shadow-sm">
              🍲
            </span>
            <span>Tembiú</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600">
            <Link to="/don-pepe" className="hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0">
              Don Pepe
            </Link>
            <Link to="/pizzeria-bella" className="hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0">
              Pizzería Bella
            </Link>
            <Link to="/panel" className="hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0">
              Panel local
            </Link>
            <Link to="/panel/cocina" className="hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0">
              Cocina
            </Link>
            <Link to="/admin" className="hover:text-neutral-950 transition-colors whitespace-nowrap shrink-0">
              Admin
            </Link>
          </nav>

          <Link
            to="/don-pepe"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E8590C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#C94A07] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Probar menú</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 space-y-12">
        {/* Hero */}
        <section className="max-w-2xl space-y-4">
          <p className="text-sm font-semibold text-[#E8590C]">
            Plataforma de delivery propio para Paraguay
          </p>
          <h1
            className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-neutral-950 leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            Tu delivery propio, sin comisión
          </h1>
          <p className="text-base text-neutral-600 leading-relaxed">
            Menú online white-label, app instalable por restaurante y gestión de pedidos en un solo plan de{' '}
            <strong className="text-neutral-950 tabular-nums">
              {formatGs(platformPricing.monthlyPriceGs)}/mes
            </strong>{' '}
            (oferta lanzamiento{' '}
            <strong className="text-neutral-950 tabular-nums">
              {formatGs(platformPricing.launchMonthlyPriceGs)}/mes
            </strong>{' '}
            por {platformPricing.launchDurationMonths} meses para los primeros{' '}
            {platformPricing.launchMaxRestaurants} locales). 7 días gratis desde tu primer pedido.
          </p>
        </section>

        {/* Demo Storefronts Grid */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-extrabold text-neutral-950">
            Locales de prueba (multi-tenant)
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {restaurants.map((rest) => (
              <div
                key={rest.id}
                className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-5 space-y-4"
              >
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl shadow-sm"
                    style={{ backgroundColor: rest.primaryColor }}
                  >
                    {rest.logoEmoji}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-extrabold text-neutral-950">
                      {rest.name}
                    </h3>
                    <p className="mt-1 text-sm text-neutral-600 leading-relaxed">
                      {rest.description}
                    </p>
                    <p className="mt-2 text-xs text-neutral-500">
                      /{rest.slug} · {rest.city} · Mínimo {formatGs(rest.minOrderGs)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100">
                  <Link
                    to={`/${rest.slug}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                    style={{ backgroundColor: rest.primaryColor }}
                  >
                    <Store className="h-4 w-4" />
                    <span>Abrir menú /{rest.slug}</span>
                  </Link>
                  <Link
                    to={`/${rest.slug}?mesa=4`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                  >
                    <UtensilsCrossed className="h-4 w-4" />
                    <span>Modo mesa (?mesa=4)</span>
                  </Link>
                  <Link
                    to={`/${rest.slug}/mis-pedidos`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                  >
                    <span>Mis pedidos</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Restaurant Panel & Operations Links */}
        <section className="grid gap-4 md:grid-cols-3">
          <Link
            to="/panel"
            className="rounded-2xl border border-neutral-200 bg-white p-5 hover:border-neutral-300 transition-colors space-y-2"
          >
            <ClipboardList className="h-5 w-5 text-[#E8590C]" />
            <h3 className="font-display text-base font-bold text-neutral-950">
              Panel del restaurante (/panel)
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Ingresá con dueno@donpepe.com / 123456 para gestionar pedidos en vivo, alarma sonora, impresión térmica y repartidores.
            </p>
          </Link>

          <Link
            to="/panel/cocina"
            className="rounded-2xl border border-neutral-200 bg-white p-5 hover:border-neutral-300 transition-colors space-y-2"
          >
            <ChefHat className="h-5 w-5 text-[#E8590C]" />
            <h3 className="font-display text-base font-bold text-neutral-950">
              Pantalla de cocina (/panel/cocina)
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Vista pantalla completa sin precios con comandas ordenadas por llegada, cronómetro y botón Listo.
            </p>
          </Link>

          <Link
            to="/admin"
            className="rounded-2xl border border-neutral-200 bg-white p-5 hover:border-neutral-300 transition-colors space-y-2"
          >
            <ShieldCheck className="h-5 w-5 text-[#E8590C]" />
            <h3 className="font-display text-base font-bold text-neutral-950">
              Panel de plataforma (/admin)
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Ingresá con admin@tembiu.com / 123456 para ver MRR, embudo, riesgo de cancelación, facturas, precios, anuncios y auditoría.
            </p>
          </Link>
        </section>
      </main>
    </div>
  );
};
