import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DotLoader } from '@/src/components/DotLoader';
import { usePalette } from '@/src/theme/usePalette';
import { TYPO } from '@/src/theme/tokens';

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const p = usePalette();
  const confirmBg = destructive ? p.contrastBase : p.accent;
  const confirmFg = destructive ? p.onContrast : p.onAccent;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onCancel}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.head, { borderBottomColor: p.borderHairline }]}>
            <Text style={[styles.title, { color: p.textPrimary }]}>{title}</Text>
          </View>
          <Text style={[styles.message, { color: p.textSecondary }]}>
            {message}
          </Text>
          <View style={styles.actions}>
            <Pressable
              disabled={busy}
              onPress={onCancel}
              style={[
                styles.btnLine,
                { borderColor: p.borderStrong, opacity: busy ? 0.5 : 1 },
              ]}
            >
              <Text style={[styles.btnText, { color: p.textPrimary }]}>
                {cancelLabel}
              </Text>
            </Pressable>
            <Pressable
              disabled={busy}
              onPress={onConfirm}
              style={[
                styles.btnSolid,
                { backgroundColor: confirmBg, opacity: busy ? 0.65 : 1 },
              ]}
            >
              {busy ? (
                <DotLoader color={confirmFg} />
              ) : (
                <Text style={[styles.btnText, { color: confirmFg }]}>
                  {confirmLabel}
                </Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 13, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  head: {
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  message: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  btnLine: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnSolid: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
