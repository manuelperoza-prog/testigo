import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Bell, X } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import type { Tables } from '@/src/types/database';

type NotificationRow = Tables<'notifications'>;

interface NotificationBellModalProps {
  visible: boolean;
  onClose: () => void;
  items: NotificationRow[];
}

export function NotificationBellModal({
  visible,
  onClose,
  items,
}: NotificationBellModalProps) {
  const p = usePalette();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
      >
        <Pressable
          style={[
            styles.dialog,
            {
              backgroundColor: p.bgElevated,
              borderColor: p.borderStrong,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
            <View style={styles.titleRow}>
              <Bell size={16} color={p.accent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Notificaciones
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: p.borderStrong }]}
              accessibilityLabel="Cerrar notificaciones"
            >
              <X size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {items.length === 0 ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                  Sin notificaciones todavía
                </Text>
                <Text style={[styles.emptyBody, { color: p.textSecondary }]}>
                  Aquí aparecerán tus propuestas grupales pospuestas, alertas de
                  aplazamiento, votaciones y fallos.
                </Text>
              </View>
            ) : (
              items.map((item) => {
                const isCritical = item.kind === 'FAIL' || item.kind === 'SNOOZE';
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.item,
                      { borderBottomColor: p.borderHairline },
                    ]}
                  >
                    <View style={styles.itemTop}>
                      <View style={styles.itemTitleWrap}>
                        <View
                          style={[
                            styles.dot,
                            {
                              backgroundColor: isCritical
                                ? p.contrastBase
                                : p.accent,
                              opacity: item.is_read ? 0.3 : 1,
                            },
                          ]}
                        />
                        <Text
                          style={[styles.itemTitle, { color: p.textPrimary }]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[styles.itemBody, { color: p.textSecondary }]}
                    >
                      {item.body}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 13, 0.62)',
    paddingTop: 92,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  dialog: {
    maxHeight: '72%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    marginTop: 4,
  },
  empty: {
    paddingVertical: 28,
    gap: 6,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  emptyBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    textAlign: 'center',
    lineHeight: 19,
  },
  item: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 4,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  itemTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
    flex: 1,
  },
  itemBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
});
