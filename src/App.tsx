import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { PanelRouter } from './pages/panel/PanelRouter';
import { AdminRouter } from './pages/admin/AdminRouter';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
};

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Landing / Platform Gateway */}
        <Route path="/" element={<LandingPage />} />

        {/* New Restaurant Registration & 4-Step Onboarding Wizard */}
        <Route path="/registro" element={<RegisterPage />} />

        {/* Restaurant Panel (Pedidos, Cocina KDS, Repartidores, etc.) */}
        <Route path="/panel/*" element={<PanelRouter />} />

        {/* Super Admin Platform Panel (/admin) */}
        <Route path="/admin/*" element={<AdminRouter />} />

        {/* Live Order Tracking (random token, never sequential number) */}
        <Route path="/pedido/:token" element={<OrderTrackingPage />} />

        {/* Multi-tenant Customer Storefront Routes */}
        <Route path="/:slug/checkout" element={<CheckoutPage />} />
        <Route path="/:slug/mis-pedidos" element={<MyOrdersPage />} />
        <Route path="/:slug" element={<StorefrontPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <OfflineIndicator />
    </BrowserRouter>
  );
}
