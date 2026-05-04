// ─── CardModal ───────────────────────────────────────────────────────────────
// Список сохранённых карт пользователя + форма добавления новой.
// Паритет с web `apps/web/client/pages/Settings.tsx` (activeModal === 'card').
//
// `onDelete` / `onSetDefault` / `onCreate` отдаёт экран настроек — тут только
// отрисовка и локальная валидация формы.

import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ModalShell } from './ModalShell';
import type { ThemePalette } from '@/shared/store/theme.store';
import type { SavedCard } from '@/shared/types/auth.types';

export type ModalView = 'list' | 'add';

export type CardForm = {
  cardNumber: string;
  cardHolder: string;
  expiry: string;
  cvc: string;
  isDefault: boolean;
};

export const CardModal = ({
  palette,
  onClose,
  view,
  setView,
  cards,
  form,
  setForm,
  error,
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
  cards: SavedCard[];
  form: CardForm;
  setForm: React.Dispatch<React.SetStateAction<CardForm>>;
  error: string | null;
  onCreate: () => void;
  onDelete: (id: number) => void;
  onSetDefault: (id: number) => void;
  isCreating: boolean;
  isDeletingId: number | null;
}) => {
  return (
    <ModalShell
      palette={palette}
      onClose={onClose}
      title={view === 'list' ? 'Способы оплаты' : 'Добавить карту'}
      onBack={view === 'add' ? () => setView('list') : undefined}
    >
      {view === 'list' ? (
        <>
          {cards.length > 0 ? (
            cards.map((card) => (
              <View
                key={card.id}
                style={[
                  styles.listItem,
                  { backgroundColor: palette.bgCard, borderColor: palette.border },
                ]}
              >
                <View
                  style={[styles.icon, { backgroundColor: palette.accentSoft }]}
                >
                  <Ionicons name="card" size={18} color={palette.accent} />
                </View>
                <View style={styles.listItemText}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text
                      style={[styles.listItemTitle, { color: palette.textMain }]}
                      numberOfLines={1}
                    >
                      {card.brand} •••• {card.last4Digits}
                    </Text>
                    {card.isDefault ? (
                      <Text
                        style={[
                          styles.badge,
                          {
                            color: '#16a34a',
                            backgroundColor: 'rgba(34,197,94,0.12)',
                          },
                        ]}
                      >
                        Основная
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[styles.listItemSub, { color: palette.textSub }]}
                    numberOfLines={1}
                  >
                    {card.cardHolder || 'Без имени держателя'}
                  </Text>
                </View>
                <View style={styles.actions}>
                  {!card.isDefault ? (
                    <TouchableOpacity
                      onPress={() => onSetDefault(card.id)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={styles.actionBtn}
                    >
                      <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '600' }}>
                        По умолч.
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => onDelete(card.id)}
                    disabled={isDeletingId === card.id}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    style={styles.actionBtn}
                  >
                    {isDeletingId === card.id ? (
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
              <Ionicons name="card-outline" size={48} color={palette.border} />
              <Text style={[styles.emptyTitle, { color: palette.textMain }]}>
                Нет сохранённых карт
              </Text>
              <Text style={[styles.emptySub, { color: palette.textSub }]}>
                Добавьте карту, чтобы оплачивать заказы в один тап.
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
              Добавить карту
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <TextInput
            placeholder="Номер карты"
            placeholderTextColor={palette.textSubtle}
            value={form.cardNumber}
            onChangeText={(v) =>
              setForm((p) => ({ ...p, cardNumber: v.replace(/[^\d\s]/g, '').slice(0, 19) }))
            }
            keyboardType="number-pad"
            style={[
              styles.input,
              { color: palette.textMain, borderColor: palette.border, backgroundColor: palette.bgCard },
            ]}
          />
          <TextInput
            placeholder="IVAN IVANOV"
            placeholderTextColor={palette.textSubtle}
            value={form.cardHolder}
            onChangeText={(v) =>
              setForm((p) => ({ ...p, cardHolder: v.toUpperCase() }))
            }
            autoCapitalize="characters"
            style={[
              styles.input,
              { color: palette.textMain, borderColor: palette.border, backgroundColor: palette.bgCard },
            ]}
          />
          <View style={styles.row2}>
            <TextInput
              placeholder="MM/YY"
              placeholderTextColor={palette.textSubtle}
              value={form.expiry}
              onChangeText={(v) => {
                // Автоподстановка слэша.
                const d = v.replace(/\D/g, '').slice(0, 4);
                const out = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
                setForm((p) => ({ ...p, expiry: out }));
              }}
              keyboardType="number-pad"
              style={[
                styles.input,
                { flex: 1, color: palette.textMain, borderColor: palette.border, backgroundColor: palette.bgCard },
              ]}
            />
            <TextInput
              placeholder="CVC"
              placeholderTextColor={palette.textSubtle}
              value={form.cvc}
              onChangeText={(v) =>
                setForm((p) => ({ ...p, cvc: v.replace(/\D/g, '').slice(0, 3) }))
              }
              keyboardType="number-pad"
              secureTextEntry
              style={[
                styles.input,
                { flex: 1, color: palette.textMain, borderColor: palette.border, backgroundColor: palette.bgCard },
              ]}
            />
          </View>
          <View style={styles.defaultRow}>
            <Text style={{ color: palette.textMain, fontSize: 14 }}>
              Использовать как основную
            </Text>
            <Switch
              value={form.isDefault}
              onValueChange={(v) => setForm((p) => ({ ...p, isDefault: v }))}
              trackColor={{ false: palette.borderStrong, true: palette.accent }}
              thumbColor="#ffffff"
            />
          </View>
          {error ? (
            <Text style={[styles.err, { color: palette.danger }]}>{error}</Text>
          ) : null}
          <TouchableOpacity
            style={[styles.submit, { backgroundColor: palette.accent }]}
            onPress={onCreate}
            disabled={isCreating}
            activeOpacity={0.85}
          >
            {isCreating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Сохранить карту</Text>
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
    alignItems: 'center',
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
  },
  listItemText: { flex: 1 },
  listItemTitle: { fontSize: 15, fontWeight: '500' },
  listItemSub: { fontSize: 12, marginTop: 2 },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
  err: { fontSize: 13, marginBottom: 8 },
  submit: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
