import React, { useState } from 'react';
import {
  Store,
  Clock,
  Bike,
  CreditCard,
  SlidersHorizontal,
  QrCode,
  Megaphone,
  Users,
  Globe,
  Check,
  ExternalLink,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PanelUser, Restaurant } from '../../types';
import { ProfileSettingsSection } from '../../components/panel/settings/ProfileSettingsSection';
import { HoursSettingsSection } from '../../components/panel/settings/HoursSettingsSection';
import { DeliverySettingsSection } from '../../components/panel/settings/DeliverySettingsSection';
import {
  DomainSettingsSection,
  MarketingSettingsSection,
  OrdersSettingsSection,
  PaymentsSettingsSection,
  TablesSettingsSection,
  UsersSettingsSection,
} from '../../components/panel/settings/OperationsAndMarketingSections';

interface PanelSettingsPageProps {
  restaurant: Restaurant;
  panelUser: PanelUser;
}

type SettingsTabId =
  | 'perfil'
  | 'horarios'
  | 'delivery'
  | 'pagos'
  | 'pedidos'
  | 'mesas'
  | 'divulgacion'
  | 'usuarios'
  | 'dominio';

export const PanelSettingsPage: React.FC<PanelSettingsPageProps> = ({
  restaurant,
  panelUser,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('perfil');
  const [toast, setToast] = useState<string | null>(null);

  const canManageUsers = panelUser.role === 'owner';

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'perfil', label: 'Perfil', icon: Store },
    { id: 'horarios', label: 'Horarios', icon: Clock },
    { id: 'delivery', label: 'Delivery', icon: Bike },
    { id: 'pagos', label: 'Pagos', icon: CreditCard },
    { id: 'pedidos', label: 'Pedidos', icon: SlidersHorizontal },
    { id: 'mesas', label: 'Mesas', icon: QrCode },
    { id: 'divulgacion', label: 'Divulgación', icon: Megaphone },
    ...(canManageUsers ? [{ id: 'usuarios' as const, label: 'Usuarios', icon: Users }] : []),
    { id: 'dominio', label: 'Dominio propio', icon: Globe },
  ];

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Ajustes del local
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500">
            Cualquier cambio que guardes se refleja al instante en{' '}
            <Link
              to={`/${restaurant.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1 font-semibold text-[#E8590C] hover:underline"
            >
              /{restaurant.slug}
              <ExternalLink className="h-3 w-3" />
            </Link>
          </p>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tabs Navigation (horizontal scroll on mobile, vertical rail on desktop) */}
        <nav
          aria-label="Secciones de ajustes"
          className="lg:col-span-3 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'bg-white text-neutral-700 border border-neutral-200/80 hover:bg-neutral-50 lg:border-transparent lg:bg-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#E8590C]' : 'text-neutral-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Section */}
        <div className="lg:col-span-9">
          {activeTab === 'perfil' && (
            <ProfileSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'horarios' && (
            <HoursSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'delivery' && (
            <DeliverySettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'pagos' && (
            <PaymentsSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'pedidos' && (
            <OrdersSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'mesas' && (
            <TablesSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'divulgacion' && (
            <MarketingSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
          {activeTab === 'usuarios' && canManageUsers && (
            <UsersSettingsSection
              restaurant={restaurant}
              currentUser={panelUser}
              onSaved={showToast}
            />
          )}
          {activeTab === 'dominio' && (
            <DomainSettingsSection restaurant={restaurant} onSaved={showToast} />
          )}
        </div>
      </div>
    </div>
  );
};
