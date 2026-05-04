// ─── Axios-клиент с JWT-перехватчиком ────────────────────────────────────────
//
// ВАЖНО: Этот файл — единственный источник HTTP-запросов в приложении.
// Никогда не импортируй axios или fetch напрямую в компонентах.
// Вся бизнес-логика должна проходить через хуки → api-функции → этот клиент.

import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10_000, // 10 сек
});

// ── Request Interceptor: прикрепляем JWT-токен ────────────────────────────────
apiClient.interceptors.request.use(
  (config) => {
    // Читаем токен из localStorage напрямую, чтобы избежать циклической
    // зависимости: axios.ts → auth.store.ts → axios.ts
    const raw = localStorage.getItem("auth-storage");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { state?: { accessToken?: string } };
        const token = parsed?.state?.accessToken;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Невалидный JSON — пропускаем
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response Interceptor: обработка 401 Unauthorized ─────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // Токен истёк или невалиден — чистим localStorage
      localStorage.removeItem("auth-storage");
      // Перенаправляем на страницу входа только если не мы сами на /login
      if (
        typeof window !== "undefined" &&
        !window.location.pathname.includes("/login")
      ) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);
