import type { PromoBanner } from "../types/banner.types";
import { apiClient } from "./axios";

export async function getActiveBanners(): Promise<PromoBanner[]> {
  const response = await apiClient.get<PromoBanner[]>("/banners");
  return response.data;
}
