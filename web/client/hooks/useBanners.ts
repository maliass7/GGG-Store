import { useQuery } from "@tanstack/react-query";
import { getActiveBanners } from "../shared/api/banners.api";

export function useBanners() {
  return useQuery({
    queryKey: ["banners"],
    queryFn: getActiveBanners,
    staleTime: 5 * 60 * 1000,
  });
}
