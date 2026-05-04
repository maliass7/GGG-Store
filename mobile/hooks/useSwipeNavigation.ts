import { useRef } from 'react';
import { PanResponder, GestureResponderHandlers } from 'react-native';
import { useRouter } from 'expo-router';

/**
 * Порядок экранов нижней навигации.
 * Свайп влево → следующий экран, свайп вправо → предыдущий.
 */
const TAB_ROUTES = ['/home', '/catalog', '/cart', '/favorites', '/profile'] as const;

/**
 * useSwipeNavigation — хук для горизонтальной свайп-навигации между основными экранами.
 *
 * @param currentRoute — текущий маршрут (например '/home')
 * @returns panHandlers — объект для передачи в View: <View {...panHandlers}>
 */
export function useSwipeNavigation(currentRoute: string): GestureResponderHandlers {
  const router = useRouter();
  const startX = useRef(0);

  const panResponder = useRef(
    PanResponder.create({
      // Не перехватываем вертикальные жесты (скролл)
      onMoveShouldSetPanResponder: (_, gestureState) => {
        const { dx, dy } = gestureState;
        // Активируем только если горизонтальное смещение > 20 и преобладает над вертикальным
        return Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy) * 1.5;
      },
      onMoveShouldSetPanResponderCapture: () => false,
      onPanResponderGrant: (_, gestureState) => {
        startX.current = gestureState.x0;
      },
      onPanResponderRelease: (_, gestureState) => {
        const { dx } = gestureState;
        const SWIPE_THRESHOLD = 80;

        if (Math.abs(dx) < SWIPE_THRESHOLD) return;

        const currentIndex = TAB_ROUTES.indexOf(currentRoute as any);
        if (currentIndex === -1) return;

        if (dx < -SWIPE_THRESHOLD && currentIndex < TAB_ROUTES.length - 1) {
          // Свайп влево → следующий экран
          router.push(TAB_ROUTES[currentIndex + 1] as any);
        } else if (dx > SWIPE_THRESHOLD && currentIndex > 0) {
          // Свайп вправо → предыдущий экран
          router.push(TAB_ROUTES[currentIndex - 1] as any);
        }
      },
    })
  ).current;

  return panResponder.panHandlers;
}
