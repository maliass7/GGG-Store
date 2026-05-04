// ─── API-функции для работы с товарами ───────────────────────────────────────

import type { GetProductsQuery, Product, ProductsResponse } from "../types/product.types";
import { apiClient } from "./axios";

/**
 * GET /products — каталог с фильтрами, сортировкой и пагинацией
 */
export async function getProducts(
  query: GetProductsQuery = {},
): Promise<ProductsResponse> {
  const response = await apiClient.get<ProductsResponse>("/products", {
    params: query,
  });
  return response.data;
}

/**
 * GET /products/:id — один товар по ID
 */
export async function getProductById(id: number): Promise<Product> {
  const response = await apiClient.get<Product>(`/products/${id}`);
  return response.data;
}

/**
 * GET /products/promotions — акционные товары для главной страницы
 */
export async function getPromotions(limit = 20): Promise<Product[]> {
  const response = await apiClient.get<Product[]>("/products/promotions", {
    params: { limit },
  });
  return response.data;
}
