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
          <Route path="inventory" element={<ProductMaster />} />
          <Route path="inventory/stock-ledger" element={<StockLedger />} />
          <Route path="reports/daily" element={<DailySalesReport />} />
          <Route path="reports/tax" element={<TaxSummaryReport />} />
          <Route path="reports/shift" element={<ShiftReport />} />
          <Route path="settings" element={<FeatureToggleManager />} />
          <Route path="setup" element={<SetupWizard />} />
        </Route>
        <Route path="*" element={<Navigate to="/pos" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
