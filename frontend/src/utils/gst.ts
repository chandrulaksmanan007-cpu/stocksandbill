import type { TaxSlab } from '../types/models';

export interface GSTBreakdown {
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
  total_tax: number;
  total: number;
}

/**
 * Calculate GST for given price, tax slab and quantity.
 * Price is treated as exclusive of tax (selling_price).
 */
export function calculateGST(
  price: number,
  taxSlab: TaxSlab,
  qty: number
): GSTBreakdown {
  const unitPrice = Number(price) || 0;
  const quantity = Number(qty) || 0;
  const cgstRate = Number(taxSlab.cgst_rate) || 0;
  const sgstRate = Number(taxSlab.sgst_rate) || 0;
  const igstRate = Number(taxSlab.igst_rate) || 0;
  const cessRate = Number(taxSlab.cess_rate) || 0;

  const taxable_value = round2(unitPrice * quantity);
  const cgst = round2((taxable_value * cgstRate) / 100);
  const sgst = round2((taxable_value * sgstRate) / 100);
  const igst = round2((taxable_value * igstRate) / 100);
  const cess = round2((taxable_value * cessRate) / 100);
  const total_tax = round2(cgst + sgst + igst + cess);
  const total = round2(taxable_value + total_tax);

  return { taxable_value, cgst, sgst, igst, cess, total_tax, total };
}

/**
 * Reverse-calculate base price from MRP (inclusive of tax).
 */
export function reverseCalculateGST(mrp: number, taxSlab: TaxSlab): number {
  const totalRate =
    (Number(taxSlab.cgst_rate) || 0) +
    (Number(taxSlab.sgst_rate) || 0) +
    (Number(taxSlab.igst_rate) || 0) +
    (Number(taxSlab.cess_rate) || 0);
  return round2((Number(mrp) || 0) / (1 + totalRate / 100));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
