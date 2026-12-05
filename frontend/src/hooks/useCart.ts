import { useState, useCallback, useMemo } from 'react';
import type { Product, Variant, TaxSlab } from '../types/models';
import type { GSTBreakdown } from '../utils/gst';
import { calculateGST } from '../utils/gst';

export interface CartItem {
  product: Product;
  variant?: Variant;
  qty: number;
  unit_price: number;
  discount: number;
  tax_breakdown: GSTBreakdown;
  line_total: number;
}

function computeCartItem(product: Product, variant: Variant | undefined, qty: number, discount: number): CartItem {
  const unit_price = variant?.price_override ?? product.selling_price;
  const discountedPrice = unit_price - discount;
  const taxSlab: TaxSlab = product.tax_slab ?? {
    id: 0, name: 'None', cgst_rate: 0, sgst_rate: 0, igst_rate: 0, cess_rate: 0,
    tenant_id: 0, created_at: '', updated_at: '',
  };
  const tax_breakdown = calculateGST(discountedPrice, taxSlab, qty);
  const line_total = tax_breakdown.total;

  return { product, variant, qty, unit_price, discount, tax_breakdown, line_total };
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = useCallback((product: Product, qty: number = 1, variant?: Variant) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && item.variant?.id === variant?.id
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        const existing = updated[existingIndex];
        const newQty = existing.qty + qty;
        updated[existingIndex] = computeCartItem(product, variant, newQty, existing.discount);
        return updated;
      }
      return [...prev, computeCartItem(product, variant, qty, 0)];
    });
  }, []);

  const removeItem = useCallback((index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const updateQty = useCallback((index: number, qty: number) => {
    if (qty <= 0) return;
    setItems((prev) => {
      const updated = [...prev];
      const item = updated[index];
      updated[index] = computeCartItem(item.product, item.variant, qty, item.discount);
      return updated;
    });
  }, []);

  const applyDiscount = useCallback((index: number, discount: number) => {
    setItems((prev) => {
      const updated = [...prev];
      const item = updated[index];
      updated[index] = computeCartItem(item.product, item.variant, item.qty, discount);
      return updated;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const cartTotal = useMemo(() => items.reduce((sum, item) => sum + item.tax_breakdown.taxable_value, 0), [items]);
  const cartTaxTotal = useMemo(() => items.reduce((sum, item) => sum + item.tax_breakdown.total_tax, 0), [items]);
  const cartGrandTotal = useMemo(() => items.reduce((sum, item) => sum + item.line_total, 0), [items]);

  return {
    items,
    setItems,
    addItem,
    removeItem,
    updateQty,
    applyDiscount,
    clearCart,
    cartTotal,
    cartTaxTotal,
    cartGrandTotal,
  };
}
