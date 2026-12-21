import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ListChecks, Pencil, Trash2, X } from 'lucide-react-native';
import type { HabitRow } from '@/src/services/habitService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatShortTime } from '@/src/utils/dates';

interface MyHabitsModalProps {
  visible: boolean;
  onClose: () => void;
  habits: HabitRow[];
  onEdit: (habit: HabitRow) => void;
  onDelete: (habit: HabitRow) => void;
}

const DAY_NAMES = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function MyHabitsModal({
  visible,
  onClose,
  habits,
  onEdit,
  onDelete,
}: MyHabitsModalProps) {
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
              <ListChecks size={16} color={p.accent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Mis hábitos ({habits.length})
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: p.borderStrong }]}
              accessibilityLabel="Cerrar mis hábitos"
            >
              <X size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {habits.length === 0 ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                  Sin hábitos creados todavía
                </Text>
                <Text style={[styles.emptyBody, { color: p.textSecondary }]}>
                  Toca "+ Nuevo" en la pestaña Hoy para crear tu primer hábito.
                </Text>
              </View>
            ) : (
              habits.map((h) => {
                const scopeTag =
                  h.habit_scope === 'PRIVATE'
                    ? 'PRIVADO'
                    : h.habit_scope === 'PERSONAL'
                    ? 'PERSONAL'
                    : 'GRUPAL';
                const daysSummary =
                  h.days_of_week.length === 7
                    ? 'TODOS LOS DÍAS'
                    : h.days_of_week.map((d) => DAY_NAMES[d] ?? '').join(' ');

                return (
                  <View
                    key={h.id}
                    style={[
                      styles.item,
                      {
                        borderBottomColor: p.borderHairline,
                        opacity: h.active ? 1 : 0.65,
                      },
                    ]}
                  >
                    <View style={styles.itemLeft}>
                      <Text
                        style={[
                          styles.timeText,
                          { color: h.active ? p.accent : p.textMuted },
                        ]}
                      >
                        {formatShortTime(h.scheduled_time)}
                      </Text>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[styles.itemTitle, { color: p.textPrimary }]}
                          numberOfLines={1}
                        >
                          {h.title}
                        </Text>
                        <Text
                          style={[styles.eyebrow, { color: p.textMuted }]}
                          numberOfLines={1}
                        >
                          {scopeTag} · {h.active ? daysSummary : 'PAUSADO'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actions}>
                      <Pressable
                        onPress={() => {
                          onClose();
                          onEdit(h);
                        }}
                        hitSlop={6}
                        accessibilityLabel={`Editar ${h.title}`}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: p.bgCanvas,
                            borderColor: p.borderStrong,
                          },
                        ]}
                      >
                        <Pencil size={14} color={p.accent} strokeWidth={ICON_STROKE} />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          onClose();
                          onDelete(h);
                        }}
                        hitSlop={6}
                        accessibilityLabel={`Eliminar ${h.title}`}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: p.contrastSoft,
                            borderColor: p.contrastBase,
                          },
                        ]}
                      >
                        <Trash2
                          size={14}
                          color={p.contrastBase}
                          strokeWidth={ICON_STROKE}
                        />
                      </Pressable>
                    </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeText: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  itemTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.7,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
