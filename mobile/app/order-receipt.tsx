import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  Platform,
  ScrollView,
  TextInput
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import CartTabItem from '@/components/CartTabItem';
import GGGLogo from '../components/GGGLogo';

const COLORS = {
  bgMain: '#f4f5f9', // Light gray background
  bgCard: '#ffffff',
  primary: '#0d1bc2',
  textMain: '#000000',
  textSub: '#888888',
  purpleLogo: '#2f00d2', // Used for GGG logo gradient simulation
  purpleLogoAlt: '#6b21a8',
  codeBox: '#dcdcdc', // Big gray box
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

export default function OrderReceiptScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} bounces={false}>
      <View style={styles.container}>
        
        {/* Logo and Search Bar Section */}
        <View style={styles.topSection}>
          <GGGLogo scale={2} />

          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color={COLORS.textMain} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Поиск"
              placeholderTextColor="#555"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => {
                if (searchQuery.trim()) {
                  router.push({ pathname: '/catalog', params: { q: searchQuery.trim() } } as any);
                }
              }}
              returnKeyType="search"
            />
          </View>
        </View>

        {/* Content Section */}
        <View style={styles.contentSection}>
          <Text style={styles.breadcrumbs}>Профиль / Покупки / Получение заказа</Text>

          <View style={styles.titleRow}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={28} color={COLORS.textMain} />
            </TouchableOpacity>
            <Text style={styles.title}>Получение заказа</Text>
          </View>

          <View style={styles.codeBox}>
            <Text style={styles.codeText}>1GWE3W0Q1P</Text>
          </View>
        </View>

      </View>
      </ScrollView>

      {/* Нижняя навигация */}
      <View style={styles.tabBar}>
        <TabBarItem iconName="home-outline" label="Главная" onPress={() => router.push('/home')} />
        <TabBarItem iconName="list-outline" label="Каталог" onPress={() => router.push('/catalog')} />
        <CartTabItem onPress={() => router.push('/cart')} />
        <TabBarItem iconName="heart-outline" label="Избранное" onPress={() => router.push('/favorites')} />
        {/* Делаем вкладку "Профиль" активной */}
        <TabBarItem iconName="person" label="Профиль" isActive={true} onPress={() => router.push('/profile')} />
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
  },
  topSection: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 24,
    alignItems: 'center',
    backgroundColor: COLORS.bgMain,
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e5e5e5',
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.textMain,
    padding: 0,
  },
  searchText: {
    fontSize: 16,
    color: '#555',
  },
  contentSection: {
    flex: 1,
    backgroundColor: '#ffffff', // Lower section seems slightly lighter or white
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  breadcrumbs: {
    fontSize: 12,
    color: COLORS.textSub,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 40,
  },
  backBtn: {
    marginRight: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '400',
    color: COLORS.textMain,
  },
  codeBox: {
    backgroundColor: COLORS.codeBox,
    borderRadius: 24,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: {
    fontSize: 32,
    fontWeight: '400',
    color: COLORS.textMain,
    letterSpacing: 2,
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
