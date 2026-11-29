import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { useTembiuStore } from '../store/useTembiuStore';
import { computeAdminDashboardMetrics } from '../lib/adminAnalytics';
import { formatGs } from '../lib/currency';
import { buildWhatsAppUrl } from '../lib/phone';
import { SavingsCalculator } from '../components/landing/SavingsCalculator';
import { ProductStepScreens } from '../components/landing/ProductStepScreens';

const TEMBIU_SUPPORT_WHATSAPP = '0981555000';

const INCLUDED_FEATURES = [
  'Menú online propio con tu logo, colores y enlace exclusivo',
  'App instalable (PWA) para tus clientes sin pasar por tiendas',
  'Pedidos ilimitados con 0% de comisión sobre tus ventas',
  'Zonas de delivery dibujadas en mapa o tarifa automática por km',
  'Panel de pedidos con alarma sonora, pantalla de cocina y tickets 58/80mm',
  'Base de clientes automática (CRM), segmentos y campañas por WhatsApp',
  'Cupones, promos 2x1 por horario y tarjeta de sellos de fidelidad',
  'Importación de tu carta con inteligencia artificial desde texto o foto',
  'Códigos QR descargables para mesas, cajas y folletos',
  'Reportes de ventas, horarios pico y ahorro frente a apps de terceros',
];

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: '¿Tengo que dejar PedidosYa o Monchis?',
    answer:
      'Para nada. Podés usar esas apps para conseguir clientes nuevos y poner un sticker con el QR de tu menú Tembiú en cada bolsa que entregás. Así, la segunda vez que te pidan lo hacen directo con vos, ahorrás la comisión y el cliente paga mejor precio.',
  },
  {
    question: '¿Mis clientes tienen que descargar algo?',
    answer:
      'No. Abren tu enlace desde Instagram, WhatsApp o escaneando tu QR y piden directo en el navegador del celular en menos de un minuto. Y si quieren, después del pedido pueden instalar tu tienda en su pantalla de inicio con un toque.',
  },
  {
    question: '¿Cobran comisión por pedido?',
    answer:
      'Nunca. Pagás una única mensualidad fija sin importar si recibís 50 o 5.000 pedidos al mes. El 100% de cada venta queda en tu negocio.',
  },
  {
    question: '¿Quién cobra el pedido?',
    answer:
      'Vos cobrás directo al cliente, sin intermediarios ni retenciones de días. Tus clientes te pagan en efectivo al repartidor, por transferencia directa a tu cuenta/alias bancario (con comprobante adjunto en el pedido) o con tu POS contra entrega.',
  },
  {
    question: '¿Y si no sé de tecnología?',
    answer:
      'Diseñamos Tembiú para cocinas y locales reales de Paraguay. En el registro podés sacarle una foto a tu carta y la inteligencia artificial arma tu menú sola. Además, tenés soporte directo por WhatsApp con gente de acá para ayudarte a arrancar.',
  },
  {
    question: '¿Puedo cancelar?',
    answer:
      'Sí, cuando quieras y sin multas ni contratos largos. Si decidís cancelar, podés descargar toda tu lista de clientes en CSV con un clic porque los datos siempre son tuyos.',
  },
];

export const LandingPage: React.FC = () => {
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const orders = useTembiuStore((s) => s.orders);
  const products = useTembiuStore((s) => s.products);
  const invoices = useTembiuStore((s) => s.invoices);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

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

  const whatsappContactHref = buildWhatsAppUrl(
    TEMBIU_SUPPORT_WHATSAPP,
    'Hola equipo de Tembiú, quiero consultar sobre el delivery propio para mi restaurante.'
  );

  return (
    <div className="min-h-dvh bg-[#FAFAF8] text-neutral-900">
      {/* Top Navigation — Strict 3-zone contract */}
      <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8590C] text-lg shadow-xs">
              🍲
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
              Tembiú
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-sm font-semibold text-neutral-600 md:flex"
          >
            <a href="#como-funciona" className="whitespace-nowrap transition-colors hover:text-neutral-950">
              Cómo funciona
            </a>
            <a href="#calculadora" className="whitespace-nowrap transition-colors hover:text-neutral-950">
              Calculadora
            </a>
            <a href="#precio" className="whitespace-nowrap transition-colors hover:text-neutral-950">
              Precio
            </a>
            <a href="#preguntas" className="whitespace-nowrap transition-colors hover:text-neutral-950">
              Preguntas
            </a>
            <Link to="/panel" className="whitespace-nowrap transition-colors hover:text-neutral-950">
              Ingresar
            </Link>
          </nav>

          <Link
            to="/registro"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#E8590C] px-4 text-sm font-bold text-white transition-colors hover:bg-[#C94A07] sm:px-5"
          >
            Crear mi menú gratis
          </Link>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="bg-white pb-16 pt-12 sm:pb-24 sm:pt-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
              {/* Left Headline & CTA */}
              <div className="lg:col-span-6">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
                  Plataforma de delivery para restaurantes de Paraguay
                </p>
                <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-neutral-950 sm:text-5xl lg:text-[3.5rem]">
                  Tu delivery propio, sin comisión
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg">
                  Te damos tu menú online con tu marca, tu app instalable y tu panel de pedidos en
                  vivo por una mensualidad fija. Sin porcentajes por pedido y cobrando directo a
                  tus clientes.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    to="/registro"
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#E8590C] px-7 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#C94A07]"
                  >
                    <span>Crear mi menú gratis</span>
                    <ArrowRight className="h-5 w-5" />
                  </Link>

                  <Link
                    to="/don-pepe"
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-bold text-neutral-800 transition-colors hover:border-neutral-400 hover:bg-neutral-50"
                  >
                    <Store className="h-4 w-4 text-[#E8590C]" />
                    <span>Ver menú de ejemplo</span>
                  </Link>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-neutral-500">
                  <span>Probalo gratis 7 días desde tu primer pedido</span>
                  <span className="text-neutral-300">·</span>
                  <span>0% comisión por venta</span>
                  <span className="text-neutral-300">·</span>
                  <span>Precios en guaraníes</span>
                </div>
              </div>

              {/* Right Authentic Product Preview */}
              <div className="lg:col-span-6">
                <div className="relative rounded-3xl border border-neutral-200/90 bg-[#F7F6F3] p-5 sm:p-7">
                  {/* Live Storefront Mini Preview */}
                  <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between bg-[#16120F] px-4 py-3 text-white">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8590C] text-base">
                          🌯
                        </span>
                        <div>
                          <p className="font-display text-sm font-extrabold leading-tight">
                            Lomitería Don Pepe
                          </p>
                          <p className="text-[11px] text-neutral-400">
                            Asunción · Delivery propio
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-400">Abierto</span>
                    </div>

                    <div className="divide-y divide-neutral-100 px-4">
                      {[
                        {
                          emoji: '🌯',
                          name: 'Lomito Árabe Completo',
                          desc: 'Carne a la plancha, queso, salsa de ajo',
                          price: 38000,
                        },
                        {
                          emoji: '🍔',
                          name: 'Hamburguesa Doble Cheddar',
                          desc: 'Doble carne 160g, panceta y papas',
                          price: 44000,
                        },
                        {
                          emoji: '🍟',
                          name: 'Papas con Cheddar y Verdeo',
                          desc: 'Porción grande para compartir',
                          price: 28000,
                        },
                      ].map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-neutral-950">
                              {item.name}
                            </p>
                            <p className="truncate text-xs text-neutral-500">{item.desc}</p>
                            <p className="mt-0.5 text-xs font-extrabold tabular-nums text-[#E8590C]">
                              {formatGs(item.price)}
                            </p>
                          </div>
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-2xl">
                            {item.emoji}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-neutral-100 bg-neutral-50/80 px-4 py-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-600">
                          Comisión de este pedido
                        </span>
                        <span className="font-display text-sm font-extrabold tabular-nums text-emerald-700">
                          {formatGs(0)} (100% para tu local)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Summary Strip (non-overlapping, anchored cleanly inside frame) */}
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-neutral-200 bg-white px-3.5 py-3">
                      <p className="text-[11px] font-semibold text-neutral-500">Comisión</p>
                      <p className="mt-0.5 font-display text-lg font-extrabold tabular-nums text-neutral-950">
                        0%
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-200 bg-white px-3.5 py-3">
                      <p className="text-[11px] font-semibold text-neutral-500">Plan único</p>
                      <p className="mt-0.5 font-display text-lg font-extrabold tabular-nums text-neutral-950">
                        {formatGs(platformPricing.monthlyPriceGs)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-neutral-200 bg-white px-3.5 py-3">
                      <p className="text-[11px] font-semibold text-neutral-500">Prueba gratis</p>
                      <p className="mt-0.5 font-display text-lg font-extrabold text-[#E8590C]">
                        7 días
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Savings Calculator */}
        <SavingsCalculator
          monthlyPriceGs={platformPricing.monthlyPriceGs}
          launchPriceGs={platformPricing.launchMonthlyPriceGs}
          launchSlotsRemaining={metrics.launchSlotsRemaining}
        />

        {/* How It Works in 3 Steps */}
        <ProductStepScreens />

        {/* Single Plan "Todo incluido" */}
        <section id="precio" className="scroll-mt-20 border-t border-neutral-200/80 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
                Precio claro, sin letras chicas
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                Un solo plan: Todo incluido
              </h2>
              <p className="mt-3 text-base leading-relaxed text-neutral-600">
                Sin niveles confusos, sin cobros escondidos por pedidos extra y sin comisiones.
                Pagás lo mismo todos los meses y tenés todas las herramientas desde el día uno.
              </p>
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Main Plan Card */}
              <div className="overflow-hidden rounded-3xl border-2 border-[#16120F] bg-white lg:col-span-7">
                {metrics.launchSlotsRemaining > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#E8590C] px-6 py-3 text-white sm:px-8">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide sm:text-sm">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>
                        Oferta de lanzamiento: Quedan {metrics.launchSlotsRemaining}{' '}
                        {metrics.launchSlotsRemaining === 1 ? 'lugar' : 'lugares'} a{' '}
                        {formatGs(platformPricing.launchMonthlyPriceGs)}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-orange-100">
                      Por {platformPricing.launchDurationMonths} meses
                    </span>
                  </div>
                )}

                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-6">
                    <div>
                      <p className="text-sm font-bold text-neutral-500">Tembiú · Todo incluido</p>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="font-display text-4xl font-extrabold tracking-tight tabular-nums text-neutral-950 sm:text-5xl">
                          {formatGs(platformPricing.monthlyPriceGs)}
                        </span>
                        <span className="text-sm font-semibold text-neutral-500">/ mes</span>
                      </div>
                      {metrics.launchSlotsRemaining > 0 && (
                        <p className="mt-1.5 text-sm font-bold text-[#E8590C] tabular-nums">
                          Si entrás hoy: {formatGs(platformPricing.launchMonthlyPriceGs)}/mes los
                          primeros {platformPricing.launchDurationMonths} meses
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                        0% comisión por pedido
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Pedidos y clientes ilimitados
                      </p>
                    </div>
                  </div>

                  {/* Trial Highlight */}
                  <div className="mt-6 flex items-center gap-3 rounded-xl bg-orange-50 px-4 py-3.5 text-sm font-bold text-neutral-900">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[#E8590C]" />
                    <span>Probalo gratis 7 días desde tu primer pedido.</span>
                  </div>

                  {/* Complete Feature List */}
                  <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                    {INCLUDED_FEATURES.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-neutral-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8">
                    <Link
                      to="/registro"
                      className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#E8590C] px-6 text-base font-bold text-white transition-colors hover:bg-[#C94A07]"
                    >
                      <span>Crear mi menú gratis</span>
                      <ArrowRight className="h-5 w-5" />
                    </Link>
                    <p className="mt-3 text-center text-xs text-neutral-500">
                      Creás tu cuenta y cargás tu menú sin pagar nada. El contador de 7 días
                      arranca recién cuando entra tu primer pedido real.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Side Options: Annual, Extra Branch & Launch Counter Details */}
              <div className="space-y-5 lg:col-span-5">
                {/* Annual Option */}
                <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#E8590C]">
                    Plan anual · 2 meses gratis
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-extrabold tabular-nums text-neutral-950">
                      {formatGs(platformPricing.annualPriceGs)}
                    </span>
                    <span className="text-sm font-semibold text-neutral-500">/ año</span>
                  </div>
                  <p className="mt-2 text-sm text-neutral-600">
                    Pagás 10 meses y usás los 12 completos. Ahorrás{' '}
                    <strong className="text-neutral-900 tabular-nums">
                      {formatGs(platformPricing.monthlyPriceGs * 12 - platformPricing.annualPriceGs)}
                    </strong>{' '}
                    en el año y congelás el precio.
                  </p>
                </div>

                {/* Extra Branch */}
                <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-6">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-500">
                    ¿Tenés más de un local?
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-2xl font-extrabold tabular-nums text-neutral-950">
                      +{formatGs(platformPricing.extraBranchMonthlyGs)}
                    </span>
                    <span className="text-sm font-semibold text-neutral-500">
                      / mes por sucursal extra
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-neutral-600">
                    Cada sucursal con sus propios horarios, zonas de envío en el mapa, repartidores
                    y reportes separados.
                  </p>
                </div>

                {/* Launch Slots Live Meter */}
                <div className="rounded-2xl border border-neutral-200 bg-[#16120F] p-6 text-white">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#FF924C]">
                      Cupos de lanzamiento
                    </p>
                    <span className="text-xs font-bold tabular-nums text-neutral-300">
                      {metrics.launchSlotsUsed} de {metrics.launchMaxSlots} ocupados
                    </span>
                  </div>
                  <p className="mt-2 font-display text-xl font-extrabold text-white">
                    {metrics.launchSlotsRemaining > 0
                      ? `Quedan ${metrics.launchSlotsRemaining} lugares a ${formatGs(
                          platformPricing.launchMonthlyPriceGs
                        )}`
                      : 'Cupos de lanzamiento completos'}
                  </p>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#E8590C] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((metrics.launchSlotsUsed / metrics.launchMaxSlots) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-neutral-400">
                    Para los primeros {metrics.launchMaxSlots} restaurantes de Paraguay: tarifa
                    promocional de {formatGs(platformPricing.launchMonthlyPriceGs)}/mes garantizada
                    durante {platformPricing.launchDurationMonths} meses.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="preguntas" className="scroll-mt-20 border-t border-neutral-200/80 bg-[#F7F6F3] py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
                Preguntas frecuentes
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                Dudas comunes antes de arrancar
              </h2>
            </div>

            <div className="mt-10 divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex min-h-[60px] w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-neutral-50 cursor-pointer"
                    >
                      <span className="font-display text-base font-bold text-neutral-950">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-neutral-500 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#E8590C]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-0.5 text-sm leading-relaxed text-neutral-600">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA Strip */}
            <div className="mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl bg-[#16120F] p-6 text-white sm:flex-row sm:items-center sm:p-8">
              <div>
                <h3 className="font-display text-xl font-extrabold text-white">
                  ¿Listo para tener tu propio canal de ventas?
                </h3>
                <p className="mt-1 text-sm text-neutral-300">
                  Probalo gratis 7 días desde tu primer pedido. Armás tu menú en minutos.
                </p>
              </div>
              <Link
                to="/registro"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#E8590C] px-6 text-sm font-bold text-white transition-colors hover:bg-[#C94A07]"
              >
                <span>Crear mi menú gratis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Dark Footer with WhatsApp Contact */}
      <footer className="bg-[#16120F] text-neutral-300">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8590C] text-lg">
                  🍲
                </span>
                <span className="font-display text-xl font-extrabold tracking-tight text-white">
                  Tembiú
                </span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-neutral-400">
                Tu delivery propio, sin comisión. Hecho para restaurantes, lomiterías, pizzerías y
                cafeterías de Paraguay.
              </p>

              <a
                href={whatsappContactHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Escribinos por WhatsApp (0981 555 000)</span>
              </a>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Producto
                </p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  <li>
                    <a href="#como-funciona" className="hover:text-white">
                      Cómo funciona
                    </a>
                  </li>
                  <li>
                    <a href="#calculadora" className="hover:text-white">
                      Calculadora de ahorro
                    </a>
                  </li>
                  <li>
                    <a href="#precio" className="hover:text-white">
                      Plan Todo incluido
                    </a>
                  </li>
                  <li>
                    <Link to="/registro" className="font-semibold text-[#FF924C] hover:text-white">
                      Crear mi menú gratis
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Locales demo
                </p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  <li>
                    <Link to="/don-pepe" className="hover:text-white">
                      Lomitería Don Pepe
                    </Link>
                  </li>
                  <li>
                    <Link to="/pizzeria-bella" className="hover:text-white">
                      Pizzería Bella Napoli
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Accesos
                </p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  <li>
                    <Link to="/panel" className="hover:text-white">
                      Panel de restaurante
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin" className="hover:text-white">
                      Admin de plataforma
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-neutral-500 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} Tembiú Paraguay · Todos los derechos reservados.</p>
            <p>Asunción, Paraguay · Precios en guaraníes (Gs.)</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
