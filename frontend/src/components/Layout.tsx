import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Monitor, Package, ClipboardList, Clock, BarChart3, Receipt, FileSpreadsheet,
  Settings, Wand2, LogOut, ChevronLeft, ChevronRight, Menu, Store, Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenantConfig } from '../context/TenantConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { useCartContext } from '../context/CartContext';
import { listStores, switchStoreProfile, type TenantInfo } from '../services/config.api';
import { type TranslationKey } from '../i18n/translations';
import ShiftBanner from './ShiftBanner';
import LanguageSelector from './LanguageSelector';
import StoreProfileModal from './StoreProfileModal';

interface NavItem {
  to: string;
  icon: React.ReactNode;
  labelKey: TranslationKey;
}

const navItems: NavItem[] = [
  { to: '/pos', icon: <Monitor className="w-5 h-5" />, labelKey: 'nav.pos' },
  { to: '/shifts', icon: <Clock className="w-5 h-5" />, labelKey: 'nav.shifts' },
  { to: '/inventory', icon: <Package className="w-5 h-5" />, labelKey: 'nav.products' },
  { to: '/inventory/stock-ledger', icon: <ClipboardList className="w-5 h-5" />, labelKey: 'nav.stockLedger' },
  { to: '/reports/daily', icon: <BarChart3 className="w-5 h-5" />, labelKey: 'nav.dailySales' },
  { to: '/reports/tax', icon: <Receipt className="w-5 h-5" />, labelKey: 'nav.taxReport' },
  { to: '/reports/shift', icon: <FileSpreadsheet className="w-5 h-5" />, labelKey: 'nav.shiftReport' },
  { to: '/settings', icon: <Settings className="w-5 h-5" />, labelKey: 'nav.features' },
  { to: '/setup', icon: <Wand2 className="w-5 h-5" />, labelKey: 'nav.setupWizard' },
];

export default function Layout() {
  const { user, setSession, logout } = useAuth();
  const { tenantInfo, refreshConfig } = useTenantConfig();
  const { t } = useLanguage();
  const { clearCart } = useCartContext();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [stores, setStores] = useState<TenantInfo[]>([]);
  const [showNewStoreModal, setShowNewStoreModal] = useState(false);
  const [storeEpoch, setStoreEpoch] = useState(0);

  const loadStores = useCallback(async () => {
    try {
      const list = await listStores();
      setStores(list);
    } catch {
      // Ignore if unable to list
    }
  }, []);

  useEffect(() => {
    loadStores();
  }, [loadStores, tenantInfo?.id]);

  const handleSwitchStore = async (storeId: number) => {
    if (!storeId || storeId === tenantInfo?.id) return;
    try {
      const res = await switchStoreProfile(storeId);
      setSession(res.access_token, res.user);
      clearCart();
      await refreshConfig();
      setStoreEpoch((e) => e + 1);
      window.dispatchEvent(new Event('pos-shift-changed'));
    } catch {
      // Keep current store on failure
    }
  };

  const handleStoreCreated = async () => {
    clearCart();
    await loadStores();
    setStoreEpoch((e) => e + 1);
    window.dispatchEvent(new Event('pos-shift-changed'));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className={`${collapsed ? 'w-16' : 'w-56'} bg-gray-900 text-white flex flex-col transition-all duration-200 flex-shrink-0`}>
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-800">
          {!collapsed && <span className="text-lg font-bold text-indigo-400 tracking-tight">RetailPOS</span>}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 rounded hover:bg-gray-800 text-gray-300"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 py-3 space-y-1 px-2 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              {item.icon}
              {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-800">
          {!collapsed && user && (
            <div className="mb-2 px-2">
              <p className="text-sm font-medium truncate text-white">{user.full_name}</p>
              <p className="text-xs text-gray-400 uppercase">{user.role}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
          >
            <LogOut className="w-5 h-5" />
            {!collapsed && <span>{t('nav.logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-1 rounded hover:bg-gray-100" onClick={() => setCollapsed(!collapsed)}>
              <Menu className="w-5 h-5" />
            </button>

            {/* Store Profile Switcher + Add New Profile */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5">
                <Store className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <select
                  aria-label={t('store.profile')}
                  value={tenantInfo?.id ?? ''}
                  onChange={(e) => handleSwitchStore(Number(e.target.value))}
                  className="text-sm font-semibold text-gray-800 bg-transparent focus:outline-none cursor-pointer max-w-[200px]"
                >
                  {stores.length > 0 ? (
                    stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))
                  ) : (
                    <option value={tenantInfo?.id ?? ''}>{tenantInfo?.name || 'Demo Retail Store'}</option>
                  )}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowNewStoreModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                title={t('store.createTitle')}
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">{t('store.profile')}</span>
              </button>
              {tenantInfo?.gstin && (
                <span className="hidden xl:inline text-xs text-gray-400">GSTIN: {tenantInfo.gstin}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSelector compact />
            <ShiftBanner />
          </div>
        </header>

        <main className="flex-1 overflow-auto p-5">
          <Outlet key={storeEpoch} />
        </main>
      </div>

      <StoreProfileModal
        isOpen={showNewStoreModal}
        onClose={() => setShowNewStoreModal(false)}
        onSuccess={handleStoreCreated}
      />
    </div>
  );
}
