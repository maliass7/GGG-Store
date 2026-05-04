// ─── EditableRow ──────────────────────────────────────────────────────────────
// Ряд «Label + значение + кнопка действия справа» для экрана Настроек.
//   • read-mode: значение + иконка-карандаш (клик → onStartEdit)
//   • edit-mode: TextInput + галочка (клик → onSave)
// Во время сохранения (saving=true) вместо галочки крутится ActivityIndicator.

import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { ThemePalette } from '@/shared/store/theme.store';

export type EditableRowProps = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  isEditing: boolean;
  onStartEdit: () => void;
  onSave: () => void;
  saving: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences';
  palette: ThemePalette;
  readonly?: boolean;
};

export const EditableRow = ({
  label,
  value,
  onChangeText,
  isEditing,
  onStartEdit,
  onSave,
  saving,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  palette,
  readonly = false,
}: EditableRowProps) => {
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: palette.bgSurface, borderColor: palette.border },
      ]}
    >
      <View style={styles.content}>
        <Text style={[styles.label, { color: palette.textSub }]}>{label}</Text>
        {isEditing ? (
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={palette.textSubtle}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoFocus
            style={[styles.input, { color: palette.textMain }]}
            onSubmitEditing={onSave}
            returnKeyType="done"
          />
        ) : (
          <Text
            style={[styles.value, { color: palette.textMain }]}
            numberOfLines={1}
          >
            {value || (
              <Text style={{ color: palette.textSubtle, fontStyle: 'italic' }}>
                не указано
              </Text>
            )}
          </Text>
        )}
      </View>
      {!readonly && (
        <TouchableOpacity
          onPress={isEditing ? onSave : onStartEdit}
          disabled={saving}
          style={[styles.saveBtn, { backgroundColor: palette.accentSoft }]}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          {saving ? (
            <ActivityIndicator size="small" color={palette.accent} />
          ) : (
            <Ionicons
              name={isEditing ? 'checkmark' : 'pencil'}
              size={18}
              color={palette.accent}
            />
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 10,
    minHeight: 66,
  },
  content: { flex: 1, marginRight: 8 },
  label: { fontSize: 12, marginBottom: 2 },
  value: { fontSize: 16, fontWeight: '500' },
  input: {
    fontSize: 16,
    fontWeight: '500',
    padding: 0,
    marginTop: 2,
  },
  saveBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
