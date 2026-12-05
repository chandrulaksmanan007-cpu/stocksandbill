import api from './api';
import type { ApiResponse } from '../types/api';
import type { Sale } from '../types/models';

export interface CheckoutPayload {
  line_items: {
    product_id: number;
    variant_id?: number;
    qty: number;
    unit_price: number;
    discount_amount: number;
  }[];
  payment_method: 'cash' | 'card' | 'upi' | 'split';
  payment_details?: Record<string, unknown>;
  shift_id?: number | null;
  staff_id?: number | null;
  staff_name?: string | null;
}

export interface HoldSalePayload {
  line_items: CheckoutPayload['line_items'];
  hold_note?: string;
}

export async function checkout(cartData: CheckoutPayload): Promise<Sale> {
  const { data } = await api.post<ApiResponse<Sale>>('/pos/checkout', cartData);
  return data.data;
}

export async function holdSale(payload: HoldSalePayload): Promise<Sale> {
  const { data } = await api.post<ApiResponse<Sale>>('/pos/hold', payload);
  return data.data;
}

export async function recallSale(id: number): Promise<Sale> {
  const { data } = await api.post<ApiResponse<Sale>>(`/pos/recall/${id}`);
  return data.data;
}

export async function voidSale(id: number): Promise<Sale> {
  const { data } = await api.post<ApiResponse<Sale>>(`/pos/void/${id}`);
  return data.data;
}

export async function getHeldSales(): Promise<Sale[]> {
  const { data } = await api.get<ApiResponse<Sale[]>>('/pos/held');
  return data.data;
}

export async function getRecentSales(): Promise<Sale[]> {
  const { data } = await api.get<ApiResponse<Sale[]>>('/pos/sales');
  return data.data;
}
