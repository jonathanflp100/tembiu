import React, { useState } from 'react';
import { MapContainer, TileLayer, Polygon, Circle, CircleMarker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Trash2, Undo2, Check, Map, Route } from 'lucide-react';
import type { DeliveryPerKmConfig, DeliveryZone, LatLng, Restaurant } from '../../../types';
import { formatGs, formatGsDigits, parseGsInput } from '../../../lib/currency';
import { generateId } from '../../../lib/utils';
import { updateRestaurantSettings } from '../../../services';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';

interface DeliverySettingsSectionProps {
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}

const ZONE_COLORS = ['#C92A2A', '#E8590C', '#2B8A3E', '#1971C2', '#7048E8', '#D97706'];

const PolygonVertexDrawer: React.FC<{
  enabled: boolean;
  onAddPoint: (pt: LatLng) => void;
}> = ({ enabled, onAddPoint }) => {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      onAddPoint({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
};

export const DeliverySettingsSection: React.FC<DeliverySettingsSectionProps> = ({
  restaurant,
  onSaved,
}) => {
  const [mode, setMode] = useState<'zones' | 'per_km'>(restaurant.deliveryPricingMode || 'zones');
  const [zones, setZones] = useState<DeliveryZone[]>(restaurant.deliveryZones);
  const [perKm, setPerKm] = useState<DeliveryPerKmConfig>(
    restaurant.deliveryPerKmConfig ?? {
      baseFeeGs: 5000,
      perKmFeeGs: 2500,
      maxRadiusKm: 8,
      minOrderGs: restaurant.minOrderGs,
    }
  );
  const [freeDeliveryAboveRaw, setFreeDeliveryAboveRaw] = useState(
    restaurant.freeDeliveryAboveGs ? formatGsDigits(restaurant.freeDeliveryAboveGs) : ''
  );
  const [minOrderRaw, setMinOrderRaw] = useState(formatGsDigits(restaurant.minOrderGs));
  const [estMin, setEstMin] = useState(restaurant.estimatedTimeMin);
  const [estMax, setEstMax] = useState(restaurant.estimatedTimeMax);

  // Interactive new polygon drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftPoints, setDraftPoints] = useState<LatLng[]>([]);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneFeeRaw, setNewZoneFeeRaw] = useState('8.000');
  const [newZoneMinRaw, setNewZoneMinRaw] = useState('35.000');
  const [newZoneColor, setNewZoneColor] = useState(ZONE_COLORS[2]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFinishNewZone = () => {
    setError(null);
    if (!newZoneName.trim()) {
      setError('Escribí un nombre para la nueva zona (ej: Villa Morra).');
      return;
    }
    if (draftPoints.length < 3) {
      setError('Marcá al menos 3 puntos en el mapa para cerrar el polígono de la zona.');
      return;
    }

    const created: DeliveryZone = {
      id: generateId('zone'),
      restaurantId: restaurant.id,
      name: newZoneName.trim(),
      feeGs: parseGsInput(newZoneFeeRaw),
      minOrderGs: parseGsInput(newZoneMinRaw),
      estimatedMinutesMin: estMin,
      estimatedMinutesMax: estMax,
      polygon: draftPoints,
      isActive: true,
      color: newZoneColor,
    };
    setZones((prev) => [...prev, created]);
    setDraftPoints([]);
    setNewZoneName('');
    setIsDrawing(false);
  };

  const updateZone = (id: string, patch: Partial<DeliveryZone>) => {
    setZones((prev) => prev.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  };

  const deleteZone = (id: string) => {
    setZones((prev) => prev.filter((z) => z.id !== id));
  };

  const handleSave = async () => {
    setError(null);
    if (mode === 'zones' && zones.filter((z) => z.isActive).length === 0) {
      setError('Dejá al menos una zona activa o cambiá al modo tarifa por km.');
      return;
    }
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        deliveryPricingMode: mode,
        deliveryZones: zones,
        deliveryPerKmConfig: {
          baseFeeGs: Math.max(0, Math.round(perKm.baseFeeGs)),
          perKmFeeGs: Math.max(0, Math.round(perKm.perKmFeeGs)),
          maxRadiusKm: Math.max(1, Number(perKm.maxRadiusKm) || 5),
          minOrderGs: Math.max(0, Math.round(perKm.minOrderGs)),
        },
        freeDeliveryAboveGs: parseGsInput(freeDeliveryAboveRaw) || 0,
        minOrderGs: parseGsInput(minOrderRaw),
        estimatedTimeMin: Math.max(5, Math.round(estMin)),
        estimatedTimeMax: Math.max(estMin, Math.round(estMax)),
      });
      onSaved('Configuración de delivery guardada y activa en el checkout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Mode Switch */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            ¿Cómo cobrás el delivery?
          </h2>
          <p className="text-xs text-neutral-500">
            Elegí entre dibujar zonas propias en el mapa o calcular tarifa automática por distancia.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setMode('zones')}
            className={`flex min-h-[68px] items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              mode === 'zones'
                ? 'border-[#E8590C] bg-[#E8590C]/5'
                : 'border-neutral-200 bg-white hover:bg-neutral-50'
            }`}
          >
            <Map className={`mt-0.5 h-5 w-5 shrink-0 ${mode === 'zones' ? 'text-[#E8590C]' : 'text-neutral-400'}`} />
            <div>
              <p className="text-sm font-bold text-neutral-950">Zonas en el mapa (polígonos)</p>
              <p className="text-xs text-neutral-500">
                Dibujá polígonos con tarifa fija y pedido mínimo por zona.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('per_km');
              setIsDrawing(false);
            }}
            className={`flex min-h-[68px] items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
              mode === 'per_km'
                ? 'border-[#E8590C] bg-[#E8590C]/5'
                : 'border-neutral-200 bg-white hover:bg-neutral-50'
            }`}
          >
            <Route className={`mt-0.5 h-5 w-5 shrink-0 ${mode === 'per_km' ? 'text-[#E8590C]' : 'text-neutral-400'}`} />
            <div>
              <p className="text-sm font-bold text-neutral-950">Tarifa por km (línea recta × 1,3)</p>
              <p className="text-xs text-neutral-500">
                Calcula el envío según distancia estimada con radio máximo.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Mode Specific Panel */}
      {mode === 'zones' ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-neutral-950">Mapa de zonas de cobertura</h3>
              <p className="text-xs text-neutral-500">
                {isDrawing
                  ? 'Tocá puntos en el mapa para dibujar el polígono de la nueva zona (mínimo 3 puntos).'
                  : 'Si dos zonas se superponen, el sistema elige automáticamente la tarifa más baja.'}
              </p>
            </div>
            {!isDrawing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsDrawing(true);
                  setDraftPoints([]);
                  setNewZoneColor(ZONE_COLORS[zones.length % ZONE_COLORS.length]);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Dibujar nueva zona</span>
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={draftPoints.length === 0}
                  onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Deshacer punto</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsDrawing(false);
                    setDraftPoints([]);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            )}
          </div>

          <div className="h-72 w-full overflow-hidden rounded-2xl border border-neutral-200">
            <MapContainer
              center={[restaurant.location.lat, restaurant.location.lng]}
              zoom={13}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <PolygonVertexDrawer
                enabled={isDrawing}
                onAddPoint={(pt) => setDraftPoints((prev) => [...prev, pt])}
              />

              {/* Restaurant center dot */}
              <CircleMarker
                center={[restaurant.location.lat, restaurant.location.lng]}
                radius={7}
                pathOptions={{ color: '#111', fillColor: restaurant.primaryColor, fillOpacity: 1 }}
              />

              {/* Existing zones */}
              {zones.map((z) => (
                <Polygon
                  key={z.id}
                  positions={z.polygon.map((p): [number, number] => [p.lat, p.lng])}
                  pathOptions={{
                    color: z.color || '#E8590C',
                    weight: z.isActive ? 2 : 1,
                    fillOpacity: z.isActive ? 0.14 : 0.04,
                    dashArray: z.isActive ? undefined : '4 4',
                  }}
                />
              ))}

              {/* Draft polygon being drawn */}
              {draftPoints.length >= 2 && (
                <Polygon
                  positions={draftPoints.map((p): [number, number] => [p.lat, p.lng])}
                  pathOptions={{ color: newZoneColor, weight: 2.5, fillOpacity: 0.25 }}
                />
              )}
              {draftPoints.map((pt, idx) => (
                <CircleMarker
                  key={idx}
                  center={[pt.lat, pt.lng]}
                  radius={5}
                  pathOptions={{ color: '#fff', fillColor: newZoneColor, fillOpacity: 1, weight: 2 }}
                />
              ))}
            </MapContainer>
          </div>

          {/* New Zone Form when drawing */}
          {isDrawing && (
            <div className="rounded-xl border border-[#E8590C]/35 bg-[#E8590C]/5 p-4 space-y-3">
              <p className="text-xs font-bold text-[#E8590C]">
                Nueva zona · {draftPoints.length} {draftPoints.length === 1 ? 'punto marcado' : 'puntos marcados'}
              </p>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2 space-y-1">
                  <Label htmlFor="nz-name">Nombre de zona</Label>
                  <Input
                    id="nz-name"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                    placeholder="Ej: Villa Morra"
                    className="bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nz-fee">Tarifa (Gs.)</Label>
                  <Input
                    id="nz-fee"
                    inputMode="numeric"
                    value={newZoneFeeRaw}
                    onChange={(e) => setNewZoneFeeRaw(formatGsDigits(parseGsInput(e.target.value)))}
                    className="bg-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nz-min">Mínimo (Gs.)</Label>
                  <Input
                    id="nz-min"
                    inputMode="numeric"
                    value={newZoneMinRaw}
                    onChange={(e) => setNewZoneMinRaw(formatGsDigits(parseGsInput(e.target.value)))}
                    className="bg-white tabular-nums"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {ZONE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewZoneColor(c)}
                      className="h-7 w-7 rounded-lg cursor-pointer"
                      style={{
                        backgroundColor: c,
                        outline: newZoneColor === c ? '2px solid #111' : 'none',
                      }}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={draftPoints.length < 3 || !newZoneName.trim()}
                  onClick={handleFinishNewZone}
                  className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
                >
                  <Check className="h-4 w-4" />
                  <span>Guardar polígono</span>
                </Button>
              </div>
            </div>
          )}

          {/* Zones list */}
          <div className="space-y-2">
            {zones.map((z) => (
              <div
                key={z.id}
                className="grid items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4 flex items-center gap-2">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: z.color || '#E8590C' }}
                  />
                  <Input
                    value={z.name}
                    onChange={(e) => updateZone(z.id, { name: e.target.value })}
                    className="bg-white font-semibold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold text-neutral-500">
                    Envío (Gs.)
                  </label>
                  <Input
                    inputMode="numeric"
                    value={formatGsDigits(z.feeGs)}
                    onChange={(e) => updateZone(z.id, { feeGs: parseGsInput(e.target.value) })}
                    className="bg-white tabular-nums"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[10px] font-semibold text-neutral-500">
                    Pedido mín. (Gs.)
                  </label>
                  <Input
                    inputMode="numeric"
                    value={formatGsDigits(z.minOrderGs)}
                    onChange={(e) => updateZone(z.id, { minOrderGs: parseGsInput(e.target.value) })}
                    className="bg-white tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateZone(z.id, { isActive: !z.isActive })}
                    className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-bold cursor-pointer ${
                      z.isActive
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-neutral-200 bg-white text-neutral-500'
                    }`}
                  >
                    {z.isActive ? 'Activa' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteZone(z.id)}
                    aria-label="Eliminar zona"
                    className="flex h-10 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-950">
              Tarifa por kilómetro (distancia en línea recta × 1,3)
            </h3>
            <p className="text-xs text-neutral-500">
              Multiplicamos la distancia directa por 1,3 para aproximar el recorrido real por calles.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="km-base">Tarifa base (Gs.)</Label>
              <Input
                id="km-base"
                inputMode="numeric"
                value={formatGsDigits(perKm.baseFeeGs)}
                onChange={(e) => setPerKm({ ...perKm, baseFeeGs: parseGsInput(e.target.value) })}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="km-rate">Precio por km (Gs.)</Label>
              <Input
                id="km-rate"
                inputMode="numeric"
                value={formatGsDigits(perKm.perKmFeeGs)}
                onChange={(e) => setPerKm({ ...perKm, perKmFeeGs: parseGsInput(e.target.value) })}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="km-max">Radio máximo (km)</Label>
              <Input
                id="km-max"
                type="number"
                min={1}
                max={30}
                step={0.5}
                value={perKm.maxRadiusKm}
                onChange={(e) =>
                  setPerKm({ ...perKm, maxRadiusKm: Math.max(1, Number(e.target.value) || 1) })
                }
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="km-min">Pedido mínimo (Gs.)</Label>
              <Input
                id="km-min"
                inputMode="numeric"
                value={formatGsDigits(perKm.minOrderGs)}
                onChange={(e) => setPerKm({ ...perKm, minOrderGs: parseGsInput(e.target.value) })}
                className="tabular-nums"
              />
            </div>
          </div>

          {/* Coverage radius map preview */}
          <div className="h-56 w-full overflow-hidden rounded-2xl border border-neutral-200">
            <MapContainer
              center={[restaurant.location.lat, restaurant.location.lng]}
              zoom={12}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Circle
                center={[restaurant.location.lat, restaurant.location.lng]}
                radius={(perKm.maxRadiusKm / 1.3) * 1000}
                pathOptions={{ color: '#E8590C', fillColor: '#E8590C', fillOpacity: 0.12 }}
              />
              <CircleMarker
                center={[restaurant.location.lat, restaurant.location.lng]}
                radius={6}
                pathOptions={{ color: '#fff', fillColor: '#E8590C', fillOpacity: 1 }}
              />
            </MapContainer>
          </div>

          {/* Example cost breakdown */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-center text-xs tabular-nums">
            {[1, 3, Math.min(6, perKm.maxRadiusKm)].map((km) => {
              const estFee =
                Math.round((perKm.baseFeeGs + km * perKm.perKmFeeGs) / 500) * 500;
              return (
                <div key={km}>
                  <p className="text-neutral-500">A {km} km (ruta)</p>
                  <p className="font-extrabold text-neutral-950">{formatGs(estFee)}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Free Delivery & Estimated Time */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-neutral-950">Envío gratis y tiempos</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="del-free">Envío gratis desde (Gs.)</Label>
            <Input
              id="del-free"
              inputMode="numeric"
              value={freeDeliveryAboveRaw}
              onChange={(e) =>
                setFreeDeliveryAboveRaw(formatGsDigits(parseGsInput(e.target.value)))
              }
              placeholder="0 = desactivado"
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="del-min-ord">Pedido mínimo base (Gs.)</Label>
            <Input
              id="del-min-ord"
              inputMode="numeric"
              value={minOrderRaw}
              onChange={(e) => setMinOrderRaw(formatGsDigits(parseGsInput(e.target.value)))}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="del-tmin">Tiempo mínimo (min)</Label>
            <Input
              id="del-tmin"
              type="number"
              min={5}
              max={120}
              value={estMin}
              onChange={(e) => setEstMin(parseInt(e.target.value, 10) || 20)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="del-tmax">Tiempo máximo (min)</Label>
            <Input
              id="del-tmax"
              type="number"
              min={10}
              max={180}
              value={estMax}
              onChange={(e) => setEstMax(parseInt(e.target.value, 10) || 40)}
              className="tabular-nums"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="lg"
          disabled={saving}
          onClick={handleSave}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar delivery'}
        </Button>
      </div>
    </div>
  );
};
