import api from './api';
import type { ApiResponse } from '../types/api';
import type { Product, Category, TaxSlab } from '../types/models';

// ─── Products ───

export async function getProducts(search?: string): Promise<Product[]> {
  const params = search ? { search } : {};
  const { data } = await api.get<ApiResponse<Product[]>>('/catalog/products', { params });
  return data.data;
}

export async function getProduct(id: number): Promise<Product> {
  const { data } = await api.get<ApiResponse<Product>>(`/catalog/products/${id}`);
  return data.data;
}

export async function createProduct(productData: Partial<Product>): Promise<Product> {
  const { data } = await api.post<ApiResponse<Product>>('/catalog/products', productData);
  return data.data;
}

export async function updateProduct(id: number, productData: Partial<Product>): Promise<Product> {
  const { data } = await api.put<ApiResponse<Product>>(`/catalog/products/${id}`, productData);
  return data.data;
}

export async function deleteProduct(id: number): Promise<void> {
  await api.delete(`/catalog/products/${id}`);
}

export async function searchByBarcode(barcode: string): Promise<Product> {
  const { data } = await api.get<ApiResponse<Product>>(`/catalog/products/barcode/${barcode}`);
  return data.data;
}

// ─── Categories ───

export async function getCategories(): Promise<Category[]> {
  const { data } = await api.get<ApiResponse<Category[]>>('/catalog/categories');
  return data.data;
}

export async function createCategory(categoryData: { name: string; parent_id?: number }): Promise<Category> {
  const { data } = await api.post<ApiResponse<Category>>('/catalog/categories', categoryData);
  return data.data;
}

// ─── Tax Slabs ───

export async function getTaxSlabs(): Promise<TaxSlab[]> {
  const { data } = await api.get<ApiResponse<TaxSlab[]>>('/catalog/tax-slabs');
  return data.data;
}
