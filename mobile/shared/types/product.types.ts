// ─── Типы товаров ────────────────────────────────────────────────────────────

export interface Category {
  id: number;
  name: string;
  slug: string;
  imageUrl?: string | null;
}

export interface Product {
  id: number;
  name: string;
  price: number;
  oldPrice?: number | null;
  discountPercent?: number | null;
  sku: string;
  description?: string | null;
  imageUrl?: string | null;
  images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
  isActive: boolean;
  stockQuantity: number;
  category?: Category | null;
  categoryId?: number | null;
  attributeValues?: {
    attribute: {
      id: number;
      name: string;
      unit: string | null;
    };
    value: string;
  }[];
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    orderItems?: number;
  };
}

export interface ProductsResponse {
  data: Product[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface GetProductsQuery {
  page?: number;
  limit?: number;
  categoryId?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  minPrice?: number;
  maxPrice?: number;
}
