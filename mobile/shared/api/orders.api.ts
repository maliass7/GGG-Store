// ─── API-функции для заказов ─────────────────────────────────────────────────

import type { Product } from "../types/product.types";
import type { DeliveryType, OrderStatus } from "../types/orders.types";
import { apiClient } from "./axios";

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  quantity: number;
  priceAtMoment: number | string;
  product: Product;
}

export interface OrderPayment {
  id: number;
  orderId: number;
  amount: number | string;
  paymentMethod: string;
  status: string;
  transactionUuid?: string | null;
  paymentDate?: string | null;
}

export interface Order {
  id: number;
  userId: number;
  status: string;
  totalAmount: number | string;
  deliveryType?: string | null;
  deliveryAddress?: string | null;
  deliveryDateFrom?: string | null;
  deliveryDateTo?: string | null;
  deliveryTimeSlot?: string | null;
  pickupCode?: string | null;
  createdAt: string;
  items: OrderItem[];
  payments?: OrderPayment[];
}

export interface CheckoutDto {
  deliveryAddress: string;
  deliveryType: "courier" | "pickup" | "post";
  paymentMethod: string;
  comment?: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  deliveryTimeSlot?: string;
}

export async function checkoutOrder(dto: CheckoutDto) {
  const response = await apiClient.post("/orders/checkout", dto);
  return response.data;
}

export interface BuyNowDto {
  productId: number;
  quantity: number;
  deliveryType: DeliveryType;
  deliveryAddress: string;
  paymentMethod: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  deliveryTimeSlot?: string;
}

export async function buyNowOrder(dto: BuyNowDto) {
  const response = await apiClient.post("/orders/buy-now", dto);
  return response.data;
}

export async function getMyOrders(): Promise<Order[]> {
  const response = await apiClient.get<Order[]>("/orders/my");
  return response.data;
}
