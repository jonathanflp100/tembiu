import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Instagram,
  MessageCircle,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import type { Restaurant } from '../../types';
import { generateMenuQrPdf, generateQrDataUrl } from '../../lib/qrPdf';
import { Button } from '../ui/button';

interface OnboardingCompleteScreenProps {
  restaurant: Restaurant;
}

export const OnboardingCompleteScreen: React.FC<OnboardingCompleteScreenProps> = ({
  restaurant,
}) => {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tembiu.py';
  const menuUrl = `${origin}/${restaurant.slug}`;
  const displayUrl = `tembiu.py/${restaurant.slug}`;

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'link' | 'ig' | 'wa' | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(menuUrl, 360)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [menuUrl]);

  const instagramBioText = `Pedí directo de ${restaurant.name} sin recargos 👇\n${menuUrl}`;
  const whatsappStatusText = `¡Ya tenemos delivery propio en ${restaurant.name}! 🛵\nPedí directo desde nuestro menú online (sin descargar nada) y aprovechá precios directos:\n${menuUrl}`;

  const copyText = async (text: string, key: 'link' | 'ig' | 'wa') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr-${restaurant.slug}.png`;
    link.click();
  };

  const handleDownloadPdf = async (format: 'a4' | 'sticker') => {
    setDownloadingPdf(true);
    try {
      await generateMenuQrPdf(restaurant, format, origin);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Main Celebration Header */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-10">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-3xl text-white shadow-sm"
              style={{ backgroundColor: restaurant.primaryColor }}
            >
              {restaurant.logoUrl ? (
                <img
                  src={restaurant.logoUrl}
                  alt={restaurant.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{restaurant.logoEmoji}</span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.12em] text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Menú publicado</span>
              </div>
              <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-neutral-950">
                ¡Tu menú está online!
              </h1>
              <p className="mt-0.5 text-sm text-neutral-600">
                {restaurant.name} ya puede recibir pedidos directos sin comisión.
              </p>
            </div>
          </div>
        </div>

        {/* Trial Rule Notice */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3.5 text-sm font-bold text-neutral-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E8590C]" />
          <div>
            <p>Tu prueba de 7 días empieza con tu primer pedido</p>
            <p className="mt-0.5 text-xs font-normal text-neutral-600">
              Mientras tanto podés probar tu menú, ajustar precios, cargar fotos y compartir tu
              enlace con calma sin que corra el reloj.
            </p>
          </div>
        </div>

        {/* Live Link + QR Grid */}
        <div className="mt-7 grid gap-6 lg:grid-cols-12">
          {/* Left: Link & Ready-to-copy Share Texts */}
          <div className="space-y-5 lg:col-span-7">
            {/* Link Box */}
            <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                Enlace de tu tienda online
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/${restaurant.slug}`}
                  className="truncate font-display text-base font-extrabold text-[#E8590C] hover:underline"
                >
                  {displayUrl}
                </Link>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyText(menuUrl, 'link')}
                    className="min-h-[44px]"
                  >
                    {copiedKey === 'link' ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Copiar link</span>
                      </>
                    )}
                  </Button>
                  <Link
                    to={`/${restaurant.slug}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-neutral-800 hover:bg-neutral-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Abrir</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Instagram Bio Copy */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                  <Instagram className="h-4 w-4 text-[#E8590C]" />
                  <span>Texto listo para tu bio de Instagram</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(instagramBioText, 'ig')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-bold text-[#E8590C] hover:underline cursor-pointer"
                >
                  {copiedKey === 'ig' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 whitespace-pre-line rounded-xl bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-700">
                {instagramBioText}
              </p>
            </div>

            {/* WhatsApp Status Copy */}
            <div className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <span>Texto listo para tu estado de WhatsApp</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(whatsappStatusText, 'wa')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-bold text-[#E8590C] hover:underline cursor-pointer"
                >
                  {copiedKey === 'wa' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 whitespace-pre-line rounded-xl bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-700">
                {whatsappStatusText}
              </p>
            </div>
          </div>

          {/* Right: Downloadable QR Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-5 lg:col-span-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-900">
                <QrCode className="h-4 w-4 text-[#E8590C]" />
                <span>Código QR de tu menú</span>
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                Imprimilo para tus mesas, mostrador y stickers de las bolsas de delivery.
              </p>

              <div className="mt-4 flex items-center justify-center rounded-2xl border border-neutral-200 bg-white p-4">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR del menú de ${restaurant.name}`}
                    className="h-44 w-44 object-contain"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-neutral-400">
                    Generando QR...
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadQrPng}
                disabled={!qrDataUrl}
                className="min-h-[44px] w-full"
              >
                <Download className="h-4 w-4" />
                <span>Descargar QR (PNG)</span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDownloadPdf('a4')}
                  disabled={downloadingPdf}
                  className="min-h-[44px] text-xs"
                >
                  <span>Cartel A4 (PDF)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleDownloadPdf('sticker')}
                  disabled={downloadingPdf}
                  className="min-h-[44px] text-xs"
                >
                  <span>Stickers (PDF)</span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Final Primary CTAs */}
        <div className="mt-8 flex flex-col gap-3 border-t border-neutral-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to={`/${restaurant.slug}`}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-6 text-sm font-bold text-neutral-900 transition-colors hover:bg-neutral-50"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Ver mi menú online</span>
          </Link>

          <Link
            to="/panel/pedidos"
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#E8590C] px-7 text-sm font-bold text-white transition-colors hover:bg-[#C94A07]"
          >
            <span>Ir a mi panel</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
