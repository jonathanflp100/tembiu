import React, { useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useTembiuStore } from '../../store/useTembiuStore';
import { computeAdminDashboardMetrics } from '../../lib/adminAnalytics';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminDashboardPage } from './AdminDashboardPage';
import { AdminRestaurantsPage } from './AdminRestaurantsPage';
import { AdminInvoicesPage } from './AdminInvoicesPage';
import { AdminPricingPage } from './AdminPricingPage';
import { AdminAnnouncementsPage } from './AdminAnnouncementsPage';
import { AdminAuditPage } from './AdminAuditPage';

export const AdminRouter: React.FC = () => {
  const adminUser = useTembiuStore((s) => s.adminUser);
  const restaurants = useTembiuStore((s) => s.restaurants);
  const subscriptions = useTembiuStore((s) => s.subscriptions);
  const orders = useTembiuStore((s) => s.orders);
  const products = useTembiuStore((s) => s.products);
  const invoices = useTembiuStore((s) => s.invoices);
  const platformPricing = useTembiuStore((s) => s.platformPricing);

  const pendingInvoicesCount = useMemo(
    () =>
      invoices.filter((inv) => inv.status === 'pending_review' || inv.status === 'overdue').length,
    [invoices]
  );

  const atRiskCount = useMemo(() => {
    if (!adminUser) return 0;
    return computeAdminDashboardMetrics({
      restaurants,
      subscriptions,
      orders,
      products,
      invoices,
      pricing: platformPricing,
    }).atRiskRows.length;
  }, [adminUser, restaurants, subscriptions, orders, products, invoices, platformPricing]);

  if (!adminUser) {
    return <AdminLoginPage />;
  }

  return (
    <AdminLayout
      user={adminUser}
      pendingInvoicesCount={pendingInvoicesCount}
      atRiskCount={atRiskCount}
    >
      <Routes>
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="restaurantes" element={<AdminRestaurantsPage />} />
        <Route path="facturas" element={<AdminInvoicesPage />} />
        <Route path="precios" element={<AdminPricingPage />} />
        <Route path="anuncios" element={<AdminAnnouncementsPage />} />
        <Route path="auditoria" element={<AdminAuditPage />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </AdminLayout>
  );
};
