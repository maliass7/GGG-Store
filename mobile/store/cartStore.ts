/**
 * Простое глобальное хранилище корзины (без Redux/Zustand).
 * Хранит список товаров в памяти и уведомляет подписчиков об изменениях.
 */

export type CartItem = {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  image: string;
  quantity: number;
  selected: boolean;
};

type Listener = () => void;

const listeners: Set<Listener> = new Set();
let cartItems: CartItem[] = [
  { id: '1', name: 'Смартфон Apple iPhone 14 128GB', price: 84999, oldPrice: 87999, quantity: 1, selected: true, image: 'https://via.placeholder.com/150/ffffff/000000?text=iPhone+14' },
  { id: '2', name: 'Смартфон Apple iPhone 13 128GB', price: 75999, quantity: 2, selected: true, image: 'https://via.placeholder.com/150/f4f4f4/000000?text=iPhone+13' },
  { id: '3', name: 'Смартфон Apple iPhone 12 64GB', price: 42980, quantity: 1, selected: true, image: 'https://via.placeholder.com/150/d3dbff/000000?text=iPhone+12' },
];

function notify() {
  listeners.forEach((fn) => fn());
}

export const cartStore = {
  getItems(): CartItem[] {
    return cartItems;
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  addItem(item: Omit<CartItem, 'quantity' | 'selected'>) {
    const existing = cartItems.find((c) => c.id === item.id);
    if (existing) {
      cartItems = cartItems.map((c) =>
        c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
      );
    } else {
      cartItems = [...cartItems, { ...item, quantity: 1, selected: true }];
    }
    notify();
  },

  setItems(items: CartItem[]) {
    cartItems = items;
    notify();
  },
};
