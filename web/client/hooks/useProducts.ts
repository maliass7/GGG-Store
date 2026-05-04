// ─── Хук: список товаров (каталог) ───────────────────────────────────────────

import { useQuery } from "@tanstack/react-query";
import { getProducts } from "../shared/api/products.api";
import type { GetProductsQuery } from "../shared/types/product.types";

/**
 * useProducts — получает список товаров с фильтрами и пагинацией.
 *
 * @example
 * const { data, isLoading, isError } = useProducts({ page: 1, limit: 20, categoryId: 2 });
 */
export function useProducts(query: GetProductsQuery = {}) {
  return useQuery({
    queryKey: ["products", query],
    queryFn: () => getProducts(query),
    staleTime: 2 * 60 * 1000, // 2 минуты — каталог меняется не часто
    placeholderData: (prev) => prev, // не "мигать" при смене страницы
  });
}
