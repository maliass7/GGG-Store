import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import 'react-native-reanimated';

import { useHydrateUserData } from '@/hooks/useHydrateUserData';
import { useResolvedTheme, usePalette } from '@/shared/store/theme.store';
import { bootstrapI18n } from '@/shared/config/i18n/i18n';

// Инициализируем i18next до первого рендера: Zustand-стор уже синхронен,
// так что i18n получит правильный язык сразу, без мерцания.
bootstrapI18n();

// Стартовый экран приложения — `app/index.tsx` (безусловный redirect на /home).
// Поведение 1-в-1 как на веб-сайте: каталог открыт всем, а auth-guard'ы стоят
// локально в cart/profile/checkout. Группа (tabs) оставлена как Redirect-stub для
// старых deep-link'ов.
export const unstable_settings = {
  anchor: "index",
};

/**
 * Без-UI компонент — живёт в корне дерева под QueryClientProvider и дёргает
 * /cart + /favorites с сервера при появлении токена. Без этого пользователь видел
 * пустые сторы, хотя на вебе в аккаунте уже были товары.
 */
function UserDataHydrator() {
  useHydrateUserData();
  return null;
}

// Внутренний компонент — сидит ВНУТРИ ThemeProvider, чтобы можно было
// безопасно вызывать хуки, использующие resolved theme (usePalette).
// Нужно для применения palette-aware screenOptions к Stack.
function ThemedStack() {
  const palette = usePalette();
  const theme = useResolvedTheme();

  return (
    // Корневой View c фоном palette.bgScreen закрывает "просветы" между
    // системными барами и контентом — без него на Android в тёмной теме
    // сквозь статус-бар виден белый пиксель из дефолта RN.
    <View style={{ flex: 1, backgroundColor: palette.bgScreen }}>
      <Stack
        screenOptions={{
          headerShown: false,
          // Даже когда headerShown=false, эти опции применятся к тем
          // экранам, которые локально включат header (например "modal").
          headerStyle: { backgroundColor: palette.bgCard },
          headerTintColor: palette.textMain,
          headerTitleStyle: { color: palette.textMain },
          contentStyle: { backgroundColor: palette.bgScreen },
        }}
      >
        {/* Стартовый auth-aware redirect */}
        <Stack.Screen name="index" />

        {/* Основные экраны приложения */}
        <Stack.Screen name="home" />
        <Stack.Screen name="catalog" />
        <Stack.Screen name="cart" />
        <Stack.Screen name="favorites" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="order-history" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="help" />

        {/* Auth */}
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />

        {/* Legacy / system */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="modal" options={{ presentation: "modal", title: "Modal", headerShown: true }} />
      </Stack>
      {/* backgroundColor на StatusBar критичен на Android — без него
          при тёмной теме системная шапка остаётся белой. */}
      <StatusBar
        style={theme === 'dark' ? 'light' : 'dark'}
        backgroundColor={palette.bgScreen}
      />
    </View>
  );
}

export default function RootLayout() {
  const theme = useResolvedTheme();

  // Один инстанс QueryClient на весь lifetime приложения.
  // useState гарантирует, что Fast Refresh не пересоздаёт его на каждом ре-рендере.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 60_000 },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={theme === 'dark' ? DarkTheme : DefaultTheme}>
        <UserDataHydrator />
        <ThemedStack />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
