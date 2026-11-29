import React from 'react';
import {
  BellRing,
  Check,
  ChefHat,
  QrCode,
  Share2,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { formatGs } from '../../lib/currency';

export const ProductStepScreens: React.FC = () => {
  return (
    <section id="como-funciona" className="scroll-mt-20 bg-[#F7F6F3] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#E8590C]">
            Cómo funciona
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
            En 3 pasos tenés tu delivery propio funcionando
          </h2>
          <p className="mt-3 text-base leading-relaxed text-neutral-600">
            Sin conocimientos técnicos ni esperas de semanas. En una tarde ya podés estar recibiendo
            pedidos directos desde tu propio link.
          </p>
        </div>

        <div className="mt-14 space-y-12 lg:space-y-16">
          {/* STEP 1: Import & Build Menu */}
          <div className="grid gap-8 rounded-2xl border border-neutral-200/90 bg-white p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#E8590C]">
                <span>Paso 01</span>
                <span className="text-neutral-300">·</span>
                <span>3 minutos</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-neutral-950">
                Subí tu menú (incluso desde una foto)
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Elegí tu logo y tu color. Pegá el texto de tu carta o sacale una foto al menú
                impreso y nuestra inteligencia artificial organiza categorías, platos y precios en
                guaraníes para que solo revises y publiques.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-neutral-700">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>Marcá productos como “Agotado hoy” con un toque desde el celular.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>Agregá adicionales, tamaños y pizzas mitad y mitad sin límite.</span>
                </li>
              </ul>
            </div>

            {/* Screen Mockup 1: AI Importer + Menu Editor */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-[#FAFAF8] shadow-sm">
                <div className="flex items-center justify-between border-b border-neutral-200 bg-[#16120F] px-4 py-3 text-white">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Sparkles className="h-4 w-4 text-[#FF924C]" />
                    <span>Importar menú con IA · Tembiú Panel</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-400">
                    14 productos detectados
                  </span>
                </div>

                <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                  <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                      Texto o foto de tu carta
                    </p>
                    <div className="mt-2.5 space-y-1.5 font-mono text-[11px] leading-relaxed text-neutral-600">
                      <p className="font-bold text-neutral-900">LOMITOS</p>
                      <p>Lomito Árabe Completo .... 38.000</p>
                      <p>Lomito de Carne al Plato .. 45.000</p>
                      <p className="pt-1 font-bold text-neutral-900">BEBIDAS</p>
                      <p>Coca-Cola 500ml .......... 10.000</p>
                      <p>Jugo Natural Naranja ..... 12.000</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#E8590C]">
                      Menú listo para publicar
                    </p>
                    <div className="mt-2.5 space-y-2">
                      {[
                        { emoji: '🌯', name: 'Lomito Árabe Completo', price: 38000 },
                        { emoji: '🥩', name: 'Lomito de Carne al Plato', price: 45000 },
                        { emoji: '🥤', name: 'Coca-Cola 500ml', price: 10000 },
                      ].map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200/80 bg-white px-2.5 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="text-base">{item.emoji}</span>
                            <span className="truncate text-xs font-bold text-neutral-900">
                              {item.name}
                            </span>
                          </div>
                          <span className="shrink-0 text-xs font-extrabold tabular-nums text-neutral-900">
                            {formatGs(item.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 2: Share Link + QR + White-label Storefront */}
          <div className="grid gap-8 rounded-2xl border border-neutral-200/90 bg-white p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
            {/* Screen Mockup 2: Customer Storefront + QR */}
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="grid gap-4 sm:grid-cols-12">
                {/* Mobile Storefront Screen */}
                <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm sm:col-span-7">
                  <div className="bg-[#C92A2A] px-4 py-3.5 text-white">
                    <div className="flex items-center justify-between text-[11px] text-white/80">
                      <span>tembiu.py/don-pepe</span>
                      <span className="font-semibold text-white">Abierto · 25-40 min</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-lg">
                        🌯
                      </span>
                      <div>
                        <p className="font-display text-sm font-extrabold leading-tight">
                          Lomitería Don Pepe
                        </p>
                        <p className="text-[11px] text-white/80">
                          Tu marca · Sin apps de terceros
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 p-2.5">
                      <div>
                        <p className="text-xs font-bold text-neutral-900">Lomito Árabe Especial</p>
                        <p className="text-[11px] text-neutral-500">Carne, queso, salsa de ajo</p>
                        <p className="mt-1 text-xs font-extrabold tabular-nums text-neutral-950">
                          {formatGs(38000)}
                        </p>
                      </div>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-xs">
                        🌯
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#C92A2A] px-3.5 py-2.5 text-xs font-bold text-white">
                      <span>Ver mi pedido (2)</span>
                      <span className="tabular-nums">{formatGs(86000)}</span>
                    </div>
                  </div>
                </div>

                {/* Share & QR Card */}
                <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 sm:col-span-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                      <QrCode className="h-4 w-4 text-[#E8590C]" />
                      <span>QR para cajas y mesas</span>
                    </div>
                    <div className="mt-3 flex items-center justify-center rounded-xl border border-neutral-200 bg-white p-4">
                      {/* Crisp vector QR visual representation */}
                      <div className="grid grid-cols-5 gap-1 p-1">
                        {[
                          1, 1, 1, 0, 1,
                          1, 0, 1, 1, 0,
                          1, 1, 1, 0, 1,
                          0, 1, 0, 1, 1,
                          1, 0, 1, 1, 1,
                        ].map((filled, idx) => (
                          <span
                            key={idx}
                            className={`h-3.5 w-3.5 rounded-[2px] ${
                              filled ? 'bg-neutral-950' : 'bg-neutral-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-[11px] text-neutral-600">
                    <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                      <Share2 className="h-3.5 w-3.5 text-[#E8590C]" />
                      <span>Bio de Instagram + WhatsApp</span>
                    </div>
                    <p>
                      Tus clientes también pueden instalar tu app en la pantalla de inicio con un
                      toque.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#E8590C]">
                <span>Paso 02</span>
                <span className="text-neutral-300">·</span>
                <span>Sin descargas</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-neutral-950">
                Compartí tu link y convertí cada cliente en tuyo
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Pegá tu enlace en Instagram, en la respuesta automática de WhatsApp y en el sticker
                QR de cada bolsa que entregás. Tus clientes abren tu menú en segundos, marcan su
                ubicación en el mapa y pagan en efectivo, transferencia o POS.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-neutral-700">
                <li className="flex items-start gap-2.5">
                  <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>100% con tu marca: sin mostrar a la competencia al lado.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>Cálculo automático de envío por zona en mapa o por kilómetro.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* STEP 3: Live Orders Panel, Kitchen KDS & Driver Dispatch */}
          <div className="grid gap-8 rounded-2xl border border-neutral-200/90 bg-white p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[#E8590C]">
                <span>Paso 03</span>
                <span className="text-neutral-300">·</span>
                <span>Operación en vivo</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-neutral-950">
                Recibí pedidos directo y cobrá el 100%
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Cada pedido suena fuerte en tu caja hasta que lo aceptás, aparece al instante en la
                pantalla de cocina y sale con ticket térmico listo para tu motoboy. El cliente sigue
                el estado en tiempo real sin llamarte cada 5 minutos.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-neutral-700">
                <li className="flex items-start gap-2.5">
                  <ChefHat className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>Pantalla de cocina (KDS) y tickets 58mm / 80mm incluidos.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#E8590C]" />
                  <span>Despachá al repartidor por WhatsApp con el pin de Google Maps.</span>
                </li>
              </ul>
            </div>

            {/* Screen Mockup 3: Orders Kanban */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-[#16120F] text-white shadow-sm">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <BellRing className="h-4 w-4 text-[#FF924C]" />
                    <span>Panel de Pedidos · Turno activo</span>
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
                    Hoy: 34 pedidos · {formatGs(2_890_000)}
                  </span>
                </div>

                <div className="grid gap-3 bg-[#F4F3EF] p-4 text-neutral-900 sm:grid-cols-2">
                  {/* New Order Card */}
                  <div className="rounded-xl border-2 border-[#E8590C] bg-white p-3.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold text-neutral-950">
                        Pedido #0148
                      </span>
                      <span className="text-[11px] font-bold text-[#E8590C] tabular-nums">
                        Nuevo · 01:12
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-neutral-700">
                      Camila Benítez · Villa Morra
                    </p>
                    <div className="mt-2.5 space-y-1 border-t border-neutral-100 pt-2 text-[11px] text-neutral-600">
                      <p>2× Lomito Árabe Completo</p>
                      <p>1× Papas con cheddar</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5">
                      <span className="text-xs font-extrabold tabular-nums text-neutral-950">
                        {formatGs(108000)}
                      </span>
                      <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
                        Aceptar 30 min
                      </span>
                    </div>
                  </div>

                  {/* Preparing / On The Way Card */}
                  <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold text-neutral-950">
                        Pedido #0147
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">En camino</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-neutral-700">
                      Diego Rojas · Carmelitas
                    </p>
                    <div className="mt-2.5 space-y-1 border-t border-neutral-100 pt-2 text-[11px] text-neutral-600">
                      <p>1× Pizza Mitad y Mitad Grande</p>
                      <p>Repartidor: Jorge (WhatsApp enviado)</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5">
                      <span className="text-xs font-extrabold tabular-nums text-neutral-950">
                        {formatGs(92000)}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-500">
                        Transferencia verificada
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
