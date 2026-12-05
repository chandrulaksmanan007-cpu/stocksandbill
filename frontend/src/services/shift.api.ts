import api from './api';
import type { ApiResponse } from '../types/api';
import type { Shift, CashMovement } from '../types/models';

export interface OpenShiftPayload {
  opening_balance: number;
  notes?: string;
}

export interface CloseShiftPayload {
  closing_balance: number;
  denominations?: Record<string, number>;
  notes?: string;
}

export interface CashMovementPayload {
  type: 'cash_in' | 'cash_out';
  amount: number;
  reason: string;
}

export async function getShifts(): Promise<Shift[]> {
  const { data } = await api.get<ApiResponse<Shift[]>>('/shifts');
  return data.data;
}

export async function openShift(payload: OpenShiftPayload): Promise<Shift> {
  const { data } = await api.post<ApiResponse<Shift>>('/shifts/open', payload);
  return data.data;
}

export async function closeShift(id: number, payload: CloseShiftPayload): Promise<Shift> {
  const { data } = await api.post<ApiResponse<Shift>>(`/shifts/${id}/close`, payload);
  return data.data;
}

export async function getActiveShift(): Promise<Shift | null> {
  try {
    const { data } = await api.get<ApiResponse<Shift | null>>('/shifts/active');
    return data.data;
  } catch {
    return null;
  }
}

export async function addCashMovement(shiftId: number, payload: CashMovementPayload): Promise<CashMovement> {
  const { data } = await api.post<ApiResponse<CashMovement>>(`/shifts/${shiftId}/cash-movements`, payload);
  return data.data;
}

export async function getShift(id: number): Promise<Shift> {
  const { data } = await api.get<ApiResponse<Shift>>(`/shifts/${id}`);
  return data.data;
}
