import type { DayOfWeek, OpeningHour, PanelUser, Restaurant, Subscription } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { cleanPhonePY, isValidPhonePY } from '../lib/phone';
import { generateId } from '../lib/utils';
import { TEMBIU_PLAN } from './restaurantService';

const RESERVED_SLUGS = new Set([
  'panel',
  'admin',
  'registro',
  'pedido',
  'api',
  'login',
  'app',
  'soporte',
  'ayuda',
  'planes',
]);

export function buildUniqueSlug(rawName: string, existingSlugs: string[]): string {
  const base =
    rawName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'mi-local';

  const taken = new Set(existingSlugs.map((s) => s.toLowerCase()));
  let candidate = RESERVED_SLUGS.has(base) ? `${base}-py` : base;
  let counter = 2;
  while (taken.has(candidate) || RESERVED_SLUGS.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter++;
  }
  return candidate;
}

function createDefaultOpeningHours(): OpeningHour[] {
  const days: DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];
  return days.flatMap((dayOfWeek) => [
    {
      id: generateId(`oh_l_${dayOfWeek}`),
      dayOfWeek,
      openTime: '11:30',
      closeTime: '14:30',
    },
    {
      id: generateId(`oh_d_${dayOfWeek}`),
      dayOfWeek,
      openTime: '18:30',
      closeTime: '23:30',
    },
  ]);
}

export interface RegisterRestaurantInput {
  restaurantName: string;
  whatsapp: string;
  email: string;
  password: string;
  city?: string;
}

export interface RegisterRestaurantResult {
  restaurant: Restaurant;
  user: PanelUser;
  subscription: Subscription;
}

export async function registerNewRestaurantAccount(
  input: RegisterRestaurantInput
): Promise<RegisterRestaurantResult> {
  const state = useTembiuStore.getState();

  const name = input.restaurantName.trim();
  const cleanPhone = cleanPhonePY(input.whatsapp);
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2) {
    throw new Error('Escribí el nombre de tu restaurante (mínimo 2 caracteres).');
  }
  if (!isValidPhonePY(cleanPhone)) {
    throw new Error('Ingresá un número de WhatsApp válido de Paraguay (ej. 0981 234 567).');
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Ingresá un correo electrónico válido.');
  }
  if (password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }
  if (state.panelUsers.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Ya existe una cuenta registrada con ese correo electrónico.');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const restaurantId = generateId('rest');
  const slug = buildUniqueSlug(
    name,
    state.restaurants.map((r) => r.slug)
  );
  const shortName = name.slice(0, 12).trim() || 'Mi Local';
  const city = (input.city || 'Asunción').trim();

  // Default location in Asunción (Villa Morra / Centro) with an initial editable delivery polygon
  const centerLat = -25.2915;
  const centerLng = -57.5825;

  const restaurant: Restaurant = {
    id: restaurantId,
    slug,
    name,
    shortName,
    description: 'Pedidos directos por nuestra tienda online, sin comisión.',
    primaryColor: '#E8590C',
    logoEmoji: '🍽️',
    city,
    address: `Av. Mariscal López, ${city}`,
    location: { lat: centerLat, lng: centerLng },
    whatsapp: cleanPhone,
    instagram: `@${slug.replace(/-/g, '')}`,
    minOrderGs: 25000,
    estimatedTimeMin: 25,
    estimatedTimeMax: 45,
    isPaused: false,
    openingHours: createDefaultOpeningHours(),
    specialClosures: [],
    deliveryPricingMode: 'zones',
    deliveryZones: [
      {
        id: generateId('zone'),
        restaurantId,
        name: 'Zona Centro / Cercana',
        feeGs: 12000,
        minOrderGs: 25000,
        estimatedMinutesMin: 25,
        estimatedMinutesMax: 40,
        polygon: [
          { lat: centerLat + 0.014, lng: centerLng - 0.018 },
          { lat: centerLat + 0.014, lng: centerLng + 0.018 },
          { lat: centerLat - 0.014, lng: centerLng + 0.018 },
          { lat: centerLat - 0.014, lng: centerLng - 0.018 },
        ],
        isActive: true,
        color: '#E8590C',
      },
    ],
    deliveryPerKmConfig: {
      baseFeeGs: 10000,
      perKmFeeGs: 3000,
      maxRadiusKm: 7,
      minOrderGs: 25000,
    },
    freeDeliveryAboveGs: 0,
    acceptedPayments: {
      cash: true,
      transfer: true,
      pos: true,
    },
    bankTransferInfo: {
      bankName: 'Banco Itaú Paraguay',
      accountHolder: name,
      accountNumber: '',
      alias: `${slug.replace(/-/g, '.')}.py`,
      documentId: '',
    },
    autoAcceptOrders: false,
    allowScheduling: true,
    defaultEtaMinutes: 30,
    tableCount: 10,
    loyaltyEnabled: true,
    loyaltyStampsRequired: 10,
    loyaltyRewardLabel: '1 plato gratis en tu pedido #10',
    commissionComparePercent: 25,
    createdAt: nowIso,
  };

  // Determine whether launch offer slots are still available
  const pricing = state.platformPricing;
  const nowMs = now.getTime();
  const launchSlotsUsed = state.subscriptions.filter(
    (s) =>
      s.status !== 'cancelled' &&
      (s.is_launch_offer ||
        (s.launch_price_until && new Date(s.launch_price_until).getTime() > nowMs))
  ).length;
  const qualifiesForLaunch = launchSlotsUsed < pricing.launchMaxRestaurants;

  const launchUntil = new Date(now);
  launchUntil.setMonth(launchUntil.getMonth() + (pricing.launchDurationMonths || 12));

  const subscription: Subscription = {
    id: generateId('sub'),
    restaurantId,
    planName: TEMBIU_PLAN.name,
    billingCycle: 'monthly',
    base_price_gs: pricing.monthlyPriceGs,
    price_gs: qualifiesForLaunch ? pricing.launchMonthlyPriceGs : pricing.monthlyPriceGs,
    extra_branches: 0,
    is_launch_offer: qualifiesForLaunch,
    launch_price_until: qualifiesForLaunch ? launchUntil.toISOString() : undefined,
    status: 'trial_pending',
    signup_at: nowIso,
    grace_period_days: TEMBIU_PLAN.gracePeriodDays,
  };

  const user: PanelUser = {
    id: generateId('usr'),
    restaurantId,
    name: `Dueño de ${name}`,
    email,
    role: 'owner',
  };

  state._addRestaurant(restaurant);
  state._addSubscription(subscription);
  state._addPanelUser(user);
  state._setPanelPassword(email, password);
  state.setImpersonationSession(null);
  state.setPanelUser(user);

  return { restaurant, user, subscription };
}
