// ─── API-функции для корзины ──────────────────────────────────────────────────

import type { AddToCartDto, CartApiResponse } from "../types/cart.types";
import { apiClient } from "./axios";

/**
 * GET /cart — получить корзину текущего юзера (требует JWT)
 */
export async function getCart(): Promise<CartApiResponse> {
  const response = await apiClient.get<CartApiResponse>("/cart");
  return response.data;
}

/**
 * POST /cart/add — добавить товар в корзину (требует JWT)
 */
export async function addToCartApi(dto: AddToCartDto): Promise<CartApiResponse> {
  const response = await apiClient.post<CartApiResponse>("/cart/add", dto);
  return response.data;
}

/**
 * DELETE /cart/:productId — удалить товар из корзины (требует JWT)
 */
export async function removeFromCartApi(productId: number): Promise<CartApiResponse> {
  const response = await apiClient.delete<CartApiResponse>(
    `/cart/${productId}`,
  );
  return response.data;
}
