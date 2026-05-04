// ─── AddressModal ────────────────────────────────────────────────────────────
// Список сохранённых адресов пользователя + форма добавления нового (курьер).
// Пункты выдачи пока не добавляем — на мобилке нет PickupMap из web-версии.

import React from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';

import { ModalShell } from './ModalShell';
import { KAZAN_REGION } from '@/shared/pickup-points/pickup-points.data';
import type { ThemePalette } from '@/shared/store/theme.store';
import type { SavedAddress } from '@/shared/types/auth.types';

export type ModalView = 'list' | 'add';

export type AddressForm = {
  city: string;
  street: string;
  house: string;
  apartment: string;
  isDefault: boolean;
};

export const AddressModal = ({
  palette,
  onClose,
  view,
  setView,
  addresses,
  form,
  setForm,
  onCreate,
  onDelete,
  onSetDefault,
  isCreating,
  isDeletingId,
}: {
  palette: ThemePalette;
  onClose: () => void;
  view: ModalView;
  setView: (v: ModalView) => void;
  addresses: SavedAddress[];
  form: AddressForm;
  setForm: React.Dispatch<React.SetStateAction<AddressForm>>;
  onCreate: () => void;
  onDelete: (id: number) => void;
  onSetDefault: (id: number) => void;
  isCreating: boolean;
  isDeletingId: number | null;
}) => {
  const [mapPoint, setMapPoint] = React.useState({
    latitude: KAZAN_REGION.latitude,
    longitude: KAZAN_REGION.longitude,
  });

  return (
    <ModalShell
      palette={palette}
      onClose={onClose}
      title={view === 'list' ? 'Адрес доставки' : 'Новый адрес'}
      onBack={view === 'add' ? () => setView('list') : undefined}
    >
      {view === 'list' ? (
        <>
          {addresses.length > 0 ? (
            addresses.map((addr) => (
              <View
                key={addr.id}
                style={[
                  styles.listItem,
                  { backgroundColor: palette.bgCard, borderColor: palette.border },
                ]}
              >
                <View
                  style={[styles.icon, { backgroundColor: palette.accentSoft }]}
                >
                  <Ionicons name="location" size={18} color={palette.accent} />
                </View>
                <View style={styles.listItemText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text
                      style={[styles.listItemTitle, { color: palette.textMain }]}
                      numberOfLines={1}
                    >
                      {addr.city}
                    </Text>
                    {addr.isDefault ? (
                      <Text
                        style={[
                          styles.badge,
                          {
                            color: '#16a34a',
                            backgroundColor: 'rgba(34,197,94,0.12)',
                          },
                        ]}
                      >
                        Основной
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[styles.listItemSub, { color: palette.textSub }]}
                    numberOfLines={2}
                  >
                    {addr.addressText}
                  </Text>
                </View>
                <View style={styles.actions}>
                  {!addr.isDefault ? (
                    <TouchableOpacity
                      onPress={() => onSetDefault(addr.id)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={styles.actionBtn}
                    >
                      <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                        Основной
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => onDelete(addr.id)}
                    disabled={isDeletingId === addr.id}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    style={styles.actionBtn}
                  >
                    {isDeletingId === addr.id ? (
                      <ActivityIndicator size="small" color={palette.danger} />
                    ) : (
                      <Ionicons name="trash-outline" size={18} color={palette.danger} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyWrap}>
              <Ionicons name="location-outline" size={48} color={palette.border} />
              <Text style={[styles.emptyTitle, { color: palette.textMain }]}>
                Адресов пока нет
              </Text>
              <Text style={[styles.emptySub, { color: palette.textSub }]}>
                Добавьте адрес, чтобы быстрее оформлять заказы.
              </Text>
            </View>
          )}
          <TouchableOpacity
            style={[
              styles.addBtn,
              { backgroundColor: palette.accentSoft, borderColor: palette.accent },
            ]}
            onPress={() => setView('add')}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={18} color={palette.accent} />
            <Text style={{ color: palette.accent, fontWeight: '600', fontSize: 14 }}>
              Добавить адрес
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={{ height: 150, borderRadius: 12, overflow: 'hidden', marginBottom: 10, borderWidth: 1, borderColor: palette.border }}>
            <MapView
              style={{ flex: 1 }}
              initialRegion={KAZAN_REGION}
              onPress={async (e) => {
                const { latitude, longitude } = e.nativeEvent.coordinate;
                setMapPoint({ latitude, longitude });
                try {
                  const { status } = await Location.requestForegroundPermissionsAsync();
                  if (status !== 'granted') {
                    Alert.alert(
                      'Нет доступа к геолокации',
                      'Разрешите доступ к геолокации в настройках, чтобы автоматически определять адрес.',
                    );
                    return;
                  }
                  const geo = await Location.reverseGeocodeAsync({ latitude, longitude });
                  if (geo && geo.length > 0) {
                    const place = geo[0];
                    setForm(prev => ({
                      ...prev,
                      city: place.city || place.subregion || place.region || prev.city,
                      street: place.street || prev.street,
                      house: place.streetNumber || place.name || prev.house,
                    }));
                  }
                } catch (err) {
                  console.error(err);
                }
              }}
            >
              <Marker coordinate={mapPoint} />
            </MapView>
          </View>
          <TextInput
            placeholder="Город"
            placeholderTextColor={palette.textSubtle}
            value={form.city}
            onChangeText={(v) => setForm((p) => ({ ...p, city: v }))}
            style={[
              styles.input,
              {
                color: palette.textMain,
                borderColor: palette.border,
                backgroundColor: palette.bgCard,
              },
            ]}
          />
          <TextInput
            placeholder="Улица"
            placeholderTextColor={palette.textSubtle}
            value={form.street}
            onChangeText={(v) => setForm((p) => ({ ...p, street: v }))}
            style={[
              styles.input,
              {
                color: palette.textMain,
                borderColor: palette.border,
                backgroundColor: palette.bgCard,
              },
            ]}
          />
          <View style={styles.row2}>
            <TextInput
              placeholder="Дом"
              placeholderTextColor={palette.textSubtle}
              value={form.house}
              onChangeText={(v) => setForm((p) => ({ ...p, house: v }))}
              style={[
                styles.input,
                {
                  flex: 1,
                  color: palette.textMain,
                  borderColor: palette.border,
                  backgroundColor: palette.bgCard,
                },
              ]}
            />
            <TextInput
              placeholder="Квартира"
              placeholderTextColor={palette.textSubtle}
              value={form.apartment}
              onChangeText={(v) => setForm((p) => ({ ...p, apartment: v }))}
              keyboardType="number-pad"
              style={[
                styles.input,
                {
                  flex: 1,
                  color: palette.textMain,
                  borderColor: palette.border,
                  backgroundColor: palette.bgCard,
                },
              ]}
            />
          </View>
          <View style={styles.defaultRow}>
            <Text style={{ color: palette.textMain, fontSize: 14 }}>
              Использовать как основной
            </Text>
            <Switch
              value={form.isDefault}
              onValueChange={(v) => setForm((p) => ({ ...p, isDefault: v }))}
              trackColor={{ false: palette.borderStrong, true: palette.accent }}
              thumbColor="#ffffff"
            />
          </View>
          <TouchableOpacity
            style={[styles.submit, { backgroundColor: palette.accent }]}
            onPress={onCreate}
            disabled={isCreating}
            activeOpacity={0.85}
          >
            {isCreating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Сохранить адрес</Text>
            )}
          </TouchableOpacity>
        </>
      )}
    </ModalShell>
  );
};

const styles = StyleSheet.create({
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  listItemText: { flex: 1 },
  listItemTitle: { fontSize: 15, fontWeight: '500' },
  listItemSub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 8 },
  actionBtn: { padding: 6 },
  emptyWrap: { alignItems: 'center', paddingVertical: 32 },
  emptyTitle: { fontSize: 15, fontWeight: '500', marginTop: 12 },
  emptySub: { fontSize: 12, marginTop: 4, textAlign: 'center', maxWidth: 260 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  row2: { flexDirection: 'row', gap: 10 },
  defaultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 8,
  },
  submit: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
