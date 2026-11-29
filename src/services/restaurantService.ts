import type { BillingCycle, Invoice, Restaurant, Subscription } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { generateId } from '../lib/utils';

export const TEMBIU_PLAN = {
  name: 'Tembiú · Todo incluido',
  monthlyPriceGs: 350000,
  annualPriceGs: 3500000, // paga 10, usa 12
  extraBranchMonthlyGs: 150000,
  launchMonthlyPriceGs: 250000, // primeros 20 restaurantes por 12 meses
  launchMaxRestaurants: 20,
  launchDurationMonths: 12,
  trialDays: 7,
  trialAutoStartAfterSignupDays: 14,
  gracePeriodDays: 5,
  bankInfo: {
    bankName: 'Banco Itaú Paraguay',
    accountHolder: 'Tembiú Plataforma S.A.',
    accountNumber: '800-519204-7',
    alias: 'tembiu.py',
    documentId: 'RUC 80129450-1',
  },
} as const;

/**
 * Evaluates subscription rules:
 * - If trial_pending and >14 days since signup_at with no order, starts 7-day trial automatically.
 * - If trial and trial_ends_at has passed, transitions to past_due (shows payment screen + 5-day grace).
 * - If past_due and >=5 days past past_due_since, transitions to suspended (read-only panel & storefront disabled).
 */
export function evaluateSubscriptionRules(sub: Subscription, now: Date = new Date()): Subscription {
  const nowMs = now.getTime();
  const signupMs = new Date(sub.signup_at).getTime();

  let current = { ...sub };

  if (current.status === 'trial_pending') {
    const fourteenDaysMs = TEMBIU_PLAN.trialAutoStartAfterSignupDays * 86400000;
    if (nowMs - signupMs >= fourteenDaysMs) {
      const trialStart = new Date(signupMs + fourteenDaysMs);
      const trialEnd = new Date(trialStart.getTime() + TEMBIU_PLAN.trialDays * 86400000);
      current = {
        ...current,
        status: nowMs > trialEnd.getTime() ? 'past_due' : 'trial',
        trial_started_at: trialStart.toISOString(),
        trial_ends_at: trialEnd.toISOString(),
        past_due_since: nowMs > trialEnd.getTime() ? trialEnd.toISOString() : undefined,
      };
    }
  }

  if (current.status === 'trial' && current.trial_ends_at) {
    const trialEndMs = new Date(current.trial_ends_at).getTime();
    if (nowMs >= trialEndMs) {
      current = {
        ...current,
        status: 'past_due',
        past_due_since: current.past_due_since || current.trial_ends_at,
      };
    }
  }

  if (current.status === 'past_due' && current.past_due_since) {
    const pastDueMs = new Date(current.past_due_since).getTime();
    const graceMs = (current.grace_period_days || TEMBIU_PLAN.gracePeriodDays) * 86400000;
    if (nowMs - pastDueMs >= graceMs) {
      current = {
        ...current,
        status: 'suspended',
      };
    }
  }

  return current;
}

export function getTrialDaysRemaining(sub: Subscription, now: Date = new Date()): number | null {
  if (sub.status !== 'trial' || !sub.trial_ends_at) return null;
  const diffMs = new Date(sub.trial_ends_at).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / 86400000));
}

export function getGraceDaysRemaining(sub: Subscription, now: Date = new Date()): number | null {
  if (sub.status !== 'past_due' || !sub.past_due_since) return null;
  const graceDays = sub.grace_period_days || TEMBIU_PLAN.gracePeriodDays;
  const endGraceMs = new Date(sub.past_due_since).getTime() + graceDays * 86400000;
  return Math.max(0, Math.ceil((endGraceMs - now.getTime()) / 86400000));
}

export function isTrialExpiredAwaitingFirstPayment(sub: Subscription): boolean {
  return sub.status === 'past_due' && !sub.current_period_start;
}

export function isPanelReadOnlyForSubscription(sub: Subscription | null | undefined): boolean {
  if (!sub) return false;
  return sub.status === 'suspended' || sub.status === 'cancelled';
}

export function getRecurringTotalGs(
  sub: Subscription,
  now: Date = new Date(),
  pricingOverride?: {
    monthlyPriceGs: number;
    annualPriceGs: number;
    extraBranchMonthlyGs: number;
  }
): number {
  const pricing = pricingOverride ?? useTembiuStore.getState().platformPricing;
  const launchActive =
    Boolean(sub.launch_price_until) && new Date(sub.launch_price_until!).getTime() > now.getTime();

  let rawTotal = 0;
  if (sub.billingCycle === 'annual') {
    const branchesAnnual = sub.extra_branches * pricing.extraBranchMonthlyGs * 10;
    rawTotal = pricing.annualPriceGs + branchesAnnual;
  } else {
    const baseMonthly = launchActive ? sub.price_gs : pricing.monthlyPriceGs;
    rawTotal = baseMonthly + sub.extra_branches * pricing.extraBranchMonthlyGs;
  }

  let discounted = rawTotal;
  if (sub.discount_percent && sub.discount_percent > 0) {
    const pct = Math.min(100, Math.max(0, sub.discount_percent));
    discounted = Math.round(discounted * (1 - pct / 100));
  }
  if (sub.discount_fixed_gs && sub.discount_fixed_gs > 0) {
    discounted = Math.max(0, discounted - Math.round(sub.discount_fixed_gs));
  }
  return Math.max(0, Math.round(discounted));
}

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  const state = useTembiuStore.getState();
  const normalized = slug.trim().toLowerCase();
  return state.restaurants.find((r) => r.slug.toLowerCase() === normalized) ?? null;
}

export async function getAllRestaurants(): Promise<Restaurant[]> {
  return useTembiuStore.getState().restaurants;
}

export async function getSubscription(restaurantId: string): Promise<Subscription | null> {
  const state = useTembiuStore.getState();
  const found = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!found) return null;

  const evaluated = evaluateSubscriptionRules(found);
  if (evaluated.status !== found.status) {
    state._updateSubscription(found.id, evaluated);
  }
  return evaluated;
}

export async function getInvoices(restaurantId: string): Promise<Invoice[]> {
  return useTembiuStore
    .getState()
    .invoices.filter((inv) => inv.restaurantId === restaurantId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Starts the 7-day free trial immediately when the restaurant receives its first order.
 */
export async function startTrialOnFirstOrderIfPending(
  restaurantId: string
): Promise<Subscription | null> {
  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!sub || sub.status !== 'trial_pending') return sub ?? null;

  const now = new Date();
  const endsAt = new Date(now.getTime() + TEMBIU_PLAN.trialDays * 86400000);
  const patch: Partial<Subscription> = {
    status: 'trial',
    trial_started_at: now.toISOString(),
    trial_ends_at: endsAt.toISOString(),
  };

  state._updateSubscription(sub.id, patch);
  return { ...sub, ...patch };
}

/**
 * Records a bank transfer payment receipt, marks invoice paid, and activates/renews the plan.
 */
export async function submitSubscriptionTransferPayment(params: {
  restaurantId: string;
  receiptUrl: string;
  billingCycle?: BillingCycle;
}): Promise<{ subscription: Subscription; invoice: Invoice }> {
  if (!params.receiptUrl || params.receiptUrl.startsWith('data:')) {
    throw new Error('Adjuntá una imagen válida del comprobante de transferencia.');
  }

  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!sub) throw new Error('Suscripción no encontrada.');

  const now = new Date();
  const nowIso = now.toISOString();
  const cycle: BillingCycle = params.billingCycle ?? sub.billingCycle;
  const nextSubPreview: Subscription = { ...sub, billingCycle: cycle };
  const amountGs = getRecurringTotalGs(nextSubPreview, now);
  const periodDays = cycle === 'annual' ? 365 : 30;
  const periodEnd = new Date(now.getTime() + periodDays * 86400000).toISOString();

  // Check if there is an existing pending/overdue invoice to settle
  const pendingInv = state.invoices.find(
    (inv) =>
      inv.restaurantId === params.restaurantId &&
      (inv.status === 'pending' || inv.status === 'overdue')
  );

  let settledInvoice: Invoice;
  if (pendingInv) {
    const invPatch: Partial<Invoice> = {
      amountGs,
      status: 'paid',
      paidAt: nowIso,
      receiptUrl: params.receiptUrl,
      periodLabel:
        cycle === 'annual'
          ? 'Plan Anual (12 meses · 2 meses gratis)'
          : pendingInv.periodLabel,
    };
    state._updateInvoice(pendingInv.id, invPatch);
    settledInvoice = { ...pendingInv, ...invPatch };
  } else {
    settledInvoice = {
      id: generateId('inv'),
      subscriptionId: sub.id,
      restaurantId: params.restaurantId,
      amountGs,
      status: 'paid',
      periodLabel:
        cycle === 'annual'
          ? 'Plan Anual · Tembiú Todo incluido'
          : 'Mensualidad · Tembiú Todo incluido',
      dueDate: nowIso,
      paidAt: nowIso,
      receiptUrl: params.receiptUrl,
      createdAt: nowIso,
    };
    state._addInvoice(settledInvoice);
  }

  const subPatch: Partial<Subscription> = {
    billingCycle: cycle,
    status: 'active',
    current_period_start: nowIso,
    current_period_end: periodEnd,
    past_due_since: undefined,
    cancelled_at: undefined,
  };
  state._updateSubscription(sub.id, subPatch);

  return {
    subscription: { ...sub, ...subPatch },
    invoice: settledInvoice,
  };
}

export async function updateExtraBranches(
  restaurantId: string,
  extraBranches: number
): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!sub) throw new Error('Suscripción no encontrada.');

  const safeCount = Math.max(0, Math.min(20, Math.round(extraBranches)));
  const updated: Subscription = { ...sub, extra_branches: safeCount };
  state._updateSubscription(sub.id, { extra_branches: safeCount });

  // Sync any open pending invoice amount
  const openInv = state.invoices.find(
    (inv) => inv.restaurantId === restaurantId && inv.status === 'pending'
  );
  if (openInv) {
    state._updateInvoice(openInv.id, { amountGs: getRecurringTotalGs(updated) });
  }

  return updated;
}

export async function switchSubscriptionBillingCycle(
  restaurantId: string,
  billingCycle: BillingCycle
): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!sub) throw new Error('Suscripción no encontrada.');

  const updated: Subscription = { ...sub, billingCycle };
  state._updateSubscription(sub.id, { billingCycle });

  const openInv = state.invoices.find(
    (inv) => inv.restaurantId === restaurantId && inv.status === 'pending'
  );
  if (openInv) {
    state._updateInvoice(openInv.id, {
      amountGs: getRecurringTotalGs(updated),
      periodLabel:
        billingCycle === 'annual'
          ? 'Plan Anual (pagás 10 meses, usás 12)'
          : 'Mensualidad · Tembiú Todo incluido',
    });
  }

  return updated;
}

export async function cancelRestaurantSubscription(restaurantId: string): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!sub) throw new Error('Suscripción no encontrada.');

  const patch: Partial<Subscription> = {
    status: 'cancelled',
    cancelled_at: new Date().toISOString(),
  };
  state._updateSubscription(sub.id, patch);
  return { ...sub, ...patch };
}

export type DemoSubscriptionPreset =
  | 'trial_pending'
  | 'trial_active'
  | 'trial_expired'
  | 'past_due_grace'
  | 'suspended'
  | 'active';

/**
 * Helper to preview every lifecycle state of Mi Plan & Trial during demo/testing.
 */
export async function applyDemoSubscriptionPreset(
  restaurantId: string,
  preset: DemoSubscriptionPreset
): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const sub = state.subscriptions.find((s) => s.restaurantId === restaurantId);
  if (!sub) throw new Error('Suscripción no encontrada.');

  const now = Date.now();
  let patch: Partial<Subscription>;

  switch (preset) {
    case 'trial_pending':
      patch = {
        status: 'trial_pending',
        signup_at: new Date(now - 2 * 86400000).toISOString(),
        trial_started_at: undefined,
        trial_ends_at: undefined,
        current_period_start: undefined,
        current_period_end: undefined,
        past_due_since: undefined,
      };
      break;
    case 'trial_active':
      patch = {
        status: 'trial',
        trial_started_at: new Date(now - 3 * 86400000).toISOString(),
        trial_ends_at: new Date(now + 4 * 86400000).toISOString(),
        current_period_start: undefined,
        current_period_end: undefined,
        past_due_since: undefined,
      };
      break;
    case 'trial_expired':
      patch = {
        status: 'past_due',
        trial_started_at: new Date(now - 8 * 86400000).toISOString(),
        trial_ends_at: new Date(now - 1 * 86400000).toISOString(),
        current_period_start: undefined,
        current_period_end: undefined,
        past_due_since: new Date(now - 1 * 86400000).toISOString(),
      };
      break;
    case 'past_due_grace':
      patch = {
        status: 'past_due',
        current_period_start: new Date(now - 32 * 86400000).toISOString(),
        current_period_end: new Date(now - 2 * 86400000).toISOString(),
        past_due_since: new Date(now - 2 * 86400000).toISOString(),
      };
      break;
    case 'suspended':
      patch = {
        status: 'suspended',
        current_period_start: new Date(now - 37 * 86400000).toISOString(),
        current_period_end: new Date(now - 7 * 86400000).toISOString(),
        past_due_since: new Date(now - 7 * 86400000).toISOString(),
      };
      break;
    case 'active':
      patch = {
        status: 'active',
        current_period_start: new Date(now - 5 * 86400000).toISOString(),
        current_period_end: new Date(now + 25 * 86400000).toISOString(),
        past_due_since: undefined,
        cancelled_at: undefined,
      };
      break;
  }

  state._updateSubscription(sub.id, patch);
  return { ...sub, ...patch };
}

export async function setRestaurantPaused(restaurantId: string, isPaused: boolean): Promise<void> {
  useTembiuStore.getState()._updateRestaurant(restaurantId, {
    isPaused,
    pausedUntil: isPaused ? undefined : undefined,
  });
}

export async function pauseRestaurantForMinutes(
  restaurantId: string,
  minutes = 30
): Promise<string> {
  const pausedUntil = new Date(Date.now() + minutes * 60000).toISOString();
  useTembiuStore.getState()._updateRestaurant(restaurantId, {
    isPaused: true,
    pausedUntil,
    pausedMessage: 'Estamos con mucha demanda, volvé en un rato',
  });
  return pausedUntil;
}

export async function resumeRestaurantOrders(restaurantId: string): Promise<void> {
  useTembiuStore.getState()._updateRestaurant(restaurantId, {
    isPaused: false,
    pausedUntil: undefined,
  });
}

export async function updateRestaurantSettings(
  restaurantId: string,
  patch: Partial<Restaurant>
): Promise<Restaurant> {
  const state = useTembiuStore.getState();
  const existing = state.restaurants.find((r) => r.id === restaurantId);
  if (!existing) throw new Error('Restaurante no encontrado.');

  const safePatch: Partial<Restaurant> = { ...patch };

  if (typeof safePatch.slug === 'string') {
    const cleanSlug = safePatch.slug
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!cleanSlug) throw new Error('El slug del enlace no puede estar vacío.');
    const duplicate = state.restaurants.find(
      (r) => r.id !== restaurantId && r.slug.toLowerCase() === cleanSlug
    );
    if (duplicate) throw new Error('Ese enlace ya está en uso por otro restaurante.');
    safePatch.slug = cleanSlug;
  }

  if (typeof safePatch.logoUrl === 'string' && safePatch.logoUrl.startsWith('data:')) {
    delete safePatch.logoUrl;
  }
  if (typeof safePatch.coverUrl === 'string' && safePatch.coverUrl.startsWith('data:')) {
    delete safePatch.coverUrl;
  }

  state._updateRestaurant(restaurantId, safePatch);
  return { ...existing, ...safePatch };
}
