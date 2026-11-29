import type {
  Customer,
  Invoice,
  Order,
  OrderStatus,
  PaymentMethod,
  Subscription,
} from '../types';
import { INITIAL_PRODUCTS } from './menu';

// Deterministic PRNG so mock data is consistent and realistic
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMER_NAMES = [
  'Sofía Benítez',
  'Matías Galeano',
  'Camila Rojas',
  'Lucas Villalba',
  'Valentina Duarte',
  'Diego Cáceres',
  'Micaela Giménez',
  'Sebastián Vera',
  'Antonella Martínez',
  'Rodrigo González',
  'Belén Acosta',
  'Nicolás López',
  'Florencia Franco',
  'Alejandro Ortiz',
  'Gabriela Paredes',
  'Esteban Medina',
  'Lucía Insfrán',
  'Fernando Cabrera',
  'Paula Brizuela',
  'Marcos Aquino',
  'Jazmín Cardozo',
  'Hernán Bogado',
  'Romina Ayala',
  'Christian Sosa',
  'Noelia Morales',
  'Fabricio Torres',
  'Andrea Núñez',
  'Óscar Recalde',
  'Tamara Maidana',
  'Guillermo Espínola',
];

const NEIGHBORHOODS = [
  { name: 'Las Mercedes', street: 'Av. España', lat: -25.2845, lng: -57.621, zoneId: 'zone_dp_centro', zoneName: 'Centro', feeGs: 5000 },
  { name: 'Centro', street: 'Palma', lat: -25.2819, lng: -57.635, zoneId: 'zone_dp_centro', zoneName: 'Centro', feeGs: 5000 },
  { name: 'Sajonia', street: 'Av. Carlos Antonio López', lat: -25.2895, lng: -57.648, zoneId: 'zone_dp_centro', zoneName: 'Centro', feeGs: 5000 },
  { name: 'San Roque', street: 'Eligio Ayala', lat: -25.2875, lng: -57.629, zoneId: 'zone_dp_centro', zoneName: 'Centro', feeGs: 5000 },
  { name: 'Villa Morra', street: 'Av. Mariscal López', lat: -25.2948, lng: -57.582, zoneId: 'zone_dp_zona2', zoneName: 'Zona 2', feeGs: 10000 },
  { name: 'Recoleta', street: 'Choferes del Chaco', lat: -25.3012, lng: -57.591, zoneId: 'zone_dp_zona2', zoneName: 'Zona 2', feeGs: 10000 },
  { name: 'Carmelitas', street: 'Av. España', lat: -25.2812, lng: -57.579, zoneId: 'zone_dp_zona2', zoneName: 'Zona 2', feeGs: 10000 },
  { name: 'Barrio Obrero', street: 'Av. Estados Unidos', lat: -25.308, lng: -57.638, zoneId: 'zone_dp_zona2', zoneName: 'Zona 2', feeGs: 10000 },
  { name: 'Mburucuyá', street: 'Av. Santísima Trinidad', lat: -25.268, lng: -57.581, zoneId: 'zone_dp_zona2', zoneName: 'Zona 2', feeGs: 10000 },
];

const REFERENCES = [
  'Portón negro, frente a la farmacia',
  'Edificio de ladrillo visto, timbre 3B',
  'Casa blanca con reja gris, al lado de la despensa',
  'A media cuadra de la plaza, portón automático',
  'Local comercial con cartel azul, tocar timbre',
  'Casa esquina, portón marrón',
];

export function generateSeedData(): {
  customers: Customer[];
  orders: Order[];
  subscriptions: Subscription[];
  invoices: Invoice[];
} {
  const rand = mulberry32(20261127);
  const now = Date.now();
  const donPepeProducts = INITIAL_PRODUCTS.filter(
    (p) => p.restaurantId === 'rest_don_pepe' && !p.isSoldOut && p.priceGs > 0
  );

  // 1. Create 30 customers for Don Pepe with realistic CRM profiles
  const SEED_TAGS = [
    ['Sin cebolla', 'Oficina'],
    ['Cliente antiguo'],
    ['Pide los viernes'],
    ['Prefiere transferencia'],
    ['Familia numerosa'],
  ];
  const SEED_NOTES = [
    'Siempre pide salsa de ajo extra aparte.',
    'Tocar timbre 2 veces, portón eléctrico.',
    'Suele pedir para todo el equipo de la oficina.',
    '',
    'Prefiere el lomito bien cocido.',
  ];

  const customers: Customer[] = CUSTOMER_NAMES.map((name, idx) => {
    const nb = NEIGHBORHOODS[idx % NEIGHBORHOODS.length];
    const phone =
      idx === 0
        ? '0981123456' // Friendly test account for Mis Pedidos & auto-fill (ready for loyalty reward!)
        : `098${(idx % 5) + 1}${String(210000 + idx * 1731).slice(0, 6)}`;

    return {
      id: `cust_dp_${String(idx + 1).padStart(2, '0')}`,
      restaurantId: 'rest_don_pepe',
      name,
      phone,
      savedAddresses: [
        {
          id: `addr_dp_${idx + 1}_1`,
          label: 'Casa',
          street: nb.street,
          number: String(450 + idx * 37),
          neighborhood: nb.name,
          reference: REFERENCES[idx % REFERENCES.length],
          lat: nb.lat + (rand() - 0.5) * 0.004,
          lng: nb.lng + (rand() - 0.5) * 0.004,
        },
      ],
      loyaltyStamps: 0,
      marketingOptIn: idx % 2 === 0, // ~50% accepted promos at checkout
      notes: idx < 10 ? SEED_NOTES[idx % SEED_NOTES.length] : '',
      tags: idx < 8 ? SEED_TAGS[idx % SEED_TAGS.length] : [],
      totalOrders: 0,
      totalSpentGs: 0,
      createdAt: new Date(now - (40 + (idx % 50)) * 86400000).toISOString(),
    };
  });

  // 2. Create 148 historical orders spanning last 75 days so:
  // - Current & previous 30-day windows both have rich comparison data
  // - Customers naturally populate ALL 5 segments:
  //   * idx 0..3: VIP + Frecuentes (high spend, frequent in last 60d)
  //   * idx 4..13: Frecuentes (4+ orders in last 60d)
  //   * idx 14..18: En riesgo (ordered weekly 25-60d ago, silent for >= 22d)
  //   * idx 19..23: Perdidos (last order 65-80d ago)
  //   * idx 24..29: Nuevos (1 order in last 15d)
  const orders: Order[] = [];
  const payments: PaymentMethod[] = ['cash', 'transfer', 'pos'];
  const drivers = ['drv_carlos', 'drv_mario'];

  interface PlannedOrder {
    custIdx: number;
    daysAgo: number;
    isManual?: boolean;
    forceStatus?: OrderStatus;
  }

  const planned: PlannedOrder[] = [];

  // VIP & Frecuentes (idx 0..13): active across last 58 days
  for (let c = 0; c <= 13; c++) {
    const count = c <= 3 ? 9 : 6;
    for (let k = 0; k < count; k++) {
      const daysAgo = Math.max(0, Math.floor((k * 56) / count + rand() * 3));
      planned.push({ custIdx: c, daysAgo, isManual: (c + k) % 7 === 0 });
    }
  }

  // En riesgo (idx 14..18): ordered weekly between 24 and 56 days ago, silent last 23 days
  for (let c = 14; c <= 18; c++) {
    for (const d of [24, 31, 38, 45, 52]) {
      planned.push({ custIdx: c, daysAgo: d + Math.floor(rand() * 2) });
    }
  }

  // Perdidos (idx 19..23): last ordered 64-82 days ago
  for (let c = 19; c <= 23; c++) {
    planned.push({ custIdx: c, daysAgo: 65 + (c - 19) * 3 });
    if (c % 2 === 0) {
      planned.push({ custIdx: c, daysAgo: 74 + (c - 19) * 2 });
    }
  }

  // Nuevos (idx 24..29): exactly 1 order within last 18 days
  for (let c = 24; c <= 29; c++) {
    planned.push({ custIdx: c, daysAgo: 2 + (c - 24) * 3 });
  }

  // Add 4 active live orders for today so Kanban is ready immediately
  planned.push({ custIdx: 0, daysAgo: 0, forceStatus: 'on_the_way' });
  planned.push({ custIdx: 1, daysAgo: 0, forceStatus: 'confirmed' });
  planned.push({ custIdx: 2, daysAgo: 0, forceStatus: 'preparing' });
  planned.push({ custIdx: 3, daysAgo: 0, forceStatus: 'pending' });

  // Sort oldest -> newest so order numbers increment chronologically
  planned.sort((a, b) => b.daysAgo - a.daysAgo);

  for (let i = 0; i < planned.length; i++) {
    const plan = planned[i];
    const customer = customers[plan.custIdx];
    const addr = customer.savedAddresses[0];
    const nb = NEIGHBORHOODS.find((n) => n.name === addr.neighborhood) || NEIGHBORHOODS[0];

    const isLunch = rand() < 0.34;
    const hour = isLunch ? 11 + Math.floor(rand() * 3) : 18 + Math.floor(rand() * 5);
    const minute = Math.floor(rand() * 60);
    const orderDate = new Date(now - plan.daysAgo * 86400000);
    orderDate.setHours(hour, minute, 0, 0);
    if (plan.forceStatus) {
      const minsBack =
        plan.forceStatus === 'pending'
          ? 2
          : plan.forceStatus === 'confirmed'
          ? 9
          : plan.forceStatus === 'preparing'
          ? 16
          : 26;
      orderDate.setTime(now - minsBack * 60000);
    } else if (orderDate.getTime() > now - 35 * 60000) {
      orderDate.setTime(now - (45 + (i % 90)) * 60000);
    }

    const fulfillmentRoll = rand();
    const fulfillmentType =
      fulfillmentRoll < 0.72 ? 'delivery' : fulfillmentRoll < 0.88 ? 'pickup' : 'dine_in';

    const isVipCust = plan.custIdx <= 3;
    const itemCount = isVipCust ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 3);
    const items = [];
    let subtotalGs = 0;

    for (let k = 0; k < itemCount; k++) {
      const prod = donPepeProducts[Math.floor(rand() * donPepeProducts.length)];
      const qty = isVipCust && rand() < 0.45 ? 2 : rand() < 0.8 ? 1 : 2;
      const unitPrice = prod.promoPriceGs ?? prod.priceGs;
      const lineTotal = unitPrice * qty;
      subtotalGs += lineTotal;
      items.push({
        id: `oi_${i}_${k}`,
        productId: prod.id,
        name_snapshot: prod.name,
        unit_price: unitPrice,
        options: [],
        options_unit_total: 0,
        quantity: qty,
        line_total: lineTotal,
        emoji: prod.emoji,
      });
    }

    const deliveryFeeGs = fulfillmentType === 'delivery' ? nb.feeGs : 0;
    const discountGs = i % 14 === 0 ? Math.round(subtotalGs * 0.1) : 0;
    const totalGs = Math.max(0, subtotalGs - discountGs + deliveryFeeGs);
    const paymentMethod = payments[Math.floor(rand() * payments.length)];

    let status: OrderStatus = plan.forceStatus ?? 'delivered';
    if (!plan.forceStatus && i % 31 === 0) status = 'cancelled';
    else if (!plan.forceStatus && i % 43 === 0) status = 'rejected';

    const createdAtIso = orderDate.toISOString();
    const deliveryMins = 28 + Math.floor(rand() * 22); // 28–49 min realistic delivery time
    const estDate = new Date(orderDate.getTime() + 40 * 60000).toISOString();

    const statusHistory: Order['statusHistory'] = [
      { id: `sh_${i}_1`, status: 'pending', timestamp: createdAtIso, actor: 'Cliente' },
    ];

    if (status === 'rejected') {
      statusHistory.push({
        id: `sh_${i}_2`,
        status: 'rejected',
        timestamp: new Date(orderDate.getTime() + 4 * 60000).toISOString(),
        reason: 'Sin stock del ingrediente principal',
        actor: 'Local',
      });
    } else if (status !== 'pending') {
      statusHistory.push({
        id: `sh_${i}_2`,
        status: 'confirmed',
        timestamp: new Date(orderDate.getTime() + 3 * 60000).toISOString(),
        actor: 'Local',
      });
      if (['preparing', 'ready', 'on_the_way', 'delivered'].includes(status)) {
        statusHistory.push({
          id: `sh_${i}_3`,
          status: 'preparing',
          timestamp: new Date(orderDate.getTime() + 7 * 60000).toISOString(),
          actor: 'Cocina',
        });
      }
      if (['ready', 'on_the_way', 'delivered'].includes(status)) {
        statusHistory.push({
          id: `sh_${i}_4`,
          status: 'ready',
          timestamp: new Date(orderDate.getTime() + Math.max(15, deliveryMins - 14) * 60000).toISOString(),
          actor: 'Cocina',
        });
      }
      if (fulfillmentType === 'delivery' && ['on_the_way', 'delivered'].includes(status)) {
        statusHistory.push({
          id: `sh_${i}_5`,
          status: 'on_the_way',
          timestamp: new Date(orderDate.getTime() + Math.max(18, deliveryMins - 10) * 60000).toISOString(),
          actor: drivers[i % 2] === 'drv_carlos' ? 'Carlos' : 'Mario',
        });
      }
      if (status === 'delivered') {
        statusHistory.push({
          id: `sh_${i}_6`,
          status: 'delivered',
          timestamp: new Date(orderDate.getTime() + deliveryMins * 60000).toISOString(),
          actor: 'Sistema',
        });
      }
      if (status === 'cancelled') {
        statusHistory.push({
          id: `sh_${i}_c`,
          status: 'cancelled',
          timestamp: new Date(orderDate.getTime() + 10 * 60000).toISOString(),
          reason: 'Cliente solicitó cancelar por demora',
          actor: 'Local',
        });
      }
    }

    const orderNum = `#${String(i + 1).padStart(4, '0')}`;
    const token = `tkdp${(i + 101).toString(36)}x${Math.floor(rand() * 899999 + 100000)}`;
    const isManualOrder = Boolean(plan.isManual && fulfillmentType !== 'dine_in');
    const orderSource = isManualOrder
      ? 'manual'
      : fulfillmentType === 'dine_in'
      ? 'table_qr'
      : 'link';

    const order: Order = {
      id: `ord_dp_${i + 1}`,
      restaurantId: 'rest_don_pepe',
      restaurantSlug: 'don-pepe',
      orderNumber: orderNum,
      trackingToken: token,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      fulfillmentType,
      orderSource,
      tableNumber: fulfillmentType === 'dine_in' ? String((i % 10) + 1) : undefined,
      deliveryAddress:
        fulfillmentType === 'delivery'
          ? {
              street: addr.street,
              number: addr.number,
              neighborhood: addr.neighborhood,
              reference: addr.reference,
              lat: addr.lat,
              lng: addr.lng,
              zoneId: nb.zoneId,
              zoneName: nb.zoneName,
            }
          : undefined,
      isScheduled: false,
      paymentMethod,
      cashPayWithGs: paymentMethod === 'cash' ? Math.ceil(totalGs / 50000) * 50000 : undefined,
      cashChangeGs:
        paymentMethod === 'cash'
          ? Math.ceil(totalGs / 50000) * 50000 - totalGs
          : undefined,
      marketingOptIn: customer.marketingOptIn,
      items,
      subtotalGs,
      discountGs,
      couponCode: discountGs > 0 ? 'BIENVENIDO10' : undefined,
      deliveryFeeGs,
      totalGs,
      status,
      statusHistory,
      rejectionReason: status === 'rejected' ? 'Sin stock del ingrediente principal' : undefined,
      cancellationReason: status === 'cancelled' ? 'Cliente solicitó cancelar por demora' : undefined,
      driverId:
        fulfillmentType === 'delivery' && ['on_the_way', 'delivered'].includes(status)
          ? drivers[i % 2]
          : undefined,
      estimatedDeliveryTime: estDate,
      isManualOrder,
      rating: status === 'delivered' && i % 3 !== 0 ? (i % 5 === 0 ? 4 : 5) : undefined,
      createdAt: createdAtIso,
      updatedAt: statusHistory[statusHistory.length - 1].timestamp,
    };

    orders.push(order);

    // Update customer aggregates
    if (status !== 'rejected' && status !== 'cancelled') {
      customer.totalOrders += 1;
      customer.totalSpentGs += totalGs;
      customer.loyaltyStamps = (customer.loyaltyStamps + 1) % 8;
      customer.lastOrderAt = createdAtIso;
    }
  }

  // Ensure Sofía Benítez (0981123456) has 8 stamps ready to test automatic checkout loyalty reward!
  if (customers[0]) {
    customers[0].loyaltyStamps = 8;
  }

  // 2b. Seed realistic orders across the 5 additional mock restaurants so Dashboard, Risk Alerts, and Funnel have rich live data
  const extraOrderPlans: Array<{
    restaurantId: string;
    restaurantSlug: string;
    productId: string;
    productName: string;
    productEmoji: string;
    unitPrice: number;
    daysAgoList: number[];
  }> = [
    // Parrilla Ña Eustaquia (active, healthy: 24 orders in last 30d, 15 in last 14d, 3 today)
    {
      restaurantId: 'rest_na_eustaquia',
      restaurantSlug: 'na-eustaquia',
      productId: 'prod_ne_asado',
      productName: 'Costilla a la Estaca (500 g) + Mandioca',
      productEmoji: '🥩',
      unitPrice: 78000,
      daysAgoList: [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 36, 44, 55],
    },
    // Sushi Kaze Asunción (active annual, CHURN RISK: only 6 orders in last 14 days!)
    {
      restaurantId: 'rest_sushi_kaze',
      restaurantSlug: 'sushi-kaze',
      productId: 'prod_sk_combo20',
      productName: 'Combo Kaze 20 piezas',
      productEmoji: '🍣',
      unitPrice: 115000,
      daysAgoList: [1, 4, 7, 9, 11, 13, 18, 22, 27, 34, 41],
    },
    // Empanadas Don Raúl (past_due, CHURN RISK: 7 orders in last 14 days, has pending_review receipt)
    {
      restaurantId: 'rest_don_raul',
      restaurantSlug: 'don-raul',
      productId: 'prod_dr_docena',
      productName: 'Docena de Empanadas Surtidas',
      productEmoji: '🥟',
      unitPrice: 66000,
      daysAgoList: [0, 2, 5, 7, 10, 12, 13, 18, 23, 28, 33],
    },
    // Chipas y Café Guaraní (suspended, last order 9 days ago)
    {
      restaurantId: 'rest_chipas_guarani',
      restaurantSlug: 'chipas-guarani',
      productId: 'prod_cg_combo',
      productName: 'Combo 6 Chipas al Tatakua + Cocido',
      productEmoji: '🥐',
      unitPrice: 36000,
      daysAgoList: [9, 14, 21, 31, 42, 49],
    },
    // Burguesía Burger Bar (cancelled this month, last order 16 days ago)
    {
      restaurantId: 'rest_burguesia',
      restaurantSlug: 'burguesia',
      productId: 'prod_bg_smash',
      productName: 'Double Smash Cheddar + Papas',
      productEmoji: '🍔',
      unitPrice: 54000,
      daysAgoList: [16, 20, 25, 31, 38],
    },
  ];

  let extraSeq = 1;
  for (const plan of extraOrderPlans) {
    plan.daysAgoList.forEach((daysAgo, idx) => {
      const ordDate = new Date(now - daysAgo * 86400000 - (idx + 1) * 42 * 60000);
      const iso = ordDate.toISOString();
      const qty = (idx % 3) === 0 ? 2 : 1;
      const subtotalGs = plan.unitPrice * qty;
      const deliveryFeeGs = 6000;
      const totalGs = subtotalGs + deliveryFeeGs;
      const paymentMethod = payments[(extraSeq + idx) % payments.length];
      const custName = CUSTOMER_NAMES[(extraSeq * 3 + idx) % CUSTOMER_NAMES.length];
      const custPhone = `098${((extraSeq + idx) % 5) + 1}${String(410000 + extraSeq * 197).slice(0, 6)}`;

      orders.push({
        id: `ord_extra_${plan.restaurantSlug}_${idx + 1}`,
        restaurantId: plan.restaurantId,
        restaurantSlug: plan.restaurantSlug,
        orderNumber: `#${String(200 + extraSeq).padStart(4, '0')}`,
        trackingToken: `tk${plan.restaurantSlug.slice(0, 3)}${extraSeq}x${1000 + idx}`,
        customerId: `cust_extra_${plan.restaurantSlug}_${idx + 1}`,
        customerName: custName,
        customerPhone: custPhone,
        fulfillmentType: 'delivery',
        orderSource: 'link',
        isScheduled: false,
        paymentMethod,
        marketingOptIn: idx % 2 === 0,
        items: [
          {
            id: `oi_ex_${extraSeq}_1`,
            productId: plan.productId,
            name_snapshot: plan.productName,
            unit_price: plan.unitPrice,
            options: [],
            options_unit_total: 0,
            quantity: qty,
            line_total: subtotalGs,
            emoji: plan.productEmoji,
          },
        ],
        subtotalGs,
        discountGs: 0,
        deliveryFeeGs,
        totalGs,
        status: 'delivered',
        statusHistory: [
          { id: `sh_ex_${extraSeq}_1`, status: 'pending', timestamp: iso, actor: 'Cliente' },
          {
            id: `sh_ex_${extraSeq}_2`,
            status: 'delivered',
            timestamp: new Date(ordDate.getTime() + 34 * 60000).toISOString(),
            actor: 'Sistema',
          },
        ],
        estimatedDeliveryTime: new Date(ordDate.getTime() + 40 * 60000).toISOString(),
        createdAt: iso,
        updatedAt: new Date(ordDate.getTime() + 34 * 60000).toISOString(),
      });
      extraSeq++;
    });
  }

  // Sort orders newest first
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // 3. Subscriptions across all 6 statuses (Single plan: "Tembiú · Todo incluido")
  const subscriptions: Subscription[] = [
    {
      id: 'sub_don_pepe',
      restaurantId: 'rest_don_pepe',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 250000, // Launch offer (first 20 restaurants)
      extra_branches: 0,
      is_launch_offer: true,
      launch_price_until: new Date(now + 355 * 86400000).toISOString(),
      status: 'trial', // 4 days remaining
      signup_at: new Date(now - 10 * 86400000).toISOString(),
      trial_started_at: new Date(now - 3 * 86400000).toISOString(),
      trial_ends_at: new Date(now + 4 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_pizzeria_bella',
      restaurantId: 'rest_pizzeria_bella',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 250000, // Launch offer
      extra_branches: 0,
      is_launch_offer: true,
      launch_price_until: new Date(now + 363 * 86400000).toISOString(),
      status: 'trial_pending', // Waiting for first order to start 7-day trial!
      signup_at: new Date(now - 2 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_na_eustaquia',
      restaurantId: 'rest_na_eustaquia',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 250000, // Launch offer + 1 extra branch = Gs. 400.000/mes
      extra_branches: 1,
      is_launch_offer: true,
      launch_price_until: new Date(now + 303 * 86400000).toISOString(),
      status: 'active',
      signup_at: new Date(now - 62 * 86400000).toISOString(),
      trial_started_at: new Date(now - 60 * 86400000).toISOString(),
      trial_ends_at: new Date(now - 53 * 86400000).toISOString(),
      current_period_start: new Date(now - 5 * 86400000).toISOString(),
      current_period_end: new Date(now + 25 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_sushi_kaze',
      restaurantId: 'rest_sushi_kaze',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'annual',
      base_price_gs: 3500000,
      price_gs: 250000,
      extra_branches: 0,
      is_launch_offer: true,
      launch_price_until: new Date(now + 317 * 86400000).toISOString(),
      status: 'active',
      signup_at: new Date(now - 48 * 86400000).toISOString(),
      trial_started_at: new Date(now - 47 * 86400000).toISOString(),
      trial_ends_at: new Date(now - 40 * 86400000).toISOString(),
      current_period_start: new Date(now - 14 * 86400000).toISOString(),
      current_period_end: new Date(now + 351 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_don_raul',
      restaurantId: 'rest_don_raul',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 250000, // Launch offer
      extra_branches: 0,
      is_launch_offer: true,
      launch_price_until: new Date(now + 329 * 86400000).toISOString(),
      status: 'past_due',
      signup_at: new Date(now - 36 * 86400000).toISOString(),
      trial_started_at: new Date(now - 35 * 86400000).toISOString(),
      trial_ends_at: new Date(now - 28 * 86400000).toISOString(),
      current_period_start: new Date(now - 32 * 86400000).toISOString(),
      current_period_end: new Date(now - 2 * 86400000).toISOString(),
      past_due_since: new Date(now - 2 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_chipas_guarani',
      restaurantId: 'rest_chipas_guarani',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 350000,
      extra_branches: 0,
      is_launch_offer: false,
      status: 'suspended',
      signup_at: new Date(now - 55 * 86400000).toISOString(),
      trial_started_at: new Date(now - 54 * 86400000).toISOString(),
      trial_ends_at: new Date(now - 47 * 86400000).toISOString(),
      current_period_start: new Date(now - 37 * 86400000).toISOString(),
      current_period_end: new Date(now - 7 * 86400000).toISOString(),
      past_due_since: new Date(now - 7 * 86400000).toISOString(),
      grace_period_days: 5,
    },
    {
      id: 'sub_burguesia',
      restaurantId: 'rest_burguesia',
      planName: 'Tembiú · Todo incluido',
      billingCycle: 'monthly',
      base_price_gs: 350000,
      price_gs: 250000,
      extra_branches: 0,
      is_launch_offer: false,
      status: 'cancelled',
      signup_at: new Date(now - 42 * 86400000).toISOString(),
      trial_started_at: new Date(now - 41 * 86400000).toISOString(),
      trial_ends_at: new Date(now - 34 * 86400000).toISOString(),
      current_period_start: new Date(now - 34 * 86400000).toISOString(),
      current_period_end: new Date(now - 4 * 86400000).toISOString(),
      cancelled_at: new Date(now - 5 * 86400000).toISOString(),
      grace_period_days: 5,
    },
  ];

  // 4. Invoices across paid, pending, pending_review (with receipt!), and overdue
  const invoices: Invoice[] = [
    {
      id: 'inv_dp_upcoming',
      subscriptionId: 'sub_don_pepe',
      restaurantId: 'rest_don_pepe',
      amountGs: 250000,
      status: 'pending',
      periodLabel: 'Mes 1 (Oferta lanzamiento)',
      dueDate: new Date(now + 4 * 86400000).toISOString(),
      createdAt: new Date(now - 3 * 86400000).toISOString(),
    },
    {
      id: 'inv_ne_curr',
      subscriptionId: 'sub_na_eustaquia',
      restaurantId: 'rest_na_eustaquia',
      amountGs: 400000,
      status: 'paid',
      periodLabel: 'Mensualidad + 1 sucursal extra',
      dueDate: new Date(now - 5 * 86400000).toISOString(),
      paidAt: new Date(now - 5 * 86400000).toISOString(),
      receiptUrl: '/mock-comprobante-transferencia.svg',
      paymentNote: 'Transferencia SIPAP verificada',
      verifiedBy: 'admin@tembiu.com',
      verifiedAt: new Date(now - 5 * 86400000).toISOString(),
      createdAt: new Date(now - 8 * 86400000).toISOString(),
    },
    {
      id: 'inv_sk_annual',
      subscriptionId: 'sub_sushi_kaze',
      restaurantId: 'rest_sushi_kaze',
      amountGs: 3500000,
      status: 'paid',
      periodLabel: 'Plan Anual (12 meses · 2 meses gratis)',
      dueDate: new Date(now - 14 * 86400000).toISOString(),
      paidAt: new Date(now - 14 * 86400000).toISOString(),
      receiptUrl: '/mock-comprobante-transferencia.svg',
      paymentNote: 'Transferencia Banco Itaú confirmada',
      verifiedBy: 'admin@tembiu.com',
      verifiedAt: new Date(now - 14 * 86400000).toISOString(),
      createdAt: new Date(now - 15 * 86400000).toISOString(),
    },
    {
      id: 'inv_dr_review',
      subscriptionId: 'sub_don_raul',
      restaurantId: 'rest_don_raul',
      amountGs: 250000,
      status: 'pending_review',
      periodLabel: 'Mensualidad · Oferta lanzamiento',
      dueDate: new Date(now - 2 * 86400000).toISOString(),
      receiptUrl: '/mock-comprobante-transferencia.svg',
      paymentNote: 'Comprobante enviado por el local · pendiente de verificación',
      createdAt: new Date(now - 4 * 86400000).toISOString(),
    },
    {
      id: 'inv_dr_prev',
      subscriptionId: 'sub_don_raul',
      restaurantId: 'rest_don_raul',
      amountGs: 250000,
      status: 'paid',
      periodLabel: 'Mes 1 (Oferta lanzamiento)',
      dueDate: new Date(now - 32 * 86400000).toISOString(),
      paidAt: new Date(now - 32 * 86400000).toISOString(),
      verifiedBy: 'admin@tembiu.com',
      createdAt: new Date(now - 34 * 86400000).toISOString(),
    },
    {
      id: 'inv_cg_overdue',
      subscriptionId: 'sub_chipas_guarani',
      restaurantId: 'rest_chipas_guarani',
      amountGs: 350000,
      status: 'overdue',
      periodLabel: 'Mensualidad · Plan regular',
      dueDate: new Date(now - 7 * 86400000).toISOString(),
      createdAt: new Date(now - 12 * 86400000).toISOString(),
    },
    {
      id: 'inv_cg_prev',
      subscriptionId: 'sub_chipas_guarani',
      restaurantId: 'rest_chipas_guarani',
      amountGs: 350000,
      status: 'paid',
      periodLabel: 'Mes anterior · Plan regular',
      dueDate: new Date(now - 37 * 86400000).toISOString(),
      paidAt: new Date(now - 37 * 86400000).toISOString(),
      verifiedBy: 'admin@tembiu.com',
      createdAt: new Date(now - 40 * 86400000).toISOString(),
    },
    {
      id: 'inv_bg_prev',
      subscriptionId: 'sub_burguesia',
      restaurantId: 'rest_burguesia',
      amountGs: 250000,
      status: 'paid',
      periodLabel: 'Mes 1 (Oferta lanzamiento)',
      dueDate: new Date(now - 34 * 86400000).toISOString(),
      paidAt: new Date(now - 34 * 86400000).toISOString(),
      verifiedBy: 'admin@tembiu.com',
      createdAt: new Date(now - 35 * 86400000).toISOString(),
    },
  ];

  return { customers, orders, subscriptions, invoices };
}
