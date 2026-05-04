// Статические данные ПВЗ — зеркало web `apps/web/client/shared/pickup-points/pickup-points.data.ts`.
// Структура платформо-независима и используется в mobile Checkout.

export interface PickupPoint {
  id: string;
  name: string;
  city: string;
  addressText: string;
  lat: number;
  lng: number;
  hours: string;
}

export const PICKUP_POINTS: PickupPoint[] = [
  {
    id: 'kzn-1',
    name: 'ТЦ Кольцо',
    city: 'Казань',
    addressText: 'ул. Петербургская, д. 1, ТЦ «Кольцо», пункт выдачи',
    lat: 55.7887,
    lng: 49.1221,
    hours: '10:00 – 22:00',
  },
  {
    id: 'kzn-2',
    name: 'Спартак',
    city: 'Казань',
    addressText: 'пр. Ямашева, д. 46, ТЦ «Спартак», пункт выдачи',
    lat: 55.8007,
    lng: 49.1734,
    hours: '09:00 – 21:00',
  },
  {
    id: 'kzn-3',
    name: 'Мега',
    city: 'Казань',
    addressText: 'ул. Сахарова, д. 18, ТЦ «Мега», пункт выдачи',
    lat: 55.7598,
    lng: 49.0945,
    hours: '10:00 – 22:00',
  },
  {
    id: 'kzn-4',
    name: 'Кремль',
    city: 'Казань',
    addressText: 'ул. Кремлёвская, д. 2, рядом с Казанским Кремлём, пункт выдачи',
    lat: 55.7981,
    lng: 49.1064,
    hours: '09:00 – 20:00',
  },
  {
    id: 'kzn-5',
    name: 'Дербышки',
    city: 'Казань',
    addressText: 'ул. Советская, д. 17 (пос. Дербышки), пункт выдачи',
    lat: 55.8379,
    lng: 49.2011,
    hours: '09:00 – 20:00',
  },
  {
    id: 'kzn-6',
    name: 'Азино',
    city: 'Казань',
    addressText: 'пр. Победы, д. 54, ТЦ «Азино», пункт выдачи',
    lat: 55.7607,
    lng: 49.1826,
    hours: '10:00 – 21:00',
  },
];

export const KAZAN_REGION = {
  latitude: 55.7963,
  longitude: 49.1088,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};
