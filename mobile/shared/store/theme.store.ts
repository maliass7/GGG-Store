// ─── Zustand: тема оформления (mobile) ───────────────────────────────────────
//
// Источник истины для Dark Mode на мобилке. Хранит пользовательский выбор
// (`light` | `dark` | `system`) в AsyncStorage и отдаёт эффективную тему
// наружу через selector `useResolvedTheme()`.
//
// Почему отдельный стор, а не expo `useColorScheme`?
//   • Нужно переключать тему изнутри приложения (кнопкой в Настройках),
//     `useColorScheme` только читает системную.
//   • Выбор должен сохраняться между запусками.
//   • Paritет с web `@/hooks/useTheme` — там тоже три значения + persistence.

import { Appearance } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStorage } from "../storage/async-storage";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: "light",
      setMode: (mode) => set({ mode }),
      toggle: () => {
        const cur = get().mode;
        // light ↔ dark (system остаётся доступным только через setMode вручную)
        const next: ThemeMode = cur === "dark" ? "light" : "dark";
        set({ mode: next });
      },
    }),
    {
      name: "theme-storage",
      storage: createJSONStorage(() => asyncStorage),
    },
  ),
);

/**
 * Возвращает эффективную тему с учётом `system`.
 * Используйте как хук: `const theme = useResolvedTheme();`
 */
export function useResolvedTheme(): ResolvedTheme {
  const mode = useThemeStore((s) => s.mode);
  if (mode === "system") {
    const sys = Appearance.getColorScheme();
    return sys === "dark" ? "dark" : "light";
  }
  return mode;
}

// ─── Палитра light/dark ───────────────────────────────────────────────────────
// Используется экранами, которые должны реагировать на смену темы. Цвета
// подобраны под те же токены, что и Tailwind-классы web (`dark:bg-zinc-900`,
// `dark:text-white`, …) — чтобы визуал 1:1.
export type ThemePalette = {
  bgScreen: string;
  bgCard: string;
  bgSurface: string;
  bgElevated: string;
  border: string;
  borderStrong: string;
  textMain: string;
  textSub: string;
  textSubtle: string;
  modalScrim: string;
  tabBarBg: string;
  tabBarBorder: string;
  accent: string;
  accentSoft: string;
  danger: string;
};

export const THEME_PALETTE: Record<ResolvedTheme, ThemePalette> = {
  light: {
    bgScreen: "#ffffff",
    bgCard: "#f9f9f9",
    bgSurface: "#ffffff",
    bgElevated: "#f4f5f9",
    border: "#f0f0f0",
    borderStrong: "#e5e5e5",
    textMain: "#111827",
    textSub: "#6b7280",
    textSubtle: "#9ca3af",
    modalScrim: "rgba(0,0,0,0.4)",
    tabBarBg: "#f8f8f8",
    tabBarBorder: "#e0e0e0",
    accent: "#7c3aed",
    accentSoft: "#ede9fe",
    danger: "#dc2626",
  },
  dark: {
    bgScreen: "#0b0b0f",
    bgCard: "#18181b", // zinc-900
    bgSurface: "#09090b", // zinc-950
    bgElevated: "#111113",
    border: "#27272a", // zinc-800
    borderStrong: "#3f3f46", // zinc-700
    textMain: "#fafafa",
    textSub: "#a1a1aa", // zinc-400
    textSubtle: "#71717a",
    modalScrim: "rgba(0,0,0,0.6)",
    tabBarBg: "#09090b",
    tabBarBorder: "#27272a",
    accent: "#8b5cf6",
    accentSoft: "rgba(139,92,246,0.18)",
    danger: "#ef4444",
  },
};

export function usePalette(): ThemePalette {
  const theme = useResolvedTheme();
  return THEME_PALETTE[theme];
}
