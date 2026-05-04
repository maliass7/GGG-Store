import { apiClient } from "./axios";
import type { User } from "../types/auth.types";

export interface UpdateProfileDto {
  firstName?: string;
  lastName?: string;
  publicName?: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  /** Expo Push Token для отправки реальных уведомлений с сервера. */
  expoPushToken?: string | null;
}

export interface CreateAddressDto {
  city: string;
  addressText: string;
  isDefault?: boolean;
}

export interface CreateCardDto {
  brand: string;
  last4Digits: string;
  cardHolder: string;
  isDefault?: boolean;
}

export async function updateProfileApi(dto: UpdateProfileDto): Promise<User> {
  const response = await apiClient.patch<User>("/users/me", dto);
  return response.data;
}

export async function deleteMyAccountApi(): Promise<void> {
  await apiClient.delete("/users/me");
}

export async function addAddressApi(dto: CreateAddressDto): Promise<any> {
  const response = await apiClient.post("/users/me/addresses", dto);
  return response.data;
}

export async function deleteAddressApi(id: number): Promise<any> {
  const response = await apiClient.delete(`/users/me/addresses/${id}`);
  return response.data;
}

export async function addCardApi(dto: CreateCardDto): Promise<any> {
  const response = await apiClient.post("/users/me/cards", dto);
  return response.data;
}

export async function deleteCardApi(id: number): Promise<any> {
  const response = await apiClient.delete(`/users/me/cards/${id}`);
  return response.data;
}

export async function setDefaultAddressApi(id: number): Promise<any> {
  const response = await apiClient.patch(`/users/me/addresses/${id}/default`);
  return response.data;
}

export async function setDefaultCardApi(id: number): Promise<any> {
  const response = await apiClient.patch(`/users/me/cards/${id}/default`);
  return response.data;
}
