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
import { formatRelativeTime } from '@/src/utils/dates';
import type { NotificationRow, PendingProposal } from '@/src/services/habitService';

interface NotificationBellModalProps {
  visible: boolean;
  onClose: () => void;
  items: NotificationRow[];
  proposals: PendingProposal[];
  onApproveProposal?: (habitId: string) => void;
  onRejectProposal?: (habitId: string) => void;
}

export function NotificationBellModal({
  visible,
  onClose,
  items,
  proposals,
  onApproveProposal,
  onRejectProposal,
}: NotificationBellModalProps) {
  const p = usePalette();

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
                const linkedProposal =
                  item.kind === 'PROPOSAL' && item.habit_id
                    ? proposals.find(
                        (pr) =>
                          pr.habit.id === item.habit_id &&
                          pr.myDecision !== 'APPROVED'
                      )
                    : undefined;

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
                      <Text style={[styles.timeText, { color: p.textMuted }]}>
                        {formatRelativeTime(item.created_at)}
                      </Text>
                    </View>
                    <Text style={[styles.itemBody, { color: p.textSecondary }]}>
                      {item.body}
                    </Text>

                    {linkedProposal && onApproveProposal && onRejectProposal ? (
                      <View style={styles.actions}>
                        <Pressable
                          onPress={() => {
                            onApproveProposal(linkedProposal.habit.id);
                            onClose();
                          }}
                          style={[styles.actBtn, { backgroundColor: p.accent }]}
                        >
                          <Text style={[styles.actText, { color: p.onAccent }]}>
                            Aprobar
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            onRejectProposal(linkedProposal.habit.id);
                            onClose();
                          }}
                          style={[
                            styles.actBtnLine,
                            { borderColor: p.borderStrong },
                          ]}
                        >
                          <Text style={[styles.actText, { color: p.textPrimary }]}>
                            Rechazar
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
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
  list: { marginTop: 4 },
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
    gap: 6,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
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
  timeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  itemBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  actBtn: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  actBtnLine: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  actText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
