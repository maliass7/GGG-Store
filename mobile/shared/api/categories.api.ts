import { apiClient } from "./axios";
import type { Category } from "../types/product.types";

export const getCategories = async (): Promise<Category[]> => {
  const response = await apiClient.get<Category[]>("/categories");
  return response.data;
};
