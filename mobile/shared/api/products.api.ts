// ─── API-функции для работы с товарами ───────────────────────────────────────

import type {
  GetProductsQuery,
  Product,
  ProductsResponse,
} from "../types/product.types";
import { apiClient } from "./axios";

export async function getProducts(
  query: GetProductsQuery = {},
): Promise<ProductsResponse> {
  const response = await apiClient.get<ProductsResponse>("/products", {
    params: query,
  });
  return response.data;
}

export async function getProductById(id: number): Promise<Product> {
  const response = await apiClient.get<Product>(`/products/${id}`);
  return response.data;
}

export async function getPromotions(limit = 20): Promise<Product[]> {
  const response = await apiClient.get<Product[]>("/products/promotions", {
    params: { limit },
  });
  return response.data;
}
