import React, { ComponentRef, forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export interface PasswordInputProps extends Omit<TextInputProps, 'secureTextEntry'> {
  placeholder?: string;
}

export const PasswordInput = forwardRef<ComponentRef<typeof TextInput>, PasswordInputProps>(
  function PasswordInput({ style, ...props }, ref) {
    const p = usePalette();
    const [visible, setVisible] = useState(false);

    return (
      <View
        style={[
          styles.wrapper,
          {
            backgroundColor: p.bgElevated,
            borderColor: p.borderStrong,
          },
        ]}
      >
        <TextInput
          ref={ref}
          placeholder="••••••••"
          placeholderTextColor={p.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
          secureTextEntry={!visible}
          style={[styles.input, { color: p.textPrimary }, style]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar contraseña' : 'Ver contraseña'}
          style={styles.eyeBtn}
        >
          {visible ? (
            <EyeOff size={18} color={p.textMuted} strokeWidth={ICON_STROKE} />
          ) : (
            <Eye size={18} color={p.textMuted} strokeWidth={ICON_STROKE} />
          )}
        </Pressable>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 12,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansMd,
  },
  eyeBtn: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
