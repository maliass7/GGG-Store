import { useQuery } from "@tanstack/react-query";
import { getCategories } from "../shared/api/categories.api";

/**
 * Хук для получения списка всех категорий
 */
export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    staleTime: 10 * 60 * 1000, // 10 минут
  });
}
