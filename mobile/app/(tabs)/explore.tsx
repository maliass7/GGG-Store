// ─── DEPRECATED: explore-экран из Expo template ──────────────────────────────
// В реальном UI приложения не используется. Любой deep-link на /explore
// перебрасываем на корень, который уже знает, куда вести (login/home).

import { Redirect } from "expo-router";

export default function TabsExploreRedirect() {
  return <Redirect href="/" />;
}
