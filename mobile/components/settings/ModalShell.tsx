// ─── ModalShell ──────────────────────────────────────────────────────────────
// Общий каркас bottom-sheet модалок на экране Настроек: scrim + нижняя
// карточка с шапкой и скроллируемым телом.
//
// Используется:
//   • CardModal           — список карт + форма добавления
//   • AddressModal        — список адресов + форма добавления
//   • NotificationsModal  — 3 свитча
//   • ThemeModal          — выбор темы (Light / Dark / System)

import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { ThemePalette } from '@/shared/store/theme.store';

export type ModalShellProps = {
  title: string;
  palette: ThemePalette;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
};

export const ModalShell = ({
  title,
  palette,
  onClose,
  onBack,
  children,
}: ModalShellProps) => (
  <Modal transparent visible animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView
      style={[styles.scrim, { backgroundColor: palette.modalScrim }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={[styles.sheet, { backgroundColor: palette.bgSurface }]}
      >
        <View
          style={[styles.header, { borderBottomColor: palette.border }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            {onBack ? (
              <TouchableOpacity
                onPress={onBack}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Ionicons name="chevron-back" size={22} color={palette.textMain} />
              </TouchableOpacity>
            ) : null}
            <Text
              style={[styles.title, { color: palette.textMain }]}
              numberOfLines={1}
            >
              {title}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name="close" size={22} color={palette.textSub} />
          </TouchableOpacity>
        </View>
        <ScrollView
          style={{ flexGrow: 0 }}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>
);

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    minHeight: 320,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: '600' },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 },
});
