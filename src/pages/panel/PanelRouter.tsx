import React, { useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useTembiuStore } from '../../store/useTembiuStore';
import { canAccessPanelSection, type PanelNavSection } from '../../services/authService';
import {
  evaluateSubscriptionRules,
  isPanelReadOnlyForSubscription,
  isTrialExpiredAwaitingFirstPayment,
} from '../../services/restaurantService';
import { PanelLayout } from '../../components/panel/PanelLayout';
import { TrialExpiredPaywall } from '../../components/panel/plan/TrialExpiredPaywall';
import { PanelLoginPage } from './PanelLoginPage';
import { PanelOrdersPage } from './PanelOrdersPage';
import { PanelKitchenPage } from './PanelKitchenPage';
import { PanelDriversPage } from './PanelDriversPage';
import { PanelMenuPage } from './PanelMenuPage';
import { PanelSettingsPage } from './PanelSettingsPage';
import { PanelClientesPage } from './PanelClientesPage';
import { PanelPromosPage } from './PanelPromosPage';
import { PanelReportesPage } from './PanelReportesPage';
import { PanelPlanPage } from './PanelPlanPage';

export const PanelRouter: React.FC = () => {
  const panelUser = useTembiuStore((s) => s.panelUser);
  const restaurants = useTembiuStore((s) => s.restaurants);
  const orders = useTembiuStore((s) => s.orders);
  const subscriptions = useTembiuStore((s) => s.subscriptions);

  const restaurant = useMemo(() => {
    if (!panelUser) return null;
    return restaurants.find((r) => r.id === panelUser.restaurantId) ?? restaurants[0] ?? null;
  }, [panelUser, restaurants]);

  const subscription = useMemo(() => {
    if (!restaurant) return null;
    const raw = subscriptions.find((s) => s.restaurantId === restaurant.id);
    return raw ? evaluateSubscriptionRules(raw) : null;
  }, [restaurant, subscriptions]);

  const { pendingCount, activeCount } = useMemo(() => {
    if (!restaurant) return { pendingCount: 0, activeCount: 0 };
    let pending = 0;
    let active = 0;
    for (const o of orders) {
      if (o.restaurantId !== restaurant.id) continue;
      if (o.status === 'pending') pending++;
      if (['pending', 'confirmed', 'preparing', 'ready', 'on_the_way'].includes(o.status)) {
        active++;
      }
    }
    return { pendingCount: pending, activeCount: active };
  }, [orders, restaurant]);

  if (!panelUser || !restaurant) {
    return <PanelLoginPage />;
  }

  const defaultRoute = panelUser.role === 'kitchen' ? '/panel/cocina' : '/panel/pedidos';
  const isReadOnly = isPanelReadOnlyForSubscription(subscription);
  const showTrialExpiredPaywall = Boolean(
    subscription && isTrialExpiredAwaitingFirstPayment(subscription)
  );
  const canManagePlan = canAccessPanelSection(panelUser.role, 'plan');

  const guard = (section: PanelNavSection, element: React.ReactNode) => {
    if (!canAccessPanelSection(panelUser.role, section)) {
      return <Navigate to={defaultRoute} replace />;
    }

    const content =
      showTrialExpiredPaywall && section !== 'plan' && subscription ? (
        <TrialExpiredPaywall
          restaurant={restaurant}
          subscription={subscription}
          canManagePlan={canManagePlan}
        />
      ) : (
        element
      );

    return (
      <PanelLayout
        user={panelUser}
        restaurant={restaurant}
        subscription={subscription}
        pendingCount={pendingCount}
        activeCount={activeCount}
      >
        {content}
      </PanelLayout>
    );
  };

  return (
    <Routes>
      {/* Fullscreen Kitchen Display System */}
      <Route
        path="cocina"
        element={
          canAccessPanelSection(panelUser.role, 'cocina') ? (
            <PanelKitchenPage restaurant={restaurant} panelUser={panelUser} />
          ) : (
            <Navigate to={defaultRoute} replace />
          )
        }
      />

      {/* Orders Kanban */}
      <Route
        path="pedidos"
        element={guard('pedidos', <PanelOrdersPage restaurant={restaurant} panelUser={panelUser} />)}
      />

      {/* Menu & Categories */}
      <Route
        path="menu"
        element={guard('menu', <PanelMenuPage restaurant={restaurant} />)}
      />

      {/* Clientes CRM */}
      <Route
        path="clientes"
        element={guard(
          'clientes',
          <PanelClientesPage restaurant={restaurant} readOnly={isReadOnly} />
        )}
      />

      {/* Reportes & Analytics */}
      <Route
        path="reportes"
        element={guard(
          'reportes',
          <PanelReportesPage restaurant={restaurant} readOnly={isReadOnly} />
        )}
      />

      {/* Promos, Cupones & Fidelidad */}
      <Route
        path="promos"
        element={guard(
          'promos',
          <PanelPromosPage restaurant={restaurant} readOnly={isReadOnly} />
        )}
      />

      {/* Drivers CRUD */}
      <Route
        path="repartidores"
        element={guard('repartidores', <PanelDriversPage restaurant={restaurant} />)}
      />

      {/* Restaurant Settings */}
      <Route
        path="ajustes"
        element={guard(
          'ajustes',
          <PanelSettingsPage restaurant={restaurant} panelUser={panelUser} />
        )}
      />

      {/* Mi Plan & Facturación */}
      <Route
        path="plan"
        element={guard('plan', <PanelPlanPage restaurant={restaurant} />)}
      />

      <Route path="*" element={<Navigate to={defaultRoute} replace />} />
    </Routes>
  );
};
