import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Download, X } from 'lucide-react-native';
import type { UpdateCheckResult } from '@/src/services/updateService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

interface UpdateAvailableModalProps {
  visible: boolean;
  update: UpdateCheckResult | null;
  onClose: () => void;
}

export function UpdateAvailableModal({
  visible,
  update,
  onClose,
}: UpdateAvailableModalProps) {
  const p = usePalette();
  if (!update || !update.hasUpdate) return null;

  const targetUrl = update.apkDownloadUrl ?? update.releaseUrl;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.head, { borderBottomColor: p.borderHairline }]}>
            <View>
              <Text style={[styles.eyebrow, { color: p.accent }]}>
                ACTUALIZACIÓN DISPONIBLE
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Testigo v{update.latestVersion}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: p.borderStrong }]}
            >
              <X size={15} color={p.textPrimary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          <Text style={[styles.versionLine, { color: p.textSecondary }]}>
            Instalada: v{update.currentVersion} → Nueva: v{update.latestVersion}
          </Text>

          <ScrollView style={styles.notesBox} showsVerticalScrollIndicator={false}>
            <Text style={[styles.notesText, { color: p.textSecondary }]}>
              {update.releaseNotes}
            </Text>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[styles.btnLine, { borderColor: p.borderStrong }]}
            >
              <Text style={[styles.btnText, { color: p.textPrimary }]}>
                Luego
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void Linking.openURL(targetUrl);
                onClose();
              }}
              style={[styles.btnPrimary, { backgroundColor: p.accent }]}
            >
              <Download size={15} color={p.onAccent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.btnText, { color: p.onAccent }]}>
                Descargar
              </Text>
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
    maxWidth: 400,
    maxHeight: '72%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    marginTop: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  versionLine: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  notesBox: {
    maxHeight: 180,
  },
  notesText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  btnLine: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnPrimary: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  btnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
