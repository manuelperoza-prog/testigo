import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, Lock, User, Users } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { computeDelayMinutes, formatShortTime } from '@/src/utils/dates';
import type { TodayHabitItem } from '@/src/services/habitService';

const ESC_LABELS = ['T-15', 'T-5', 'T+0', '+30', '+60', '+90', '+120'];

interface HabitRoutineCardProps {
  item: TodayHabitItem;
  onPressEvidence: (item: TodayHabitItem) => void;
}

export function HabitRoutineCard({ item, onPressEvidence }: HabitRoutineCardProps) {
  const p = usePalette();
  const { habit, log, groupName } = item;

  const status = log?.status ?? 'PENDING';
  const delayMin =
    status === 'COMPLETED'
      ? (log?.delay_minutes ?? 0)
      : log?.scheduled_at
      ? computeDelayMinutes(log.scheduled_at)
      : 0;

  const isOverdue = (status === 'PENDING' && delayMin > 0) || status === 'SNOOZED';
  const isCritical = isOverdue || status === 'FAILED';
  const isCompleted = status === 'COMPLETED';
  const canUpload = !isCompleted && status !== 'FAILED';

  const leftBarColor = isCritical
    ? p.contrastBase
    : isCompleted
    ? p.accent
    : p.borderStrong;

  const timeColor = isCritical
    ? p.contrastBase
    : isCompleted
    ? p.accent
    : p.textPrimary;

  let badgeLabel = 'PENDIENTE';
  let badgeBg = p.bgCanvas;
  let badgeFg = p.textSecondary;

  if (isCompleted) {
    badgeLabel = delayMin > 0 ? `LISTO +${delayMin}M` : 'A TIEMPO';
    badgeBg = p.accentSoft;
    badgeFg = p.accent;
  } else if (status === 'FAILED') {
    badgeLabel = 'FALLADO';
    badgeBg = p.contrastSoft;
    badgeFg = p.contrastBase;
  } else if (status === 'SNOOZED') {
    badgeLabel = 'APLAZADO +150M';
    badgeBg = p.contrastSoft;
    badgeFg = p.contrastBase;
  } else if (delayMin > 0) {
    badgeLabel = `ATRASADO +${delayMin}M`;
    badgeBg = p.contrastSoft;
    badgeFg = p.contrastBase;
  }

  // Determine how many escalation segments are hit
  let hitIndex = -1;
  if (log?.scheduled_at) {
    const minsFromT = Math.floor(
      (Date.now() - new Date(log.scheduled_at).getTime()) / 60000
    );
    if (minsFromT >= -15) hitIndex = 0;
    if (minsFromT >= -5) hitIndex = 1;
    if (minsFromT >= 0) hitIndex = 2;
    if (minsFromT >= 30) hitIndex = 3;
    if (minsFromT >= 60) hitIndex = 4;
    if (minsFromT >= 90) hitIndex = 5;
    if (minsFromT >= 120) hitIndex = 6;
  }

  const isPriv = habit.habit_scope === 'PRIVATE';
  const isPers = habit.habit_scope === 'PERSONAL';
  const scopeLabel = isPriv
    ? 'PRIVADO'
    : isPers
    ? groupName
      ? `PERSONAL · ${groupName.toUpperCase()}`
      : 'PERSONAL · AMIGOS'
    : (groupName ?? 'GRUPO').toUpperCase();

  const footLabel = isPriv
    ? 'SOLO TÚ (OCULTO)'
    : isPers
    ? 'SUPERVISADO · SOLO TÚ'
    : 'CONSENSUADO';

  const ScopeIcon = isPriv ? Lock : isPers ? User : Users;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: p.bgElevated,
          borderColor: isCritical ? p.contrastSoft : p.borderHairline,
          borderLeftColor: leftBarColor,
        },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.time, { color: timeColor }]}>
          {formatShortTime(habit.scheduled_time)}
        </Text>

        <View style={styles.info}>
          <Text style={[styles.title, { color: p.textPrimary }]} numberOfLines={2}>
            {habit.title}
          </Text>
          <View style={styles.meta}>
            <ScopeIcon size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
            <Text style={[styles.metaText, { color: p.textSecondary }]}>
              {scopeLabel}
            </Text>
          </View>
        </View>

        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.badgeText, { color: badgeFg }]}>{badgeLabel}</Text>
        </View>
      </View>

      <View style={styles.track}>
        {ESC_LABELS.map((lbl, i) => {
          let barColor = p.borderHairline;
          let lblColor = p.textMuted;
          if (isCompleted) {
            barColor = p.accent;
          } else if (status === 'FAILED' || (i === 6 && isCritical)) {
            barColor = p.contrastBase;
            lblColor = p.contrastBase;
          } else if (i <= hitIndex) {
            barColor = p.accent65;
          }
          return (
            <View key={lbl} style={styles.seg}>
              <View style={[styles.segBar, { backgroundColor: barColor }]} />
              <Text style={[styles.segLbl, { color: lblColor }]}>{lbl}</Text>
            </View>
          );
        })}
      </View>

      <View style={[styles.foot, { borderTopColor: p.borderHairline }]}>
        <Text style={[styles.footLabel, { color: p.textMuted }]}>{footLabel}</Text>
        <Pressable
          onPress={() => onPressEvidence(item)}
          disabled={!canUpload}
          style={[
            styles.cta,
            {
              backgroundColor: !canUpload
                ? p.bgCanvas
                : isCritical
                ? p.contrastBase
                : p.accent,
              opacity: canUpload ? 1 : 0.55,
            },
          ]}
        >
          <Camera
            size={14}
            color={!canUpload ? p.textSecondary : isCritical ? p.onContrast : p.onAccent}
            strokeWidth={ICON_STROKE}
          />
          <Text
            style={[
              styles.ctaText,
              {
                color: !canUpload
                  ? p.textSecondary
                  : isCritical
                  ? p.onContrast
                  : p.onAccent,
              },
            ]}
          >
            {isCompleted ? 'Enviado' : status === 'FAILED' ? 'Cerrado' : 'Subir evidencia'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  time: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
    paddingTop: 1,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    lineHeight: 20,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  track: {
    flexDirection: 'row',
    gap: 5,
  },
  seg: {
    flex: 1,
    gap: 4,
  },
  segBar: {
    height: 4,
    borderRadius: 99,
  },
  segLbl: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    textAlign: 'center',
  },
  foot: {
    borderTopWidth: 1,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footLabel: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.7,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  ctaText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
