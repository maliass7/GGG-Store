// ─── Хук: акционные товары для главной страницы ───────────────────────────────

import { useQuery } from "@tanstack/react-query";
import { getPromotions } from "../shared/api/products.api";

/**
 * usePromotions — акционные товары (не null oldPrice) для блока «Акции».
 *
 * @example
 * const { data: promotions } = usePromotions(6);
 */
export function usePromotions(limit = 20) {
  return useQuery({
    queryKey: ["promotions", limit],
    queryFn: () => getPromotions(limit),
    staleTime: 5 * 60 * 1000, // 5 минут
  });
}
