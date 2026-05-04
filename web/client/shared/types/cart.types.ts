// ─── Типы корзины ─────────────────────────────────────────────────────────────

export interface CartItem {
  productId: number;
  name: string;
  price: number;
  oldPrice?: number | null;
  quantity: number;
  imageUrl?: string | null;
  stockQuantity: number;
}

// Ответ API GET /cart
export interface CartApiResponse {
  items: {
    id: number;
    quantity: number;
    product: {
      id: number;
      name: string;
      price: number;
      oldPrice?: number | null;
      imageUrl?: string | null;
      stockQuantity: number;
    };
  }[];
}

export interface AddToCartDto {
  productId: number;
  quantity: number;
}
