import React from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  Platform,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import CartTabItem from '@/components/CartTabItem';

const COLORS = {
  bgMain: '#f8f8fa',
  primary: '#0d1bc2',
  textMain: '#000000',
  textSub: '#555555',
  purple: '#8b00ff', // Фиолетовый для дат
  green: '#109800',  // Зеленый для галочки
  navInactive: '#a0a0a0',
  navActive: '#2f45c5',
};

// Компонент нижней навигации
const TabBarItem = ({ iconName, label, isActive, onPress }: any) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <Ionicons name={iconName} size={24} color={isActive ? COLORS.navActive : COLORS.navInactive} />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{label}</Text>
  </TouchableOpacity>
);

export default function SuccessScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} bounces={false}>
      <View style={styles.container}>
        
        <Text style={styles.title}>Заказ оформлен!</Text>

        {/* Иллюстрация */}
        <View style={styles.illustrationContainer}>
          {/* Тень */}
          <View style={styles.shadow} />
          
          {/* Телефон (корпус) */}
          <View style={styles.phoneBody}>
            {/* Экран телефона */}
            <View style={styles.phoneScreen}>
              {/* Лицо на телефоне */}
              <View style={styles.face}>
                <View style={styles.eyeRow}>
                  <View style={styles.eyeBlock}>
                    <View style={styles.browLeft} />
                    <View style={styles.eyeDot} />
                  </View>
                  <View style={styles.eyeBlock}>
                    <View style={styles.browRight} />
                    <View style={styles.eyeWink} />
                  </View>
                </View>
                <View style={styles.smile} />
              </View>
            </View>
            <View style={styles.phoneSpeaker} />
          </View>

          {/* Зеленая галочка */}
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={64} color="#fff" />
          </View>
        </View>

        {/* Детали доставки */}
        <View style={styles.detailsContainer}>
          <Text style={styles.detailRow}>
            <Text style={styles.detailLabel}>Доставка ожидается: </Text>
            <Text style={styles.detailValue}>24.09 - 30.09</Text>
          </Text>
          <Text style={styles.detailRow}>
            <Text style={styles.detailLabel}>Время доставки: </Text>
            <Text style={styles.detailValue}>13:00 - 16:00</Text>
          </Text>
        </View>

        <Text style={styles.courierInfo}>
          Курьер позвонит вам за <Text style={{ fontWeight: 'bold' }}>час</Text> до доставки
        </Text>

        <TouchableOpacity style={styles.catalogButton} onPress={() => router.push('/home')}>
          <Text style={styles.catalogButtonText}>Перейти в каталог</Text>
        </TouchableOpacity>

      </View>
      </ScrollView>

      {/* Нижняя навигация */}
      <View style={styles.tabBar}>
        <TabBarItem iconName="home-outline" label="Главная" onPress={() => router.push('/home')} />
        <TabBarItem iconName="list-outline" label="Каталог" onPress={() => router.push('/catalog')} />
        <CartTabItem onPress={() => router.push('/cart')} />
        <TabBarItem iconName="heart-outline" label="Избранное" onPress={() => router.push('/favorites')} />
        <TabBarItem iconName="person-outline" label="Профиль" onPress={() => router.push('/profile')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgMain,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textMain,
    marginBottom: 40,
  },
  illustrationContainer: {
    width: 200,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
    position: 'relative',
  },
  shadow: {
    position: 'absolute',
    bottom: 0,
    width: 160,
    height: 50,
    backgroundColor: '#c4c4c4',
    borderRadius: 80,
    transform: [{ scaleY: 0.5 }],
  },
  phoneBody: {
    position: 'absolute',
    bottom: 25,
    width: 90,
    height: 160,
    backgroundColor: '#333333',
    borderRadius: 8,
    padding: 4,
    paddingTop: 16,
    paddingBottom: 20,
    alignItems: 'center',
    zIndex: 2,
  },
  phoneScreen: {
    flex: 1,
    width: '100%',
    backgroundColor: '#f5f5f5',
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneSpeaker: {
    position: 'absolute',
    top: 6,
    width: 24,
    height: 4,
    backgroundColor: '#ffffff',
    borderRadius: 2,
  },
  face: {
    width: '100%',
    alignItems: 'center',
    marginTop: -10,
  },
  eyeRow: {
    flexDirection: 'row',
    width: 50,
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  eyeBlock: {
    alignItems: 'center',
    width: 20,
  },
  browLeft: {
    width: 14,
    height: 2,
    backgroundColor: '#000',
    borderRadius: 2,
    marginBottom: 4,
    transform: [{ rotate: '-10deg' }],
  },
  browRight: {
    width: 14,
    height: 2,
    backgroundColor: '#000',
    borderRadius: 2,
    marginBottom: 4,
    transform: [{ rotate: '15deg' }, { translateY: 2 }],
  },
  eyeDot: {
    width: 10,
    height: 10,
    backgroundColor: '#000',
    borderRadius: 5,
  },
  eyeWink: {
    width: 12,
    height: 4,
    borderBottomWidth: 2,
    borderColor: '#000',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    marginTop: 3,
  },
  smile: {
    width: 20,
    height: 12,
    borderBottomWidth: 2,
    borderRightWidth: 1,
    borderColor: '#000',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 10,
    transform: [{ rotate: '10deg' }],
    marginTop: 4,
    marginLeft: 6,
  },
  checkCircle: {
    position: 'absolute',
    top: 10,
    left: -10,
    width: 90,
    height: 90,
    backgroundColor: COLORS.green,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  detailsContainer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
    gap: 8,
  },
  detailRow: {
    fontSize: 16,
    textAlign: 'center',
  },
  detailLabel: {
    color: COLORS.textMain,
  },
  detailValue: {
    color: COLORS.purple,
    fontWeight: '500',
  },
  courierInfo: {
    fontSize: 14,
    color: COLORS.textSub,
    marginBottom: 40,
    textAlign: 'center',
  },
  catalogButton: {
    backgroundColor: COLORS.primary,
    width: '100%',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catalogButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    height: 80,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navLabel: {
    fontSize: 10,
    color: COLORS.navInactive,
    marginTop: 4,
  },
  navLabelActive: {
    color: COLORS.navActive,
    fontWeight: '600',
  },
});
