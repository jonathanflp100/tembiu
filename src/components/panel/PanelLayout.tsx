import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  ChefHat,
  UtensilsCrossed,
  Users,
  BarChart3,
  Tag,
  Bike,
  Settings,
  CreditCard,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Copy,
  Check,
  Lock,
  Megaphone,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import type { PanelUser, Restaurant, Subscription } from '../../types';
import {
  canAccessPanelSection,
  ROLE_LABELS,
  type PanelNavSection,
} from '../../services/authService';
import {
  getGraceDaysRemaining,
  getTrialDaysRemaining,
  isPanelReadOnlyForSubscription,
} from '../../services/restaurantService';
import { exitImpersonation } from '../../services/adminService';
import { useTembiuStore } from '../../store/useTembiuStore';

interface PanelLayoutProps {
  user: PanelUser;
  restaurant: Restaurant;
  subscription: Subscription | null;
  pendingCount: number;
  activeCount: number;
  children: React.ReactNode;
}

interface NavItemDef {
  section: PanelNavSection;
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const PanelLayout: React.FC<PanelLayoutProps> = ({
  user,
  restaurant,
  subscription,
  pendingCount,
  activeCount,
  children,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const setPanelUser = useTembiuStore((s) => s.setPanelUser);
  const impersonationSession = useTembiuStore((s) => s.impersonationSession);
  const announcements = useTembiuStore((s) => s.announcements);
  const dismissedAnnouncementIds = useTembiuStore((s) => s.dismissedAnnouncementIds);
  const dismissAnnouncement = useTembiuStore((s) => s.dismissAnnouncement);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const visibleAnnouncements = announcements.filter(
    (ann) => ann.isActive && !dismissedAnnouncementIds[ann.id]
  );

  const handleReturnToAdmin = async () => {
    await exitImpersonation();
    navigate('/admin/restaurantes', { replace: true });
  };

  const allNavItems: NavItemDef[] = [
    {
      section: 'pedidos',
      label: 'Pedidos',
      to: '/panel/pedidos',
      icon: ClipboardList,
      badge: pendingCount > 0 ? pendingCount : activeCount > 0 ? activeCount : undefined,
    },
    { section: 'cocina', label: 'Cocina (KDS)', to: '/panel/cocina', icon: ChefHat },
    { section: 'menu', label: 'Menú', to: '/panel/menu', icon: UtensilsCrossed },
    { section: 'clientes', label: 'Clientes', to: '/panel/clientes', icon: Users },
    { section: 'reportes', label: 'Reportes', to: '/panel/reportes', icon: BarChart3 },
    { section: 'promos', label: 'Promos', to: '/panel/promos', icon: Tag },
    { section: 'repartidores', label: 'Repartidores', to: '/panel/repartidores', icon: Bike },
    { section: 'ajustes', label: 'Ajustes', to: '/panel/ajustes', icon: Settings },
    { section: 'plan', label: 'Mi plan', to: '/panel/plan', icon: CreditCard },
  ];

  const navItems = allNavItems.filter((item) => canAccessPanelSection(user.role, item.section));

  const handleLogout = () => {
    useTembiuStore.getState().setImpersonationSession(null);
    setPanelUser(null);
    navigate('/panel', { replace: true });
  };

  const handleCopyStoreLink = async () => {
    const url = `${window.location.origin}/${restaurant.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  };

  const trialDaysLeft = subscription ? getTrialDaysRemaining(subscription) : null;
  const graceDaysLeft = subscription ? getGraceDaysRemaining(subscription) : null;
  const isReadOnly = isPanelReadOnlyForSubscription(subscription);
  const isOnPlanPage = location.pathname.startsWith('/panel/plan');
  const canSeePlan = canAccessPanelSection(user.role, 'plan');

  const renderTopPlanBanner = () => {
    if (!subscription) return null;

    if (subscription.status === 'trial_pending') {
      return (
        <div className="border-b border-orange-200 bg-orange-50 px-4 py-2.5 text-xs sm:text-sm text-neutral-900">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              Tu prueba de 7 días empieza con tu primer pedido.{' '}
              <strong className="text-[#E8590C]">¡Compartí tu link!</strong>
            </p>
            <button
              type="button"
              onClick={handleCopyStoreLink}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E8590C] px-3 text-xs font-semibold text-white hover:bg-[#d14d08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Link copiado' : 'Copiar link'}</span>
            </button>
          </div>
        </div>
      );
    }

    if (subscription.status === 'trial' && trialDaysLeft !== null) {
      return (
        <div className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-2 text-xs sm:text-sm text-amber-950">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <p className="font-semibold tabular-nums">
              Prueba gratis: te quedan {trialDaysLeft}{' '}
              {trialDaysLeft === 1 ? 'día' : 'días'}
            </p>
            {canSeePlan && !isOnPlanPage && (
              <Link
                to="/panel/plan"
                className="text-xs font-bold text-[#E8590C] hover:underline whitespace-nowrap"
              >
                Ver mi plan →
              </Link>
            )}
          </div>
        </div>
      );
    }

    if (subscription.status === 'past_due') {
      return (
        <div className="border-b border-amber-300 bg-amber-100 px-4 py-2.5 text-xs sm:text-sm text-amber-950">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <p className="font-semibold tabular-nums">
              Pago pendiente · Te quedan {graceDaysLeft ?? 5}{' '}
              {graceDaysLeft === 1 ? 'día' : 'días'} de gracia antes de pasar a modo solo lectura.
            </p>
            {canSeePlan && !isOnPlanPage && (
              <Link
                to="/panel/plan"
                className="inline-flex min-h-[36px] items-center rounded-lg bg-amber-900 px-3 text-xs font-semibold text-white hover:bg-amber-950 whitespace-nowrap"
              >
                Regularizar pago
              </Link>
            )}
          </div>
        </div>
      );
    }

    if (subscription.status === 'suspended' || subscription.status === 'cancelled') {
      return (
        <div className="border-b border-red-200 bg-red-600 px-4 py-2.5 text-xs sm:text-sm text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {subscription.status === 'suspended'
                  ? 'Cuenta suspendida por atraso · Panel en modo solo lectura y menú fuera de servicio.'
                  : 'Suscripción cancelada · Panel en modo solo lectura.'}
              </span>
            </p>
            {canSeePlan && !isOnPlanPage && (
              <Link
                to="/panel/plan"
                className="inline-flex min-h-[36px] items-center rounded-lg bg-white px-3 text-xs font-bold text-red-700 hover:bg-red-50 whitespace-nowrap"
              >
                Reactivar plan
              </Link>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#16120F] text-neutral-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
        <Link to="/panel/pedidos" className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8590C] text-lg shadow-sm">
            🍲
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold tracking-tight text-white truncate">
              Tembiú
            </p>
            <p className="text-[11px] text-neutral-400 truncate">{restaurant.name}</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Cerrar menú"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E8590C] text-white'
                    : 'text-neutral-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`inline-flex min-w-[24px] items-center justify-center rounded-lg px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                    pendingCount > 0 && item.section === 'pedidos'
                      ? 'bg-red-600 text-white'
                      : 'bg-white/15 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / Account & Storefront Link */}
      <div className="border-t border-white/10 p-3 space-y-2">
        <a
          href={`/${restaurant.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl bg-white/6 px-3 text-xs font-semibold text-neutral-200 hover:bg-white/12 transition-colors"
        >
          <span className="truncate">Abrir menú /{restaurant.slug}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
        </a>

        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-neutral-400">
              {ROLE_LABELS[user.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-neutral-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const lockContentReadOnly = isReadOnly && !isOnPlanPage;

  return (
    <div className="flex min-h-dvh bg-[#F5F5F4] text-neutral-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-dvh">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-neutral-200 bg-[#16120F] px-3 text-white lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-200 hover:bg-white/10 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8590C] text-sm">
              🍲
            </span>
            <span className="font-display text-sm font-extrabold truncate">
              {restaurant.shortName}
            </span>
          </div>

          {pendingCount > 0 && (
            <span className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold tabular-nums">
              {pendingCount} {pendingCount === 1 ? 'nuevo' : 'nuevos'}
            </span>
          )}
        </header>

        {/* Admin Impersonation Support Bar */}
        {impersonationSession && (
          <div className="border-b border-orange-500/40 bg-[#16120F] px-4 py-2 text-xs text-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E8590C]" />
                <span>
                  Modo soporte Tembiú · Estás viendo el panel de{' '}
                  <strong className="text-orange-300">{restaurant.name}</strong> (
                  {impersonationSession.adminEmail})
                </span>
              </p>
              <button
                type="button"
                onClick={handleReturnToAdmin}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E8590C] px-3 text-xs font-bold text-white hover:bg-[#d14d08] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Volver a /admin</span>
              </button>
            </div>
          </div>
        )}

        {/* Top Trial / Grace / Suspended Banner across entire panel */}
        {renderTopPlanBanner()}

        {/* Global Platform Announcements from /admin/anuncios */}
        {visibleAnnouncements.length > 0 && (
          <div className="divide-y divide-neutral-200/70">
            {visibleAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className={`border-b px-4 py-2.5 text-xs sm:text-sm ${
                  ann.type === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-950'
                    : ann.type === 'info'
                    ? 'border-sky-200 bg-sky-50 text-sky-950'
                    : 'border-orange-200 bg-orange-50/90 text-neutral-900'
                }`}
              >
                <div className="mx-auto flex max-w-7xl items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    <Megaphone
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        ann.type === 'warning'
                          ? 'text-amber-700'
                          : ann.type === 'info'
                          ? 'text-sky-700'
                          : 'text-[#E8590C]'
                      }`}
                    />
                    <p className="leading-snug">
                      <strong className="font-bold">{ann.title}:</strong> {ann.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissAnnouncement(ann.id)}
                    aria-label="Cerrar aviso"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-black/5 hover:text-neutral-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <main className="relative flex-1 min-w-0">
          {lockContentReadOnly ? (
            <div className="relative">
              <div
                aria-disabled="true"
                className="pointer-events-none select-none opacity-75"
              >
                {children}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
};
