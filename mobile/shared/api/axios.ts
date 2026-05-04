// ─── Axios-клиент с JWT-перехватчиком (mobile) ───────────────────────────────
//
// Единственный источник HTTP-запросов в приложении. baseURL берётся из
// EXPO_PUBLIC_API_URL (.env). Токен подставляется из Zustand-стора, который
// гидратируется из expo-secure-store при старте приложения.
//
// Никакой web-специфики (localStorage / window) — всё через React Native API.

import axios from "axios";
import { router } from "expo-router";
import { useAuthStore } from "../store/auth.store";

const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15_000,
});

// ── Request: прикрепляем JWT ────────────────────────────────────────────────
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response: 401 → чистим стор и кидаем на /login ──────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      useAuthStore.getState().logout();
      // Не прыгаем на login если уже там
      try {
        router.replace("/login");
      } catch {
        // router может быть недоступен на самом старте — игнорируем
      }
    }
    return Promise.reject(error);
  },
);
