// ─── Хук: один товар по ID ────────────────────────────────────────────────────

import { useQuery } from "@tanstack/react-query";
import { getProductById } from "../shared/api/products.api";

/**
 * useProduct — получает один товар по числовому ID.
 *
 * @example
 * const { data: product, isLoading } = useProduct(42);
 */
export function useProduct(id: number | undefined) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => getProductById(id!),
    enabled: Boolean(id), // не запрашиваем, если id не известен
    staleTime: 5 * 60 * 1000, // 5 минут
  });
}
