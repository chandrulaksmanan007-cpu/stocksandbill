import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Spinner from './components/ui/Spinner';
import Login from './pages/Login';
import SetupWizard from './pages/onboarding/SetupWizard';
import FeatureToggleManager from './pages/onboarding/FeatureToggleManager';
import POSTerminal from './pages/pos/POSTerminal';
import ShiftManager from './pages/shifts/ShiftManager';
import ProductMaster from './pages/inventory/ProductMaster';
import StockLedger from './pages/inventory/StockLedger';
import DailySalesReport from './pages/reports/DailySalesReport';
import TaxSummaryReport from './pages/reports/TaxSummaryReport';
import ShiftReport from './pages/reports/ShiftReport';
import WarehouseManager from './pages/warehouse/WarehouseManager';
import StaffManager from './pages/admin/StaffManager';
import DatabaseExplorer from './pages/admin/DatabaseExplorer';
import AIAssistant from './pages/admin/AIAssistant';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <Spinner size="lg" />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return <Navigate to="/pos" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/pos" replace />} />
          <Route path="pos" element={<POSTerminal />} />
          <Route path="shifts" element={<ShiftManager />} />
          <Route path="reports/daily" element={<DailySalesReport />} />

          {/* Admin-only routes */}
          <Route path="inventory" element={<AdminRoute><ProductMaster /></AdminRoute>} />
          <Route path="inventory/stock-ledger" element={<AdminRoute><StockLedger /></AdminRoute>} />
          <Route path="warehouse" element={<AdminRoute><WarehouseManager /></AdminRoute>} />
          <Route path="staff" element={<AdminRoute><StaffManager /></AdminRoute>} />
          <Route path="reports/tax" element={<AdminRoute><TaxSummaryReport /></AdminRoute>} />
          <Route path="reports/shift" element={<AdminRoute><ShiftReport /></AdminRoute>} />
          <Route path="ai-assistant" element={<AdminRoute><AIAssistant /></AdminRoute>} />
          <Route path="database" element={<AdminRoute><DatabaseExplorer /></AdminRoute>} />
          <Route path="settings" element={<AdminRoute><FeatureToggleManager /></AdminRoute>} />
          <Route path="setup" element={<AdminRoute><SetupWizard /></AdminRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
