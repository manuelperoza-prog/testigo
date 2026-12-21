import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Clock, User, Users, X } from 'lucide-react-native';
import { DotLoader } from '@/src/components/DotLoader';
import {
  fetchFriendNextHabit,
  type FriendNextHabit,
  type FriendSummary,
  type GroupWithMembers,
} from '@/src/services/groupService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

interface FriendNextHabitModalProps {
  friend: FriendSummary | null;
  groups: GroupWithMembers[];
  onClose: () => void;
}

export function FriendNextHabitModal({
  friend,
  groups,
  onClose,
}: FriendNextHabitModalProps) {
  const p = usePalette();
  const [loading, setLoading] = useState(false);
  const [nextHabit, setNextHabit] = useState<FriendNextHabit | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!friend) return;
    let active = true;
    setLoading(true);
    setNextHabit(null);
    setError(null);
    fetchFriendNextHabit(friend.user_id, groups)
      .then((res) => {
        if (active) setNextHabit(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'No se pudo consultar.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [friend, groups]);

  return (
    <Modal
      visible={friend !== null}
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
          <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                PRÓXIMO HÁBITO · RACHA {friend?.current_streak ?? 0}D
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]} numberOfLines={1}>
                {friend?.display_name ?? 'Amigo'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { borderColor: p.borderStrong }]}
              accessibilityLabel="Cerrar"
            >
              <X size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.center}>
              <DotLoader color={p.accent} label="CARGANDO" />
            </View>
          ) : error ? (
            <Text style={[styles.body, { color: p.contrastBase }]}>{error}</Text>
          ) : nextHabit ? (
            <View
              style={[
                styles.habitCard,
                {
                  backgroundColor: p.bgCanvas,
                  borderColor: p.borderHairline,
                  borderLeftColor: p.accent,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={[styles.dayBadge, { backgroundColor: p.accentSoft }]}>
                  <Clock size={12} color={p.accent} strokeWidth={ICON_STROKE} />
                  <Text style={[styles.eyebrow, { color: p.accent }]}>
                    {nextHabit.dayLabel} · {nextHabit.scheduledTime}
                  </Text>
                </View>
                <View style={styles.scopeWrap}>
                  {nextHabit.habitScope === 'GROUP' ? (
                    <Users size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
                  ) : (
                    <User size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
                  )}
                  <Text style={[styles.eyebrow, { color: p.textSecondary }]}>
                    {nextHabit.habitScope === 'GROUP'
                      ? (nextHabit.groupName ?? 'GRUPO').toUpperCase()
                      : nextHabit.groupName
                      ? `PERSONAL · ${nextHabit.groupName.toUpperCase()}`
                      : 'PERSONAL'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.habitTitle, { color: p.textPrimary }]}>
                {nextHabit.title}
              </Text>

              <Text style={[styles.body, { color: p.textSecondary }]}>
                {nextHabit.isPendingToday
                  ? 'Programado para hoy (pendiente de evidencia).'
                  : `Próxima ejecución programada: ${nextHabit.dayLabel} a las ${nextHabit.scheduledTime}.`}
              </Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                Sin hábitos próximos visibles
              </Text>
              <Text style={[styles.body, { color: p.textSecondary, textAlign: 'center' }]}>
                No tiene hábitos personales o grupales pendientes esta semana (los
                hábitos privados siempre permanecen ocultos).
              </Text>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 13, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.8,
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
  center: {
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
  },
  habitCard: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },
  scopeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  habitTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  emptyTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  body: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
});
