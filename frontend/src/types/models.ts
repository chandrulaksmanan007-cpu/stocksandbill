// ─── Core Domain Models ───

export interface Tenant {
  id: number;
  name: string;
  industry_type: 'retail' | 'restaurant' | 'pharmacy';
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'manager' | 'cashier';
  tenant_id: number;
  outlet_id: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: number;
  name: string;
  parent_id: number | null;
  tenant_id: number;
  created_at: string;
  updated_at: string;
}

export interface TaxSlab {
  id: number;
  name: string;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
  cess_rate: number;
  tenant_id: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  hsn_code: string;
  category_id: number;
  tax_slab_id: number;
  mrp: number;
  selling_price: number;
  track_inventory: boolean;
  is_active: boolean;
  tenant_id: number;
  outlet_id: number;
  category?: Category;
  tax_slab?: TaxSlab;
  variants?: Variant[];
  stock_balance?: number;
  created_at: string;
  updated_at: string;
}

export interface Variant {
  id: number;
  product_id: number;
  name: string;
  sku: string;
  barcode: string;
  price_override: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SaleLineItem {
  id: number;
  sale_id: number;
  product_id: number;
  variant_id: number | null;
  qty: number;
  unit_price: number;
  discount_amount: number;
  tax_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  line_total: number;
  hsn_code: string;
  product?: Product;
}

export type PaymentMethod = 'cash' | 'card' | 'upi' | 'split';
export type SaleStatus = 'completed' | 'held' | 'voided' | 'returned';

export interface Sale {
  id: number;
  invoice_number: string;
  outlet_id: number;
  user_id: number;
  shift_id: number;
  staff_id?: number | null;
  staff_name?: string | null;
  subtotal: number;
  tax_total: number;
  discount_total: number;
  grand_total: number;
  payment_method: PaymentMethod;
  payment_details: Record<string, unknown>;
  status: SaleStatus;
  idempotency_key: string | null;
  held_at: string | null;
  completed_at: string | null;
  line_items?: SaleLineItem[];
  user?: User;
  created_at: string;
  updated_at: string;
}

export type ShiftStatus = 'open' | 'closed';

export interface Shift {
  id: number;
  outlet_id: number;
  user_id: number;
  opened_at: string;
  closed_at: string | null;
  opening_balance: number;
  closing_balance: number | null;
  expected_balance: number | null;
  variance: number | null;
  status: ShiftStatus;
  notes: string;
  user?: User;
  cash_movements?: CashMovement[];
  created_at: string;
  updated_at: string;
}

export type CashMovementType = 'cash_in' | 'cash_out' | 'sale';

export interface CashMovement {
  id: number;
  shift_id: number;
  type: CashMovementType;
  amount: number;
  reason: string;
  created_at: string;
}

export type StockReferenceType = 'sale' | 'purchase' | 'adjustment' | 'opening';

export interface StockLedgerEntry {
  id: number;
  product_id: number;
  variant_id: number | null;
  outlet_id: number;
  qty_change: number;
  running_balance: number;
  reference_type: StockReferenceType;
  reference_id: number | null;
  notes: string;
  product?: Product;
  created_at: string;
}
