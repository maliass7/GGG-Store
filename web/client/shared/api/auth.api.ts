// ─── API-функции для авторизации ──────────────────────────────────────────────

import type { AuthResponse, LoginDto, RegisterDto, User } from "../types/auth.types";
import { apiClient } from "./axios";

/**
 * POST /auth/login — вход по email + password
 */
export async function loginApi(dto: LoginDto): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/login", dto);
  return response.data;
}

/**
 * POST /auth/register — регистрация нового пользователя
 */
export async function registerApi(dto: RegisterDto): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/register", dto);
  return response.data;
}

/**
 * GET /auth/profile — получить профиль текущего юзера (требует JWT)
 */
export async function getProfile(): Promise<User> {
  const response = await apiClient.get<User>("/users/me");
  return response.data;
}

/**
 * POST /auth/forgot-password — запрос ссылки на сброс пароля
 */
export async function forgotPasswordApi(dto: import("../types/auth.types").ForgotPasswordDto): Promise<{ message: string }> {
  const response = await apiClient.post<{ message: string }>("/auth/forgot-password", dto);
  return response.data;
}

/**
 * POST /auth/reset-password — установка нового пароля по токену
 */
export async function resetPasswordApi(dto: import("../types/auth.types").ResetPasswordDto): Promise<{ message: string }> {
  const response = await apiClient.post<{ message: string }>("/auth/reset-password", dto);
  return response.data;
}
