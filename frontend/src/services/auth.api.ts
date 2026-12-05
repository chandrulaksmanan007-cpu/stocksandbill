import api from './api';
import type { ApiResponse, LoginRequest, LoginResponse, RegisterRequest } from '../types/api';
import type { User } from '../types/models';

export async function login(email: string, password: string): Promise<LoginResponse> {
  const payload: LoginRequest = { email, password };
  const { data } = await api.post<ApiResponse<LoginResponse>>('/auth/login', payload);
  return data.data;
}

export async function register(registerData: RegisterRequest): Promise<User> {
  const { data } = await api.post<ApiResponse<User>>('/auth/register', registerData);
  return data.data;
}

export async function getMe(): Promise<User> {
  const { data } = await api.get<ApiResponse<User>>('/auth/me');
  return data.data;
}

export async function getUsers(): Promise<User[]> {
  const { data } = await api.get<ApiResponse<User[]>>('/auth/users');
  return data.data;
}
