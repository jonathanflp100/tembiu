import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Clock, MessageCircle, Instagram } from 'lucide-react';
import type { Restaurant } from '../../types';
import { formatOpeningHoursSummary } from '../../lib/datetime';
import { buildWhatsAppUrl, formatPhonePY } from '../../lib/phone';
import { PWAInstallPrompt } from '../pwa/PWAInstallPrompt';

interface RestaurantFooterProps {
  restaurant: Restaurant;
}

export const RestaurantFooter: React.FC<RestaurantFooterProps> = ({ restaurant }) => {
  const hoursSummary = formatOpeningHoursSummary(restaurant.openingHours);

  return (
    <footer className="mt-12 border-t border-neutral-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {/* Address & Contact */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-neutral-950">
              {restaurant.name}
            </h3>
            <p className="flex items-start gap-2.5 text-sm text-neutral-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
              <span>{restaurant.address}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={buildWhatsAppUrl(
                  restaurant.whatsapp,
                  `Hola ${restaurant.name}, tengo una consulta sobre el menú.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" />
                <span>WhatsApp {formatPhonePY(restaurant.whatsapp)}</span>
              </a>

              {restaurant.instagram && (
                <a
                  href={`https://instagram.com/${restaurant.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
                >
                  <Instagram className="h-4 w-4 text-neutral-600" />
                  <span>{restaurant.instagram}</span>
                </a>
              )}
            </div>
          </div>

          {/* Weekly Opening Hours */}
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-neutral-900">
              <Clock className="h-4 w-4 text-neutral-400" />
              <span>Horarios de atención</span>
            </h4>
            <ul className="mt-3 space-y-1.5 text-xs text-neutral-600 tabular-nums">
              {hoursSummary.map((row) => (
                <li key={row.day} className="flex items-center justify-between gap-4">
                  <span className="font-medium text-neutral-800">{row.dayName}</span>
                  <span>{row.shiftsText}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer tools & PWA install */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-neutral-900">Tu cuenta</h4>
            <div className="flex flex-wrap gap-2">
              <Link
                to={`/${restaurant.slug}/mis-pedidos`}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors"
              >
                Mis pedidos y sellos
              </Link>
              <PWAInstallPrompt restaurant={restaurant} compact />
            </div>
          </div>
        </div>

        {/* Discreet white-label Tembiú footer */}
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-neutral-100 pt-6 text-xs text-neutral-400 sm:flex-row">
          <span>© {new Date().getFullYear()} {restaurant.name}</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-medium text-neutral-500 hover:text-neutral-800 transition-colors"
          >
            <span>Hecho con</span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#E8590C] text-[11px]">
              🍲
            </span>
            <span className="font-semibold text-neutral-700">Tembiú</span>
          </Link>
        </div>
      </div>
    </footer>
  );
};
