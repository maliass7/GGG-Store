// ─── ThemeModal ──────────────────────────────────────────────────────────────
// Три радио-опции: Светлая / Тёмная / Системная. Выбор сохраняется в
// theme.store (zustand + AsyncStorage). Главный экран сразу перерисовывается
// с новой палитрой через useResolvedTheme()/usePalette().

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ModalShell } from './ModalShell';
import type { ThemeMode, ThemePalette } from '@/shared/store/theme.store';

const OPTIONS: readonly {
  mode: ThemeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { mode: 'light', label: 'Светлая', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Тёмная', icon: 'moon-outline' },
  { mode: 'system', label: 'Системная', icon: 'phone-portrait-outline' },
];

export const ThemeModal = ({
  palette,
  currentMode,
  onPick,
  onClose,
}: {
  palette: ThemePalette;
  currentMode: ThemeMode;
  onPick: (mode: ThemeMode) => void;
  onClose: () => void;
}) => (
  <ModalShell palette={palette} title="Тема оформления" onClose={onClose}>
    {OPTIONS.map((opt) => {
      const selected = currentMode === opt.mode;
      return (
        <TouchableOpacity
          key={opt.mode}
          activeOpacity={0.8}
          onPress={() => onPick(opt.mode)}
          style={[
            styles.option,
            {
              backgroundColor: palette.bgCard,
              borderColor: selected ? palette.accent : palette.border,
            },
          ]}
        >
          <View
            style={[
              styles.radio,
              {
                borderColor: selected ? palette.accent : palette.borderStrong,
              },
            ]}
          >
            {selected ? (
              <View style={[styles.radioDot, { backgroundColor: palette.accent }]} />
            ) : null}
          </View>
          <Ionicons
            name={opt.icon}
            size={20}
            color={palette.textMain}
            style={{ marginRight: 10 }}
          />
          <Text style={[styles.label, { color: palette.textMain }]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </ModalShell>
);

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  label: { fontSize: 15, fontWeight: '500' },
});
