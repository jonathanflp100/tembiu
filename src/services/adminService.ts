import type {
  AdminUser,
  AnnouncementType,
  AuditActionType,
  AuditLogEntry,
  Invoice,
  PanelUser,
  PlatformAnnouncement,
  PlatformPricing,
  Subscription,
} from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { MOCK_SUPER_ADMIN } from '../mock/adminSeed';
import { generateId } from '../lib/utils';
import { formatGs } from '../lib/currency';
import { getRecurringTotalGs } from './restaurantService';

function getCurrentAdminActor(): { email: string; name: string } {
  const admin = useTembiuStore.getState().adminUser;
  return {
    email: admin?.email ?? MOCK_SUPER_ADMIN.email,
    name: admin?.name ?? MOCK_SUPER_ADMIN.name,
  };
}

function logAdminAction(params: {
  action: AuditActionType;
  targetType: AuditLogEntry['targetType'];
  targetId: string;
  targetName: string;
  details: string;
}): AuditLogEntry {
  const actor = getCurrentAdminActor();
  const entry: AuditLogEntry = {
    id: generateId('aud'),
    timestamp: new Date().toISOString(),
    actorEmail: actor.email,
    actorName: actor.name,
    ...params,
  };
  useTembiuStore.getState()._appendAuditLog(entry);
  return entry;
}

export const AUDIT_ACTION_LABELS: Record<AuditActionType, string> = {
  impersonate_restaurant: 'Entró como restaurante',
  extend_trial: 'Extendió prueba gratis',
  apply_discount: 'Aplicó descuento',
  suspend_restaurant: 'Suspendió restaurante',
  reactivate_restaurant: 'Reactivó restaurante',
  verify_invoice_payment: 'Verificó pago de factura',
  record_manual_payment: 'Registró pago manual',
  reject_invoice_receipt: 'Rechazó comprobante',
  update_pricing: 'Actualizó precios',
  create_announcement: 'Creó anuncio',
  toggle_announcement: 'Cambió estado de anuncio',
  delete_announcement: 'Eliminó anuncio',
};

export async function loginAdmin(email: string, password: string): Promise<AdminUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail !== MOCK_SUPER_ADMIN.email || password !== MOCK_SUPER_ADMIN.password) {
    throw new Error('Credenciales incorrectas. Probá con admin@tembiu.com / 123456.');
  }
  const user: AdminUser = {
    id: MOCK_SUPER_ADMIN.id,
    name: MOCK_SUPER_ADMIN.name,
    email: MOCK_SUPER_ADMIN.email,
    role: 'super_admin',
  };
  useTembiuStore.getState().setAdminUser(user);
  return user;
}

export async function logoutAdmin(): Promise<void> {
  useTembiuStore.getState().setAdminUser(null);
}

/**
 * Impersonates a restaurant as owner so support can inspect or assist, recording an audit entry.
 */
export async function impersonateRestaurant(restaurantId: string): Promise<PanelUser> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === restaurantId);
  if (!restaurant) throw new Error('Restaurante no encontrado.');

  const existingOwner = state.panelUsers.find(
    (u) => u.restaurantId === restaurantId && u.role === 'owner'
  );

  const targetUser: PanelUser = existingOwner ?? {
    id: `usr_support_${restaurantId}`,
    restaurantId,
    name: `Dueño · ${restaurant.shortName}`,
    email: `dueno@${restaurant.slug}.com`,
    role: 'owner',
  };

  const actor = getCurrentAdminActor();

  state.setImpersonationSession({
    adminEmail: actor.email,
    adminName: actor.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    startedAt: new Date().toISOString(),
  });
  state.setPanelUser(targetUser);

  logAdminAction({
    action: 'impersonate_restaurant',
    targetType: 'restaurant',
    targetId: restaurant.id,
    targetName: restaurant.name,
    details: `Ingresó al panel de ${restaurant.name} en modo soporte como ${targetUser.name}.`,
  });

  return targetUser;
}

export async function exitImpersonation(): Promise<void> {
  const state = useTembiuStore.getState();
  state.setImpersonationSession(null);
  state.setPanelUser(null);
}

export async function extendRestaurantTrial(params: {
  restaurantId: string;
  extraDays: number;
  reason?: string;
}): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === params.restaurantId);
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!restaurant || !sub) throw new Error('Suscripción no encontrada.');

  const safeDays = Math.max(1, Math.min(90, Math.round(params.extraDays)));
  const now = Date.now();
  const baseEndMs =
    sub.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now
      ? new Date(sub.trial_ends_at).getTime()
      : now;
  const newTrialEndsAt = new Date(baseEndMs + safeDays * 86400000).toISOString();

  const patch: Partial<Subscription> = {
    status: 'trial',
    trial_started_at: sub.trial_started_at ?? new Date(now).toISOString(),
    trial_ends_at: newTrialEndsAt,
    past_due_since: undefined,
  };
  state._updateSubscription(sub.id, patch);

  logAdminAction({
    action: 'extend_trial',
    targetType: 'subscription',
    targetId: sub.id,
    targetName: restaurant.name,
    details: `Extendió la prueba gratis por +${safeDays} días.${
      params.reason?.trim() ? ` Motivo: ${params.reason.trim()}` : ''
    }`,
  });

  return { ...sub, ...patch };
}

export async function applySubscriptionDiscount(params: {
  restaurantId: string;
  discountType: 'percent' | 'fixed' | 'clear';
  value: number;
  note?: string;
}): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === params.restaurantId);
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!restaurant || !sub) throw new Error('Suscripción no encontrada.');

  let patch: Partial<Subscription>;
  let summary: string;

  if (params.discountType === 'clear') {
    patch = {
      discount_percent: undefined,
      discount_fixed_gs: undefined,
      discount_note: undefined,
    };
    summary = 'Quitó descuentos especiales de la suscripción.';
  } else if (params.discountType === 'percent') {
    const pct = Math.max(1, Math.min(100, Math.round(params.value)));
    patch = {
      discount_percent: pct,
      discount_fixed_gs: undefined,
      discount_note: params.note?.trim() || `${pct}% de descuento especial`,
    };
    summary = `Aplicó ${pct}% de descuento.${
      params.note?.trim() ? ` Nota: ${params.note.trim()}` : ''
    }`;
  } else {
    const fixed = Math.max(1000, Math.round(params.value));
    patch = {
      discount_percent: undefined,
      discount_fixed_gs: fixed,
      discount_note: params.note?.trim() || `Descuento fijo de ${formatGs(fixed)}`,
    };
    summary = `Aplicó descuento fijo de ${formatGs(fixed)}.${
      params.note?.trim() ? ` Nota: ${params.note.trim()}` : ''
    }`;
  }

  const updatedSub: Subscription = { ...sub, ...patch };
  state._updateSubscription(sub.id, patch);

  // Sync open pending invoice amount if present
  const openInv = state.invoices.find(
    (inv) => inv.restaurantId === params.restaurantId && inv.status === 'pending'
  );
  if (openInv) {
    state._updateInvoice(openInv.id, {
      amountGs: getRecurringTotalGs(updatedSub),
    });
  }

  logAdminAction({
    action: 'apply_discount',
    targetType: 'subscription',
    targetId: sub.id,
    targetName: restaurant.name,
    details: summary,
  });

  return updatedSub;
}

export async function suspendRestaurantAccount(params: {
  restaurantId: string;
  reason?: string;
}): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === params.restaurantId);
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!restaurant || !sub) throw new Error('Suscripción no encontrada.');

  const patch: Partial<Subscription> = {
    status: 'suspended',
    past_due_since: sub.past_due_since ?? new Date().toISOString(),
  };
  state._updateSubscription(sub.id, patch);

  logAdminAction({
    action: 'suspend_restaurant',
    targetType: 'restaurant',
    targetId: restaurant.id,
    targetName: restaurant.name,
    details: params.reason?.trim()
      ? `Suspendió el local. Motivo: ${params.reason.trim()}`
      : 'Suspendió el local manualmente (panel en solo lectura y menú fuera de servicio).',
  });

  return { ...sub, ...patch };
}

export async function reactivateRestaurantAccount(params: {
  restaurantId: string;
  reason?: string;
}): Promise<Subscription> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === params.restaurantId);
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!restaurant || !sub) throw new Error('Suscripción no encontrada.');

  const now = new Date();
  const periodDays = sub.billingCycle === 'annual' ? 365 : 30;
  const patch: Partial<Subscription> = {
    status: 'active',
    current_period_start: now.toISOString(),
    current_period_end: new Date(now.getTime() + periodDays * 86400000).toISOString(),
    past_due_since: undefined,
    cancelled_at: undefined,
  };
  state._updateSubscription(sub.id, patch);

  logAdminAction({
    action: 'reactivate_restaurant',
    targetType: 'restaurant',
    targetId: restaurant.id,
    targetName: restaurant.name,
    details: params.reason?.trim()
      ? `Reactivó la cuenta. Motivo: ${params.reason.trim()}`
      : 'Reactivó la cuenta y restauró el acceso completo al panel y menú.',
  });

  return { ...sub, ...patch };
}

export async function verifyInvoicePayment(params: {
  invoiceId: string;
  note?: string;
}): Promise<Invoice> {
  const state = useTembiuStore.getState();
  const invoice = state.invoices.find((i) => i.id === params.invoiceId);
  if (!invoice) throw new Error('Factura no encontrada.');

  const restaurant = state.restaurants.find((r) => r.id === invoice.restaurantId);
  const sub = state.subscriptions.find((s) => s.id === invoice.subscriptionId);
  const actor = getCurrentAdminActor();
  const now = new Date();
  const nowIso = now.toISOString();

  const invPatch: Partial<Invoice> = {
    status: 'paid',
    paidAt: nowIso,
    verifiedBy: actor.email,
    verifiedAt: nowIso,
    paymentNote: params.note?.trim() || invoice.paymentNote || 'Comprobante verificado por Tembiú',
  };
  state._updateInvoice(invoice.id, invPatch);

  if (sub) {
    const periodDays = sub.billingCycle === 'annual' ? 365 : 30;
    state._updateSubscription(sub.id, {
      status: 'active',
      current_period_start: nowIso,
      current_period_end: new Date(now.getTime() + periodDays * 86400000).toISOString(),
      past_due_since: undefined,
      cancelled_at: undefined,
    });
  }

  logAdminAction({
    action: 'verify_invoice_payment',
    targetType: 'invoice',
    targetId: invoice.id,
    targetName: restaurant?.name ?? invoice.restaurantId,
    details: `Confirmó pago de ${formatGs(invoice.amountGs)} (${invoice.periodLabel}) y activó el plan.`,
  });

  return { ...invoice, ...invPatch };
}

export async function rejectInvoiceReceipt(params: {
  invoiceId: string;
  reason: string;
}): Promise<Invoice> {
  const state = useTembiuStore.getState();
  const invoice = state.invoices.find((i) => i.id === params.invoiceId);
  if (!invoice) throw new Error('Factura no encontrada.');

  const restaurant = state.restaurants.find((r) => r.id === invoice.restaurantId);
  const isPastDue = new Date(invoice.dueDate).getTime() < Date.now();
  const invPatch: Partial<Invoice> = {
    status: isPastDue ? 'overdue' : 'pending',
    paymentNote: `Comprobante rechazado: ${params.reason.trim() || 'No coincide con acreditación bancaria'}`,
  };
  state._updateInvoice(invoice.id, invPatch);

  logAdminAction({
    action: 'reject_invoice_receipt',
    targetType: 'invoice',
    targetId: invoice.id,
    targetName: restaurant?.name ?? invoice.restaurantId,
    details: `Rechazó comprobante de ${formatGs(invoice.amountGs)}. Motivo: ${
      params.reason.trim() || 'No acreditado'
    }`,
  });

  return { ...invoice, ...invPatch };
}

export async function recordManualPayment(params: {
  restaurantId: string;
  amountGs: number;
  periodLabel: string;
  paymentNote?: string;
}): Promise<Invoice> {
  const state = useTembiuStore.getState();
  const restaurant = state.restaurants.find((r) => r.id === params.restaurantId);
  const sub = state.subscriptions.find((s) => s.restaurantId === params.restaurantId);
  if (!restaurant || !sub) throw new Error('Restaurante o suscripción no encontrada.');

  const amountGs = Math.max(0, Math.round(params.amountGs));
  if (amountGs <= 0) throw new Error('Ingresá un monto válido en guaraníes.');

  const actor = getCurrentAdminActor();
  const now = new Date();
  const nowIso = now.toISOString();

  // If there's an overdue/pending invoice, mark it paid; otherwise create a new paid invoice
  const openInv = state.invoices.find(
    (inv) =>
      inv.restaurantId === params.restaurantId &&
      (inv.status === 'overdue' || inv.status === 'pending' || inv.status === 'pending_review')
  );

  let settled: Invoice;
  if (openInv) {
    const patch: Partial<Invoice> = {
      amountGs,
      periodLabel: params.periodLabel.trim() || openInv.periodLabel,
      status: 'paid',
      paidAt: nowIso,
      verifiedBy: actor.email,
      verifiedAt: nowIso,
      paymentNote: params.paymentNote?.trim() || 'Pago registrado manualmente por administración',
    };
    state._updateInvoice(openInv.id, patch);
    settled = { ...openInv, ...patch };
  } else {
    settled = {
      id: generateId('inv'),
      subscriptionId: sub.id,
      restaurantId: restaurant.id,
      amountGs,
      status: 'paid',
      periodLabel: params.periodLabel.trim() || 'Mensualidad · Registro manual',
      dueDate: nowIso,
      paidAt: nowIso,
      verifiedBy: actor.email,
      verifiedAt: nowIso,
      paymentNote: params.paymentNote?.trim() || 'Pago registrado manualmente por administración',
      createdAt: nowIso,
    };
    state._addInvoice(settled);
  }

  const periodDays = sub.billingCycle === 'annual' ? 365 : 30;
  state._updateSubscription(sub.id, {
    status: 'active',
    current_period_start: nowIso,
    current_period_end: new Date(now.getTime() + periodDays * 86400000).toISOString(),
    past_due_since: undefined,
    cancelled_at: undefined,
  });

  logAdminAction({
    action: 'record_manual_payment',
    targetType: 'invoice',
    targetId: settled.id,
    targetName: restaurant.name,
    details: `Registró pago manual de ${formatGs(amountGs)} (${settled.periodLabel}).${
      params.paymentNote?.trim() ? ` Nota: ${params.paymentNote.trim()}` : ''
    }`,
  });

  return settled;
}

export async function updatePlatformPricing(
  input: Omit<PlatformPricing, 'updatedAt' | 'updatedBy'>
): Promise<PlatformPricing> {
  const state = useTembiuStore.getState();
  const actor = getCurrentAdminActor();

  const next: PlatformPricing = {
    monthlyPriceGs: Math.max(0, Math.round(input.monthlyPriceGs)),
    annualPriceGs: Math.max(0, Math.round(input.annualPriceGs)),
    extraBranchMonthlyGs: Math.max(0, Math.round(input.extraBranchMonthlyGs)),
    launchMonthlyPriceGs: Math.max(0, Math.round(input.launchMonthlyPriceGs)),
    launchMaxRestaurants: Math.max(1, Math.round(input.launchMaxRestaurants)),
    launchDurationMonths: Math.max(1, Math.round(input.launchDurationMonths)),
    updatedAt: new Date().toISOString(),
    updatedBy: actor.email,
  };

  state._updatePlatformPricing(next);

  logAdminAction({
    action: 'update_pricing',
    targetType: 'pricing',
    targetId: 'platform_pricing',
    targetName: 'Precios Tembiú',
    details: `Mensual ${formatGs(next.monthlyPriceGs)} · Anual ${formatGs(
      next.annualPriceGs
    )} · Sucursal extra ${formatGs(next.extraBranchMonthlyGs)} · Lanzamiento ${formatGs(
      next.launchMonthlyPriceGs
    )} (${next.launchMaxRestaurants} locales, ${next.launchDurationMonths} meses).`,
  });

  return next;
}

export async function createPlatformAnnouncement(input: {
  title: string;
  message: string;
  type: AnnouncementType;
}): Promise<PlatformAnnouncement> {
  const title = input.title.trim();
  const message = input.message.trim();
  if (!title) throw new Error('Ingresá un título para el anuncio.');
  if (!message) throw new Error('Ingresá el mensaje del anuncio.');

  const actor = getCurrentAdminActor();
  const created: PlatformAnnouncement = {
    id: generateId('ann'),
    title,
    message,
    type: input.type,
    isActive: true,
    createdAt: new Date().toISOString(),
    createdBy: actor.email,
  };
  useTembiuStore.getState()._addAnnouncement(created);

  logAdminAction({
    action: 'create_announcement',
    targetType: 'announcement',
    targetId: created.id,
    targetName: created.title,
    details: `Publicó anuncio global: "${created.title}" — ${created.message}`,
  });

  return created;
}

export async function togglePlatformAnnouncement(id: string): Promise<void> {
  const state = useTembiuStore.getState();
  const target = state.announcements.find((a) => a.id === id);
  if (!target) return;

  const nextActive = !target.isActive;
  state._updateAnnouncement(id, { isActive: nextActive });

  logAdminAction({
    action: 'toggle_announcement',
    targetType: 'announcement',
    targetId: target.id,
    targetName: target.title,
    details: nextActive
      ? 'Activó el anuncio en todos los paneles.'
      : 'Pausó el anuncio (dejó de mostrarse en paneles).',
  });
}

export async function deletePlatformAnnouncement(id: string): Promise<void> {
  const state = useTembiuStore.getState();
  const target = state.announcements.find((a) => a.id === id);
  if (!target) return;

  state._deleteAnnouncement(id);

  logAdminAction({
    action: 'delete_announcement',
    targetType: 'announcement',
    targetId: target.id,
    targetName: target.title,
    details: `Eliminó el anuncio "${target.title}".`,
  });
}
