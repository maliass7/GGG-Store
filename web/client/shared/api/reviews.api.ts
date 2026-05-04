// ─── API-функции для отзывов ─────────────────────────────────────────────────

import { apiClient } from "./axios";

export interface ReviewUser {
  id: number;
  publicName: string | null;
  avatarUrl: string | null;
}

export interface ReviewMedia {
  id: number;
  url: string;
}

export interface Review {
  id: number;
  userId: number;
  productId: number;
  rating: number;
  pros: string | null;
  cons: string | null;
  createdAt: string;
  user: ReviewUser;
  media: ReviewMedia[];
}

export interface ProductReviewsResponse {
  averageRating: number | null;
  reviewCount: number;
  reviews: Review[];
}

/**
 * GET /products/:productId/reviews — список отзывов к товару
 */
export async function getProductReviews(
  productId: number,
): Promise<ProductReviewsResponse> {
  const response = await apiClient.get<ProductReviewsResponse>(
    `/products/${productId}/reviews`,
  );
  return response.data;
}

export interface CreateReviewDto {
  rating: number;
  pros?: string;
  cons?: string;
  mediaUrls?: string[];
}

export type UpdateReviewDto = Partial<CreateReviewDto>;

/**
 * POST /products/:productId/reviews — оставить отзыв
 */
export async function createReview(
  productId: number,
  dto: CreateReviewDto,
): Promise<Review> {
  const response = await apiClient.post<Review>(
    `/products/${productId}/reviews`,
    dto,
  );
  return response.data;
}

/**
 * PATCH /products/:productId/reviews/:id — обновить свой отзыв
 */
export async function updateReview(
  productId: number,
  reviewId: number,
  dto: UpdateReviewDto,
): Promise<Review> {
  const response = await apiClient.patch<Review>(
    `/products/${productId}/reviews/${reviewId}`,
    dto,
  );
  return response.data;
}
