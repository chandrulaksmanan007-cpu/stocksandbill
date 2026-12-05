import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Monitor, Package, ClipboardList, Clock, BarChart3, Receipt, FileSpreadsheet,
  Settings, Wand2, LogOut, ChevronLeft, ChevronRight, Menu, Store, Plus,
  Warehouse, Users, Database, Bot, Cloud, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTenantConfig } from '../context/TenantConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { useCartContext } from '../context/CartContext';
import { listStores, switchStoreProfile, type TenantInfo } from '../services/config.api';
import { getNetworkInfo, type NetworkInfo } from '../services/admin.api';
import { type TranslationKey } from '../i18n/translations';
import ShiftBanner from './ShiftBanner';
import LanguageSelector from './LanguageSelector';
import StoreProfileModal from './StoreProfileModal';
import Modal from './ui/Modal';

interface NavItem {
  to: string;
  icon: React.ReactNode;
  labelKey?: TranslationKey;
  label?: string;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/pos', icon: <Monitor className="w-5 h-5" />, labelKey: 'nav.pos' },
  { to: '/shifts', icon: <Clock className="w-5 h-5" />, labelKey: 'nav.shifts' },
  { to: '/reports/daily', icon: <BarChart3 className="w-5 h-5" />, labelKey: 'nav.dailySales' },
  { to: '/inventory', icon: <Package className="w-5 h-5" />, labelKey: 'nav.products', adminOnly: true },
  { to: '/inventory/stock-ledger', icon: <ClipboardList className="w-5 h-5" />, labelKey: 'nav.stockLedger', adminOnly: true },
  { to: '/warehouse', icon: <Warehouse className="w-5 h-5" />, label: 'Warehouse', adminOnly: true },
  { to: '/staff', icon: <Users className="w-5 h-5" />, label: 'Staff', adminOnly: true },
  { to: '/reports/tax', icon: <Receipt className="w-5 h-5" />, labelKey: 'nav.taxReport', adminOnly: true },
  { to: '/reports/shift', icon: <FileSpreadsheet className="w-5 h-5" />, labelKey: 'nav.shiftReport', adminOnly: true },
  { to: '/ai-assistant', icon: <Bot className="w-5 h-5" />, label: 'AI Assistant', adminOnly: true },
  { to: '/database', icon: <Database className="w-5 h-5" />, label: 'Database', adminOnly: true },
  { to: '/settings', icon: <Settings className="w-5 h-5" />, labelKey: 'nav.features', adminOnly: true },
  { to: '/setup', icon: <Wand2 className="w-5 h-5" />, labelKey: 'nav.setupWizard', adminOnly: true },
];

export default function Layout() {
  const { user, isAdmin, setSession, logout } = useAuth();
  const { tenantInfo, refreshConfig } = useTenantConfig();
  const { t } = useLanguage();
  const { clearCart } = useCartContext();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stores, setStores] = useState<TenantInfo[]>([]);
  const [showNewStoreModal, setShowNewStoreModal] = useState(false);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [storeEpoch, setStoreEpoch] = useState(0);

  const loadStores = useCallback(async () => {
    try {
      const list = await listStores();
      setStores(list);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    loadStores();
  }, [loadStores, tenantInfo?.id]);

  const handleOpenCloudModal = async () => {
    setShowCloudModal(true);
    try {
      const info = await getNetworkInfo();
      setNetworkInfo(info);
    } catch {
      // Ignore
    }
  };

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

  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 lg:static ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'w-16' : 'w-56'} bg-gray-900 text-white flex flex-col transition-all duration-200 flex-shrink-0`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-gray-800">
          {!collapsed && <span className="text-lg font-bold text-indigo-400 tracking-tight">RetailPOS</span>}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:block p-1 rounded hover:bg-gray-800 text-gray-300"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 rounded hover:bg-gray-800 text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 py-3 space-y-1 px-2 overflow-y-auto">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              {item.icon}
              {!collapsed && (
                <span className="truncate">{item.labelKey ? t(item.labelKey) : item.label}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-800">
          {!collapsed && user && (
            <div className="mb-2 px-2">
              <p className="text-sm font-medium truncate text-white">{user.full_name}</p>
              <p className="text-xs text-indigo-300 uppercase font-semibold">{user.role} Access</p>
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
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <button className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100" onClick={() => setMobileOpen(true)}>
              <Menu className="w-5 h-5 text-gray-700" />
            </button>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5">
                <Store className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <select
                  aria-label={t('store.profile')}
                  value={tenantInfo?.id ?? ''}
                  onChange={(e) => handleSwitchStore(Number(e.target.value))}
                  className="text-xs sm:text-sm font-semibold text-gray-800 bg-transparent focus:outline-none cursor-pointer max-w-[160px] sm:max-w-[200px]"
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
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowNewStoreModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  title={t('store.createTitle')}
                >
                  <Plus className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">{t('store.profile')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleOpenCloudModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              title="Cloud & Android Mobile Access"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cloud / Android</span>
            </button>
            <LanguageSelector compact />
            <ShiftBanner />
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 sm:p-5">
          <Outlet key={storeEpoch} />
        </main>
      </div>

      <StoreProfileModal
        isOpen={showNewStoreModal}
        onClose={() => setShowNewStoreModal(false)}
        onSuccess={handleStoreCreated}
      />

      <Modal
        isOpen={showCloudModal}
        onClose={() => setShowCloudModal(false)}
        title="Cloud & Android Mobile Access"
        size="md"
      >
        <div className="space-y-4 text-sm text-gray-700">
          <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
            <p className="text-xs font-semibold text-indigo-700 uppercase">Android / Tablet (Same Wi-Fi)</p>
            <p className="font-mono text-base font-bold text-gray-900 mt-1">
              {networkInfo?.lan_url || 'http://127.0.0.1:5000'}
            </p>
            <p className="text-xs text-gray-600 mt-1">
              Open this URL in Chrome on your Android phone/tablet and tap <strong>Add to Home Screen</strong>.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-gray-50 border border-gray-200">
            <p className="text-xs font-semibold text-gray-600 uppercase">Windows Local</p>
            <p className="font-mono text-sm font-semibold text-gray-900 mt-1">
              {networkInfo?.local_url || 'http://127.0.0.1:5000'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <p className="text-xs font-semibold text-emerald-700 uppercase">Public Cloud Access</p>
            {networkInfo?.cloud_url ? (
              <p className="font-mono text-sm font-bold text-emerald-900 mt-1">{networkInfo.cloud_url}</p>
            ) : (
              <p className="text-xs text-gray-600 mt-1">
                To access from anywhere over the internet, run{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border">cloudflared tunnel --url http://127.0.0.1:{networkInfo?.port || '5000'}</code>
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
