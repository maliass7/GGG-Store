import { useEffect, useRef } from "react";
import { useAuthStore } from "../shared/store/auth.store";
import { useFavoritesStore, syncFavoritesWithServer } from "../shared/store/favorites.store";

export function useHydrateFavorites() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasFavoritesHydrated = useFavoritesStore((s) => s.hasHydrated);

  const lastTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasFavoritesHydrated) return;
    
    if (!accessToken) {
      lastTokenRef.current = null;
      return;
    }
    
    if (lastTokenRef.current === accessToken) return;
    lastTokenRef.current = accessToken;

    void syncFavoritesWithServer();
  }, [accessToken, hasFavoritesHydrated]);
}
