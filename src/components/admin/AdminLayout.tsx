import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Receipt,
  BadgeDollarSign,
  Megaphone,
  History,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import type { AdminUser } from '../../types';
import { logoutAdmin } from '../../services/adminService';

interface AdminLayoutProps {
  user: AdminUser;
  pendingInvoicesCount: number;
  atRiskCount: number;
  children: React.ReactNode;
}

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: 'alert' | 'neutral';
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  user,
  pendingInvoicesCount,
  atRiskCount,
  children,
}) => {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: AdminNavItem[] = [
    {
      to: '/admin/dashboard',
      label: 'Resumen',
      icon: LayoutDashboard,
    },
    {
      to: '/admin/restaurantes',
      label: 'Restaurantes',
      icon: Store,
      badge: atRiskCount > 0 ? atRiskCount : undefined,
      badgeTone: 'alert',
    },
    {
      to: '/admin/facturas',
      label: 'Facturas',
      icon: Receipt,
      badge: pendingInvoicesCount > 0 ? pendingInvoicesCount : undefined,
      badgeTone: 'alert',
    },
    {
      to: '/admin/precios',
      label: 'Precios',
      icon: BadgeDollarSign,
    },
    {
      to: '/admin/anuncios',
      label: 'Anuncios',
      icon: Megaphone,
    },
    {
      to: '/admin/auditoria',
      label: 'Auditoría',
      icon: History,
    },
  ];

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#16120F] text-neutral-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
        <Link to="/admin/dashboard" className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8590C] text-lg shadow-sm">
            🍲
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold tracking-tight text-white truncate">
              Tembiú
            </p>
            <p className="text-[11px] text-neutral-400 truncate">Admin de plataforma</p>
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
                    item.badgeTone === 'alert'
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

      {/* Footer */}
      <div className="border-t border-white/10 p-3 space-y-2">
        <Link
          to="/"
          className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl bg-white/6 px-3 text-xs font-semibold text-neutral-200 hover:bg-white/12 transition-colors whitespace-nowrap"
        >
          <span className="truncate">Ir al inicio de Tembiú</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
        </Link>

        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#E8590C]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">{user.name}</p>
              <p className="truncate text-[11px] text-neutral-400">{user.email}</p>
            </div>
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

  return (
    <div className="flex min-h-dvh bg-[#F5F5F4] text-neutral-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-dvh">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[82vw] shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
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
            <span className="font-display text-sm font-extrabold truncate">Tembiú Admin</span>
          </div>

          {pendingInvoicesCount > 0 && (
            <Link
              to="/admin/facturas"
              className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-extrabold tabular-nums whitespace-nowrap"
            >
              {pendingInvoicesCount} {pendingInvoicesCount === 1 ? 'factura' : 'facturas'}
            </Link>
          )}
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
};
