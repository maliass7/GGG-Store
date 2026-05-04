/**
 * Глобальное хранилище избранного (аналогично cartStore).
 */

export type FavoriteItem = {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  image: string;
};

type Listener = () => void;

const listeners: Set<Listener> = new Set();
let items: FavoriteItem[] = [
  { id: '1', name: 'Смартфон Apple iPhone 14 128GB', price: 84999, oldPrice: 87999, image: 'https://via.placeholder.com/150/ffffff/000000?text=iPhone+14' },
  { id: '2', name: 'Смартфон Apple iPhone 13 128GB', price: 151999, image: 'https://via.placeholder.com/150/f4f4f4/000000?text=iPhone+13' },
  { id: '3', name: 'Смартфон Apple iPhone 12 64GB', price: 42980, image: 'https://via.placeholder.com/150/d3dbff/000000?text=iPhone+12' },
];

function notify() {
  listeners.forEach((fn) => fn());
}

export const favoritesStore = {
  getItems(): FavoriteItem[] {
    return items;
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  has(id: string): boolean {
    return items.some((i) => i.id === id);
  },

  toggle(item: FavoriteItem) {
    if (items.some((i) => i.id === item.id)) {
      items = items.filter((i) => i.id !== item.id);
    } else {
      items = [...items, item];
    }
    notify();
  },

  remove(id: string) {
    items = items.filter((i) => i.id !== id);
    notify();
  },

  setItems(newItems: FavoriteItem[]) {
    items = newItems;
    notify();
  },
};
