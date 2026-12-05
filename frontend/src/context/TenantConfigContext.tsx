import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { TenantConfig, FeatureFlags } from '../types/config';
import type { TenantInfo, FeatureMeta } from '../services/config.api';
import { getTenantConfig } from '../services/config.api';
import { useAuth } from './AuthContext';

interface TenantConfigContextType {
  config: TenantConfig | null;
  tenantInfo: TenantInfo | null;
  availableFeatures: FeatureMeta[];
  features: FeatureFlags;
  setConfig: (config: TenantConfig) => void;
  setTenantInfo: (info: TenantInfo) => void;
  refreshConfig: () => Promise<void>;
  isFeatureEnabled: (featureName: string) => boolean;
}

const defaultFeatures: FeatureFlags = {
  pos_checkout: true,
  inventory_management: true,
  shift_management: true,
  reports: true,
  tax_management: true,
  multi_payment: true,
  hold_recall: true,
  barcode_scanning: true,
  stock_alerts: false,
  barcode_scan: true,
  inventory_basic: true,
  gst_tax: true,
  daily_reports: true,
  mrp_pricing: true,
};

const TenantConfigContext = createContext<TenantConfigContextType | undefined>(undefined);

export function TenantConfigProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [config, setConfigState] = useState<TenantConfig | null>(null);
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(null);
  const [availableFeatures, setAvailableFeatures] = useState<FeatureMeta[]>([]);
  const [features, setFeatures] = useState<FeatureFlags>(defaultFeatures);

  const setConfig = useCallback((newConfig: TenantConfig) => {
    setConfigState(newConfig);
    const newFeatures: FeatureFlags = {
      ...defaultFeatures,
      pos_checkout: false,
      inventory_management: false,
      shift_management: false,
      reports: false,
      tax_management: false,
      multi_payment: false,
      hold_recall: false,
      barcode_scanning: false,
      stock_alerts: false,
    };
    newConfig.features.forEach((f) => {
      newFeatures[f] = true;
    });
    setFeatures(newFeatures);
  }, []);

  const refreshConfig = useCallback(async () => {
    if (!localStorage.getItem('access_token')) return;
    try {
      const res = await getTenantConfig();
      setTenantInfo(res.tenant);
      setAvailableFeatures(res.available_features);
      const industry = (['retail', 'restaurant', 'pharmacy'].includes(res.tenant.industry_type)
        ? res.tenant.industry_type
        : 'retail') as TenantConfig['industry_type'];
      setConfig({
        industry_type: industry,
        features: res.features,
      });
    } catch {
      // Fall back to default features
    }
  }, [setConfig]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshConfig();
    }
  }, [isAuthenticated, refreshConfig]);

  const isFeatureEnabled = useCallback((featureName: string): boolean => {
    return features[featureName] ?? false;
  }, [features]);

  return (
    <TenantConfigContext.Provider
      value={{
        config,
        tenantInfo,
        availableFeatures,
        features,
        setConfig,
        setTenantInfo,
        refreshConfig,
        isFeatureEnabled,
      }}
    >
      {children}
    </TenantConfigContext.Provider>
  );
}

export function useTenantConfig(): TenantConfigContextType {
  const context = useContext(TenantConfigContext);
  if (!context) throw new Error('useTenantConfig must be used within TenantConfigProvider');
  return context;
}
