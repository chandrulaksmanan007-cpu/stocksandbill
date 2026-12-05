import api from './api';
import type { ApiResponse } from '../types/api';
import type { User } from '../types/models';

export interface TenantInfo {
  id: number;
  name: string;
  industry_type: string;
  gstin: string;
  address: string;
  phone: string;
  currency: string;
  language?: string;
}

export interface FeatureMeta {
  name: string;
  depends_on: string[];
  industry: string | null;
  description: string;
}

export interface ConfigResponse {
  tenant: TenantInfo;
  features: string[];
  available_features: FeatureMeta[];
}

export interface CreateStorePayload {
  name: string;
  industry_type?: string;
  gstin?: string;
  address?: string;
  phone?: string;
  language?: string;
  email?: string;
  password?: string;
  full_name?: string;
}

export interface StoreAuthResponse {
  store: TenantInfo;
  access_token: string;
  user: User;
}

export async function getTenantConfig(): Promise<ConfigResponse> {
  const { data } = await api.get<ApiResponse<ConfigResponse>>('/config');
  return data.data;
}

export async function updateTenantConfig(payload: {
  name?: string;
  industry_type?: string;
  gstin?: string;
  address?: string;
  phone?: string;
  language?: string;
  features?: string[];
}): Promise<{ tenant: TenantInfo; features: string[] }> {
  const { data } = await api.put<ApiResponse<{ tenant: TenantInfo; features: string[] }>>('/config', payload);
  return data.data;
}

export async function updateLanguage(language: string): Promise<{ language: string }> {
  const { data } = await api.put<ApiResponse<{ language: string }>>('/config/language', { language });
  return data.data;
}

export async function listStores(): Promise<TenantInfo[]> {
  const { data } = await api.get<ApiResponse<TenantInfo[]>>('/stores');
  return data.data;
}

export async function createStoreProfile(payload: CreateStorePayload): Promise<StoreAuthResponse> {
  const { data } = await api.post<ApiResponse<StoreAuthResponse>>('/stores', payload);
  return data.data;
}

export async function switchStoreProfile(storeId: number): Promise<StoreAuthResponse> {
  const { data } = await api.post<ApiResponse<StoreAuthResponse>>(`/stores/${storeId}/switch`);
  return data.data;
}
