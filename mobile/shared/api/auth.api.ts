// ─── API-функции для авторизации ──────────────────────────────────────────────

import type {
  AuthResponse,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  User,
} from "../types/auth.types";
import { apiClient } from "./axios";

/** POST /auth/login */
export async function loginApi(dto: LoginDto): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/login", dto);
  return response.data;
}

/** POST /auth/register */
export async function registerApi(dto: RegisterDto): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>("/auth/register", dto);
  return response.data;
}

/** GET /users/me */
export async function getProfile(): Promise<User> {
  const response = await apiClient.get<User>("/users/me");
  return response.data;
}

/** POST /auth/forgot-password */
export async function forgotPasswordApi(
  dto: ForgotPasswordDto,
): Promise<{ message: string }> {
  const response = await apiClient.post<{ message: string }>(
    "/auth/forgot-password",
    dto,
  );
  return response.data;
}

/** POST /auth/reset-password */
export async function resetPasswordApi(
  dto: ResetPasswordDto,
): Promise<{ message: string }> {
  const response = await apiClient.post<{ message: string }>(
    "/auth/reset-password",
    dto,
  );
  return response.data;
}
