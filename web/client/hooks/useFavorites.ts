import { useFavoritesStore, type FavoriteItem } from "../shared/store/favorites.store";

export function useFavorites() {
  const store = useFavoritesStore();

  return {
    items: store.items,
    toggleFavorite: store.toggleFavorite,
    removeFavorite: store.removeFavorite,
    clearFavorites: store.clearFavorites,
    isFavorite: (productId: number) => store.items.some((i) => i.id === productId),
  };
}
