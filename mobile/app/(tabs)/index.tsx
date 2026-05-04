// ─── DEPRECATED: бывшая фейковая форма логина из Expo template ───────────────
//
// Этот файл был стартовым из-за `unstable_settings.anchor = '(tabs)'`. Он
// делал router.replace('/home') БЕЗ реального логина (без useAuth), из-за чего
// SecureStore оставался пустым и Профиль/Корзина считали юзера гостем.
//
// Стартовая точка теперь — `app/index.tsx`. Здесь оставляем только редирект,
// чтобы случайные deep-link'и в (tabs) не возвращали старый UI.

import { Redirect } from "expo-router";

export default function TabsIndexRedirect() {
  return <Redirect href="/" />;
}
