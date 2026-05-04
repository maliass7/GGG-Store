/**
 * Бизнес-логика выбора ПВЗ.
 *
 * Хук платформо-независим: не использует браузерные API, DOM или React Native специфику.
 * Возвращает только примитивные значения и коллбэки — его можно использовать
 * как в веб-компонентах (react-leaflet), так и в React Native (MapView).
 */

import { useState, useCallback } from "react";
import { PickupPoint, PICKUP_POINTS } from "./pickup-points.data";

export interface UsePickupPointsReturn {
  /** Полный список доступных ПВЗ */
  points: PickupPoint[];
  /** Текущий выбранный ПВЗ */
  selectedPoint: PickupPoint | null;
  /** Выбрать ПВЗ по ID */
  selectPoint: (id: string) => void;
  /** Сбросить выбор */
  clearSelection: () => void;
  /** Готовая строка адреса для подстановки в форму */
  selectedAddress: string | null;
}

export function usePickupPoints(): UsePickupPointsReturn {
  const [selectedPoint, setSelectedPoint] = useState<PickupPoint | null>(null);

  const selectPoint = useCallback((id: string) => {
    const found = PICKUP_POINTS.find((p) => p.id === id) ?? null;
    setSelectedPoint(found);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedPoint(null);
  }, []);

  return {
    points: PICKUP_POINTS,
    selectedPoint,
    selectPoint,
    clearSelection,
    selectedAddress: selectedPoint?.addressText ?? null,
  };
}
