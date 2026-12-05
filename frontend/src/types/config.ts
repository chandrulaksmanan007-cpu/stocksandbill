export interface TenantConfig {
  features: string[];
  industry_type: 'retail' | 'restaurant' | 'pharmacy';
  business_name?: string;
  gstin?: string;
  address?: string;
}

export interface FeatureFlags {
  pos_checkout: boolean;
  inventory_management: boolean;
  shift_management: boolean;
  reports: boolean;
  tax_management: boolean;
  multi_payment: boolean;
  hold_recall: boolean;
  barcode_scanning: boolean;
  stock_alerts: boolean;
  [key: string]: boolean;
}

export interface FeatureDefinition {
  name: string;
  key: string;
  description: string;
  depends_on: string[];
  default_enabled: boolean;
}

export const DEFAULT_FEATURES: FeatureDefinition[] = [
  { name: 'POS Checkout', key: 'pos_checkout', description: 'Core point-of-sale checkout functionality', depends_on: [], default_enabled: true },
  { name: 'Inventory Management', key: 'inventory_management', description: 'Track product stock levels and movements', depends_on: [], default_enabled: true },
  { name: 'Shift Management', key: 'shift_management', description: 'Cash register open/close with denomination counting', depends_on: [], default_enabled: true },
  { name: 'Reports', key: 'reports', description: 'Sales, tax, and shift reports', depends_on: [], default_enabled: true },
  { name: 'Tax Management', key: 'tax_management', description: 'GST tax slab configuration and calculations', depends_on: [], default_enabled: true },
  { name: 'Multi-Payment', key: 'multi_payment', description: 'Accept Cash, Card, and UPI payments', depends_on: ['pos_checkout'], default_enabled: true },
  { name: 'Hold & Recall', key: 'hold_recall', description: 'Hold current sale and recall later', depends_on: ['pos_checkout'], default_enabled: true },
  { name: 'Barcode Scanning', key: 'barcode_scanning', description: 'Scan product barcodes for quick lookup', depends_on: ['pos_checkout'], default_enabled: true },
  { name: 'Stock Alerts', key: 'stock_alerts', description: 'Low stock warnings and notifications', depends_on: ['inventory_management'], default_enabled: false },
];
