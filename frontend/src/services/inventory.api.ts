import api from './api';
import type { ApiResponse } from '../types/api';
import type { StockLedgerEntry } from '../types/models';

export interface StockAdjustmentPayload {
  product_id: number;
  qty: number;
  reason: string;
}

export async function getStock(productId: number): Promise<{ product_id: number; outlet_id: number; current_stock: number }> {
  const { data } = await api.get<ApiResponse<{ product_id: number; outlet_id: number; current_stock: number }>>(
    `/inventory/stock/${productId}`
  );
  return data.data;
}

export async function adjustStock(payload: StockAdjustmentPayload): Promise<{ id: number; product_id: number; qty: number; reason: string; new_balance: number }> {
  const { data } = await api.post<ApiResponse<{ id: number; product_id: number; qty: number; reason: string; new_balance: number }>>(
    '/inventory/stock/adjust',
    payload
  );
  return data.data;
}

export async function getStockLedger(productId: number): Promise<StockLedgerEntry[]> {
  const { data } = await api.get<ApiResponse<StockLedgerEntry[]>>(`/inventory/stock-ledger/${productId}`);
  return data.data;
}
