import type {
  AdminUser,
  AuditLogEntry,
  PlatformAnnouncement,
  PlatformPricing,
} from '../types';

export const MOCK_SUPER_ADMIN: AdminUser & { password: string } = {
  id: 'adm_tembiu_root',
  name: 'Equipo Tembiú',
  email: 'admin@tembiu.com',
  password: '123456',
  role: 'super_admin',
};

export const INITIAL_PLATFORM_PRICING: PlatformPricing = {
  monthlyPriceGs: 350000,
  annualPriceGs: 3500000,
  extraBranchMonthlyGs: 150000,
  launchMonthlyPriceGs: 250000,
  launchMaxRestaurants: 20,
  launchDurationMonths: 12,
  updatedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
  updatedBy: 'admin@tembiu.com',
};

export function createInitialAdminData(): {
  announcements: PlatformAnnouncement[];
  auditLogs: AuditLogEntry[];
} {
  const now = Date.now();

  const announcements: PlatformAnnouncement[] = [
    {
      id: 'ann_cupones_launch',
      title: 'Nueva función: cupones',
      message:
        'Ya podés crear cupones de descuento, promociones automáticas por día y horario, y tarjeta de sellos de fidelidad desde la sección Promos.',
      type: 'feature',
      isActive: true,
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      createdBy: 'admin@tembiu.com',
    },
    {
      id: 'ann_whatsapp_tip',
      title: 'Consejo para recibir más pedidos',
      message:
        'Recordá pegar el link de tu menú en la bio de Instagram y descargá el cartel con QR desde Ajustes > Difusión.',
      type: 'info',
      isActive: false,
      createdAt: new Date(now - 9 * 86400000).toISOString(),
      createdBy: 'admin@tembiu.com',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud_seed_1',
      timestamp: new Date(now - 2 * 86400000).toISOString(),
      actorEmail: 'admin@tembiu.com',
      actorName: 'Equipo Tembiú',
      action: 'create_announcement',
      targetType: 'announcement',
      targetId: 'ann_cupones_launch',
      targetName: 'Nueva función: cupones',
      details: 'Publicó aviso visible en todos los paneles de restaurantes.',
    },
    {
      id: 'aud_seed_2',
      timestamp: new Date(now - 5 * 86400000).toISOString(),
      actorEmail: 'admin@tembiu.com',
      actorName: 'Equipo Tembiú',
      action: 'verify_invoice_payment',
      targetType: 'invoice',
      targetId: 'inv_ne_curr',
      targetName: 'Parrilla Ña Eustaquia',
      details: 'Verificó transferencia SIPAP por Gs. 400.000 (Plan lanzamiento + 1 sucursal extra).',
    },
    {
      id: 'aud_seed_3',
      timestamp: new Date(now - 6 * 86400000).toISOString(),
      actorEmail: 'admin@tembiu.com',
      actorName: 'Equipo Tembiú',
      action: 'suspend_restaurant',
      targetType: 'restaurant',
      targetId: 'rest_chipas_guarani',
      targetName: 'Chipas y Café Guaraní',
      details: 'Cuenta suspendida por factura vencida luego de cumplidos los 5 días de gracia.',
    },
    {
      id: 'aud_seed_4',
      timestamp: new Date(now - 9 * 86400000).toISOString(),
      actorEmail: 'admin@tembiu.com',
      actorName: 'Equipo Tembiú',
      action: 'impersonate_restaurant',
      targetType: 'restaurant',
      targetId: 'rest_don_pepe',
      targetName: 'Lomitería Don Pepe',
      details: 'Ingresó en modo soporte para revisar zonas de delivery en Asunción.',
    },
    {
      id: 'aud_seed_5',
      timestamp: new Date(now - 14 * 86400000).toISOString(),
      actorEmail: 'admin@tembiu.com',
      actorName: 'Equipo Tembiú',
      action: 'record_manual_payment',
      targetType: 'invoice',
      targetId: 'inv_sk_annual',
      targetName: 'Sushi Kaze Asunción',
      details: 'Registró pago anual manual de Gs. 3.500.000 (transferencia Banco Itaú).',
    },
  ];

  return { announcements, auditLogs };
}
