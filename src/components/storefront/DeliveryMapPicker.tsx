import React, { useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polygon,
  Circle,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { LatLng, Restaurant } from '../../types';
import { resolveRestaurantDeliveryQuote } from '../../lib/geo';
import { formatGs } from '../../lib/currency';
import { Button } from '../ui/button';

interface DeliveryMapPickerProps {
  restaurant: Restaurant;
  subtotalGs?: number;
  value: LatLng | null;
  onChange: (coords: LatLng) => void;
  onSwitchToPickup: () => void;
}

function createBrandMarkerIcon(primaryColor: string) {
  return L.divIcon({
    className: 'tembiu-map-pin',
    html: `
      <div style="position:relative;width:36px;height:44px;display:flex;align-items:center;justify-content:center;">
        <svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 2C9.163 2 2 9.163 2 18C2 29.25 18 42 18 42C18 42 34 29.25 34 18C34 9.163 26.837 2 18 2Z" fill="${primaryColor}" stroke="white" stroke-width="3"/>
          <circle cx="18" cy="17" r="5.5" fill="white"/>
        </svg>
      </div>
    `,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
  });
}

const MapController: React.FC<{
  center: LatLng | null;
  onMapClick: (coords: LatLng) => void;
}> = ({ center, onMapClick }) => {
  const map = useMap();

  useMapEvents({
    click(e) {
      onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  React.useEffect(() => {
    if (center) {
      map.flyTo([center.lat, center.lng], Math.max(map.getZoom(), 14), { duration: 0.4 });
    }
  }, [center, map]);

  return null;
};

export const DeliveryMapPicker: React.FC<DeliveryMapPickerProps> = ({
  restaurant,
  subtotalGs = 0,
  value,
  onChange,
  onSwitchToPickup,
}) => {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const markerIcon = useMemo(
    () => createBrandMarkerIcon(restaurant.primaryColor),
    [restaurant.primaryColor]
  );

  const activeQuote = useMemo(() => {
    if (!value) return null;
    return resolveRestaurantDeliveryQuote(restaurant, value, subtotalGs);
  }, [value, restaurant, subtotalGs]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Tu navegador no soporta geolocalización. Tocá el mapa para mover el pin.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocating(false);
        setGeoError(
          'No pudimos obtener tu ubicación automática. Tocá el mapa o arrastrá el pin hasta tu casa.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker) {
          const latlng = marker.getLatLng();
          onChange({
            lat: Number(latlng.lat.toFixed(6)),
            lng: Number(latlng.lng.toFixed(6)),
          });
        }
      },
    }),
    [onChange]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-neutral-900">Ubicación en el mapa *</p>
          <p className="text-xs text-neutral-500">
            Tocá el mapa o arrastrá el pin exactamente donde querés recibir tu pedido.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={locating}
          onClick={handleUseMyLocation}
        >
          <Crosshair className="h-4 w-4 text-[var(--brand-primary)]" />
          <span>{locating ? 'Buscando...' : 'Usar mi ubicación'}</span>
        </Button>
      </div>

      {geoError && (
        <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {geoError}
        </p>
      )}

      {/* Map Container */}
      <div className="relative h-64 sm:h-72 w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
        <MapContainer
          center={[
            value?.lat ?? restaurant.location.lat,
            value?.lng ?? restaurant.location.lng,
          ]}
          zoom={13}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Show radius circle in per-km mode OR zone polygons in zones mode */}
          {restaurant.deliveryPricingMode === 'per_km' ? (
            <Circle
              center={[restaurant.location.lat, restaurant.location.lng]}
              radius={((restaurant.deliveryPerKmConfig?.maxRadiusKm ?? 8) / 1.3) * 1000}
              pathOptions={{
                color: restaurant.primaryColor,
                weight: 1.5,
                fillOpacity: 0.08,
                dashArray: '4 4',
              }}
            />
          ) : (
            restaurant.deliveryZones
              .filter((z) => z.isActive)
              .map((zone) => (
                <Polygon
                  key={zone.id}
                  positions={zone.polygon.map((p): [number, number] => [p.lat, p.lng])}
                  pathOptions={{
                    color: zone.color || restaurant.primaryColor,
                    weight: 1.5,
                    fillOpacity: 0.08,
                    dashArray: '4 4',
                  }}
                />
              ))
          )}

          <MapController center={value} onMapClick={onChange} />

          {value && (
            <Marker
              draggable
              eventHandlers={eventHandlers}
              position={[value.lat, value.lng]}
              icon={markerIcon}
              ref={markerRef}
            />
          )}
        </MapContainer>
      </div>

      {/* Zone / Distance Resolution Feedback */}
      {!value ? (
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-600">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
          <span>Tocá cualquier punto del mapa para fijar tu pin de entrega.</span>
        </div>
      ) : activeQuote ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 tabular-nums">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {activeQuote.zoneName} ·{' '}
            {activeQuote.isFreeDelivery ? 'Envío GRATIS' : `Envío ${formatGs(activeQuote.feeGs)}`}
          </span>
          <span className="text-emerald-700">
            Mínimo {formatGs(activeQuote.minOrderGs)} · {activeQuote.estimatedMinutesMin}–
            {activeQuote.estimatedMinutesMax} min
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 space-y-2">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            <span>No llegamos a tu zona, podés retirar en el local</span>
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onSwitchToPickup}>
            Cambiar a Retiro en local
          </Button>
        </div>
      )}
    </div>
  );
};
