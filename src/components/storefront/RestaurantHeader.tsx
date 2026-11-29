import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Search,
  X,
  Bike,
  Store,
  UtensilsCrossed,
  ReceiptText,
  AlertTriangle,
} from 'lucide-react';
import type { FulfillmentType, Restaurant } from '../../types';
import { formatGs } from '../../lib/currency';
import { getLowestDeliveryFeeForRestaurant } from '../../lib/geo';
import { getRestaurantOpenStatus } from '../../lib/datetime';
import { adjustHexColor } from '../../lib/utils';

interface RestaurantHeaderProps {
  restaurant: Restaurant;
  fulfillmentType: FulfillmentType;
  onFulfillmentChange: (next: FulfillmentType) => void;
  tableNumber: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const RestaurantHeader: React.FC<RestaurantHeaderProps> = ({
  restaurant,
  fulfillmentType,
  onFulfillmentChange,
  tableNumber,
  searchQuery,
  onSearchChange,
}) => {
  const openStatus = getRestaurantOpenStatus(restaurant);
  const lowestFee = getLowestDeliveryFeeForRestaurant(restaurant);
  const darkerColor = adjustHexColor(restaurant.primaryColor, -24);

  return (
    <header className="bg-white border-b border-neutral-200/70">
      {/* Cover with uploaded image or restaurant primaryColor gradient */}
      <div
        className="relative h-32 sm:h-40 w-full overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${restaurant.primaryColor} 0%, ${darkerColor} 100%)`,
        }}
      >
        {restaurant.coverUrl ? (
          <>
            <img
              src={restaurant.coverUrl}
              alt={`Portada de ${restaurant.name}`}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/35" />
          </>
        ) : (
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 82% 22%, rgba(255,255,255,0.65) 0%, transparent 45%)',
            }}
          />
        )}
        <div className="relative z-10 mx-auto flex h-full max-w-6xl items-start justify-end px-4 pt-3.5 sm:px-6">
          <Link
            to={`/${restaurant.slug}/mis-pedidos`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-black/25 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/35 transition-colors whitespace-nowrap shrink-0"
          >
            <ReceiptText className="h-4 w-4" />
            <span>Mis pedidos</span>
          </Link>
        </div>
      </div>

      {/* Main restaurant identity & controls */}
      <div className="mx-auto max-w-6xl px-4 pb-5 sm:px-6">
        <div className="relative -mt-10 flex items-end gap-4">
          <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-full border-4 border-white bg-white text-4xl sm:text-5xl shadow-md">
            {restaurant.logoUrl ? (
              <img
                src={restaurant.logoUrl}
                alt={restaurant.name}
                width={96}
                height={96}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span role="img" aria-label={restaurant.name}>
                {restaurant.logoEmoji}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 pb-1">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-950 truncate">
              {restaurant.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-medium">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  openStatus.isOpen ? 'text-emerald-700' : 'text-neutral-500'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{openStatus.label}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Paused orders banner */}
        {restaurant.isPaused && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              {restaurant.pausedMessage || 'Estamos con mucha demanda, volvé en un rato'}
            </span>
          </div>
        )}

        {/* Fulfillment segmented selector + metadata line */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Modalidad de pedido"
            className="inline-flex w-full sm:w-auto items-center rounded-xl bg-neutral-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={fulfillmentType === 'delivery'}
              onClick={() => onFulfillmentChange('delivery')}
              className={`flex flex-1 sm:flex-initial min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                fulfillmentType === 'delivery'
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Bike className="h-4 w-4 shrink-0" />
              <span>Delivery</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={fulfillmentType === 'pickup'}
              onClick={() => onFulfillmentChange('pickup')}
              className={`flex flex-1 sm:flex-initial min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                fulfillmentType === 'pickup'
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>Retiro en local</span>
            </button>

            {tableNumber && (
              <button
                type="button"
                role="tab"
                aria-selected={fulfillmentType === 'dine_in'}
                onClick={() => onFulfillmentChange('dine_in')}
                className={`flex flex-1 sm:flex-initial min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  fulfillmentType === 'dine_in'
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                <UtensilsCrossed className="h-4 w-4 shrink-0" />
                <span>Comer aquí · Mesa {tableNumber}</span>
              </button>
            )}
          </div>

          {/* Unboxed clean metadata line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-neutral-600 tabular-nums">
            <span>
              {restaurant.estimatedTimeMin}–{restaurant.estimatedTimeMax} min
            </span>
            <span aria-hidden="true" className="text-neutral-300">
              ·
            </span>
            {fulfillmentType === 'delivery' ? (
              <span>envío desde {formatGs(lowestFee)}</span>
            ) : fulfillmentType === 'pickup' ? (
              <span>sin costo de envío</span>
            ) : (
              <span>servicio a la mesa {tableNumber}</span>
            )}
            <span aria-hidden="true" className="text-neutral-300">
              ·
            </span>
            <span>pedido mínimo {formatGs(restaurant.minOrderGs)}</span>
            {fulfillmentType === 'delivery' &&
              restaurant.freeDeliveryAboveGs &&
              restaurant.freeDeliveryAboveGs > 0 && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="font-semibold text-emerald-700">
                    envío gratis desde {formatGs(restaurant.freeDeliveryAboveGs)}
                  </span>
                </>
              )}
          </div>
        </div>

        {/* Search input */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscá en el menú (ej: lomito, pizza, coca)..."
            aria-label="Buscar productos"
            className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-neutral-50/70 pl-10 pr-11 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
