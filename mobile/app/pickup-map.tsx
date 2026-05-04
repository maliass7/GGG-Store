import React from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  ImageBackground,
  SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const COLORS = {
  bgMain: '#f4f5f9',
  bgCard: '#ffffff',
  primary: '#0d1bc2',
  textMain: '#000000',
  purpleText: '#6b21a8',
  mapMarkerBg: '#1e1b4b', // Dark blue marker
  mapMarkerActiveBg: '#6d28d9', // Purple marker
};

export default function PickupMapScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={28} color={COLORS.textMain} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Выбор пункта выдачи</Text>
      </View>

      {/* Map mockup */}
      <View style={styles.mapContainer}>
        {/* Placeholder for actual map. Using a light grey bg to simulate map area */}
        <View style={styles.mapMockup}>
          {/* Mock Map Grid / Lines */}
          <View style={[styles.mapLine, { top: '20%', width: '100%', height: 4 }]} />
          <View style={[styles.mapLine, { top: '50%', width: '100%', height: 6 }]} />
          <View style={[styles.mapLine, { left: '30%', width: 4, height: '100%' }]} />
          <View style={[styles.mapLine, { left: '70%', width: 5, height: '100%' }]} />

          {/* Markers */}
          <View style={[styles.marker, { top: '30%', left: '15%' }]}>
            <Ionicons name="location" size={40} color={COLORS.mapMarkerBg} />
          </View>
          <View style={[styles.marker, { top: '20%', left: '50%' }]}>
            <Ionicons name="location" size={40} color={COLORS.mapMarkerBg} />
          </View>
          <View style={[styles.marker, { top: '25%', left: '70%' }]}>
            <Ionicons name="location" size={40} color={COLORS.mapMarkerBg} />
          </View>
          <View style={[styles.marker, { top: '55%', left: '85%' }]}>
            <Ionicons name="location" size={40} color={COLORS.mapMarkerBg} />
          </View>

          {/* Active Marker */}
          <View style={[styles.marker, { top: '40%', left: '35%' }]}>
            <Ionicons name="location" size={60} color={COLORS.mapMarkerActiveBg} style={styles.activeMarkerIcon} />
            {/* Tooltip */}
            <View style={styles.tooltip}>
              <Text style={styles.tooltipText}>Невский проспект, 21</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Bottom Info Sheet */}
      <View style={styles.infoSheet}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Пункт выдачи:</Text>
          <Text style={styles.infoValue}>г. Санкт-Петербург, Невский пр., 21</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Время работы:</Text>
          <Text style={styles.infoValue}>пн-вс 10:00 - 22:00</Text>
        </View>

        <TouchableOpacity style={styles.selectBtn} onPress={() => router.back()}>
          <Text style={styles.selectBtnText}>Выбрать</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgMain,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: COLORS.bgMain,
  },
  backBtn: {
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    color: COLORS.textMain,
    fontWeight: '500',
  },
  mapContainer: {
    flex: 1,
    backgroundColor: '#e5e5e5', // Map background color fallback
  },
  mapMockup: {
    flex: 1,
    backgroundColor: '#e3e8cd', // A Google Maps-ish light land color
    position: 'relative',
    overflow: 'hidden',
  },
  mapLine: {
    position: 'absolute',
    backgroundColor: '#ffffff', // Roads
  },
  marker: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeMarkerIcon: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  tooltip: {
    position: 'absolute',
    left: 45,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    minWidth: 160,
  },
  tooltipText: {
    fontSize: 12,
    color: COLORS.textMain,
    fontWeight: '500',
  },
  infoSheet: {
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 24,
    paddingVertical: 32,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  infoRow: {
    marginBottom: 20,
  },
  infoLabel: {
    fontSize: 16,
    color: COLORS.purpleText,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: COLORS.textMain,
  },
  selectBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  selectBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
