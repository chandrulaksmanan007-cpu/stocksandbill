import api from './api';
import type { ApiResponse } from '../types/api';

// ── Staff ──────────────────────────────────────────────────────────────────
export interface StaffMember {
  id: number;
  staff_name: string;
  id_number: string;
  phone_number: string;
  role: string;
  is_active: boolean;
  tenant_id: number;
  created_at: string | null;
}

export async function getStaff(includeAll = false): Promise<StaffMember[]> {
  const { data } = await api.get<ApiResponse<StaffMember[]>>('/staff', {
    params: includeAll ? { all: '1' } : {},
  });
  return data.data;
}

export async function createStaff(payload: {
  staff_name: string;
  id_number: string;
  phone_number: string;
  role?: string;
}): Promise<StaffMember> {
  const { data } = await api.post<ApiResponse<StaffMember>>('/staff', payload);
  return data.data;
}

export async function updateStaff(id: number, payload: Partial<StaffMember>): Promise<StaffMember> {
  const { data } = await api.put<ApiResponse<StaffMember>>(`/staff/${id}`, payload);
  return data.data;
}

export async function deleteStaff(id: number): Promise<void> {
  await api.delete(`/staff/${id}`);
}

// ── Warehouse ──────────────────────────────────────────────────────────────
export interface WarehouseEntry {
  id: number;
  what: string;
  where: string;
  whom: string;
  when: string;
  current_stock: number;
  product_id: number | null;
  notes: string;
  tenant_id: number;
}

export async function getWarehouseEntries(search?: string): Promise<WarehouseEntry[]> {
  const { data } = await api.get<ApiResponse<WarehouseEntry[]>>('/warehouse', {
    params: search ? { search } : {},
  });
  return data.data;
}

export async function createWarehouseEntry(payload: {
  what: string;
  where: string;
  whom: string;
  when?: string;
  current_stock: number;
  product_id?: number | null;
  notes?: string;
}): Promise<WarehouseEntry> {
  const { data } = await api.post<ApiResponse<WarehouseEntry>>('/warehouse', payload);
  return data.data;
}

export async function updateWarehouseEntry(id: number, payload: Partial<WarehouseEntry>): Promise<WarehouseEntry> {
  const { data } = await api.put<ApiResponse<WarehouseEntry>>(`/warehouse/${id}`, payload);
  return data.data;
}

export async function deleteWarehouseEntry(id: number): Promise<void> {
  await api.delete(`/warehouse/${id}`);
}

// ── Admin Database Explorer ────────────────────────────────────────────────
export interface DatabaseTableInfo {
  name: string;
  row_count: number;
}

export interface DatabaseTableData {
  table: string;
  columns: string[];
  rows: Record<string, unknown>[];
}

export async function getDatabaseTables(): Promise<DatabaseTableInfo[]> {
  const { data } = await api.get<ApiResponse<DatabaseTableInfo[]>>('/admin/database/tables');
  return data.data;
}

export async function getDatabaseTableRows(tableName: string): Promise<DatabaseTableData> {
  const { data } = await api.get<ApiResponse<DatabaseTableData>>(`/admin/database/tables/${tableName}`);
  return data.data;
}

export async function exportDatabaseSnapshot(): Promise<Record<string, Record<string, unknown>[]>> {
  const { data } = await api.get<ApiResponse<Record<string, Record<string, unknown>[]>>>('/admin/database/export');
  return data.data;
}

// ── Admin AI Assistant ─────────────────────────────────────────────────────
export async function askShopAI(question: string): Promise<string> {
  const { data } = await api.post<ApiResponse<{ answer: string }>>('/admin/ai/ask', { question });
  return data.data.answer;
}

// ── Cloud / Network Info ───────────────────────────────────────────────────
export interface NetworkInfo {
  lan_ip: string;
  port: string;
  lan_url: string;
  local_url: string;
  cloud_url: string | null;
}

export async function getNetworkInfo(): Promise<NetworkInfo> {
  const { data } = await api.get<ApiResponse<NetworkInfo>>('/system/network-info');
  return data.data;
}
