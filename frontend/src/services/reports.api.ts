import api from './api';
import type { ApiResponse } from '../types/api';
import type { Sale, Shift } from '../types/models';

export interface DailySalesData {
  total_sales: number;
  total_tax: number;
  total_discounts: number;
  net_revenue: number;
  transaction_count: number;
  sales: Sale[];
  payment_breakdown: {
    cash: number;
    card: number;
    upi: number;
  };
}

export interface TaxSummaryRow {
  hsn_code: string;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  total_tax: number;
}

export interface TaxSummaryData {
  rows: TaxSummaryRow[];
  slab_breakdown: {
    slab: string;
    taxable_value: number;
    total_tax: number;
  }[];
  total_taxable: number;
  total_cgst: number;
  total_sgst: number;
  total_igst: number;
  grand_total_tax: number;
}

export interface ShiftSummaryData {
  shift: Shift;
  opening_balance: number;
  cash_sales: number;
  card_sales: number;
  upi_sales: number;
  cash_in: number;
  cash_out: number;
  expected_balance: number;
  actual_balance: number;
  variance: number;
  transaction_count: number;
}

export async function getDailySales(date: string): Promise<DailySalesData> {
  const { data } = await api.get<ApiResponse<DailySalesData>>('/reports/daily-sales', { params: { date } });
  return data.data;
}

export async function getTaxSummary(startDate: string, endDate: string): Promise<TaxSummaryData> {
  const { data } = await api.get<ApiResponse<TaxSummaryData>>('/reports/tax-summary', {
    params: { start_date: startDate, end_date: endDate },
  });
  return data.data;
}

export async function getShiftSummary(shiftId: number): Promise<ShiftSummaryData> {
  const { data } = await api.get<ApiResponse<ShiftSummaryData>>(`/reports/shift-summary/${shiftId}`);
  return data.data;
}
