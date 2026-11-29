import type { DeliveryZone, LatLng, Restaurant } from '../types';

/**
 * Standard ray-casting point-in-polygon algorithm.
 */
export function pointInPolygon(point: LatLng, polygon: LatLng[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  const x = point.lng;
  const y = point.lat;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }

  return inside;
}

/**
 * Straight-line distance in kilometers between two LatLng coordinates (Haversine formula).
 */
export function haversineDistanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Resolves the best matching delivery zone for a coordinate.
 * Rule: if the point falls inside multiple overlapping zones, pick the one with the LOWEST feeGs.
 */
export function resolveDeliveryZone(
  point: LatLng,
  zones: DeliveryZone[]
): DeliveryZone | null {
  const matching = zones.filter((z) => z.isActive && pointInPolygon(point, z.polygon));
  if (matching.length === 0) return null;

  matching.sort((a, b) => a.feeGs - b.feeGs || a.minOrderGs - b.minOrderGs);
  return matching[0];
}

export interface DeliveryQuote {
  zoneId: string;
  zoneName: string;
  baseFeeGs: number;
  feeGs: number;
  isFreeDelivery: boolean;
  minOrderGs: number;
  estimatedMinutesMin: number;
  estimatedMinutesMax: number;
  distanceKm?: number;
}

/**
 * Resolves delivery quote supporting BOTH polygon zones and per-km pricing (straight-line × 1.3),
 * plus free delivery threshold (freeDeliveryAboveGs).
 */
export function resolveRestaurantDeliveryQuote(
  restaurant: Restaurant,
  point: LatLng,
  subtotalGs = 0
): DeliveryQuote | null {
  const freeThreshold =
    restaurant.freeDeliveryAboveGs && restaurant.freeDeliveryAboveGs > 0
      ? restaurant.freeDeliveryAboveGs
      : 0;
  const qualifiesForFree = freeThreshold > 0 && subtotalGs >= freeThreshold;

  if (restaurant.deliveryPricingMode === 'per_km') {
    const cfg = restaurant.deliveryPerKmConfig ?? {
      baseFeeGs: 5000,
      perKmFeeGs: 2500,
      maxRadiusKm: 8,
      minOrderGs: restaurant.minOrderGs,
    };
    const straightKm = haversineDistanceKm(restaurant.location, point);
    const roadKm = Number((straightKm * 1.3).toFixed(2));
    if (roadKm > cfg.maxRadiusKm) {
      return null;
    }

    // Round to integer Guaraníes (nearest 500 for clean PY currency)
    const rawFee = cfg.baseFeeGs + roadKm * cfg.perKmFeeGs;
    const baseFeeGs = Math.max(0, Math.round(rawFee / 500) * 500);
    return {
      zoneId: 'per_km',
      zoneName: `Envío (${roadKm.toFixed(1)} km)`,
      baseFeeGs,
      feeGs: qualifiesForFree ? 0 : baseFeeGs,
      isFreeDelivery: qualifiesForFree,
      minOrderGs: Math.max(restaurant.minOrderGs, Math.round(cfg.minOrderGs)),
      estimatedMinutesMin: restaurant.estimatedTimeMin,
      estimatedMinutesMax: restaurant.estimatedTimeMax,
      distanceKm: roadKm,
    };
  }

  const zone = resolveDeliveryZone(point, restaurant.deliveryZones);
  if (!zone) return null;

  const baseFeeGs = Math.round(zone.feeGs);
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    baseFeeGs,
    feeGs: qualifiesForFree ? 0 : baseFeeGs,
    isFreeDelivery: qualifiesForFree,
    minOrderGs: Math.max(restaurant.minOrderGs, Math.round(zone.minOrderGs)),
    estimatedMinutesMin: zone.estimatedMinutesMin || restaurant.estimatedTimeMin,
    estimatedMinutesMax: zone.estimatedMinutesMax || restaurant.estimatedTimeMax,
  };
}

export function getLowestDeliveryFee(zones: DeliveryZone[]): number {
  const active = zones.filter((z) => z.isActive);
  if (active.length === 0) return 0;
  return Math.min(...active.map((z) => z.feeGs));
}

export function getLowestDeliveryFeeForRestaurant(restaurant: Restaurant): number {
  if (restaurant.deliveryPricingMode === 'per_km') {
    return Math.round(restaurant.deliveryPerKmConfig?.baseFeeGs ?? 0);
  }
  return getLowestDeliveryFee(restaurant.deliveryZones);
}
