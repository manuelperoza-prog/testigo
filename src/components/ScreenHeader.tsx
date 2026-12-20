import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Flame } from 'lucide-react-native';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatTodayHeader } from '@/src/utils/dates';

interface ScreenHeaderProps {
  title: string;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({ title, rightSlot }: ScreenHeaderProps) {
  const p = usePalette();
  const profile = useAppStore((s) => s.profile);
  const streak = profile?.current_streak ?? 0;

  return (
    <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
      <View style={styles.left}>
        <View style={styles.dateRow}>
          <Text style={[styles.dateText, { color: p.textMuted }]}>
            {formatTodayHeader()}
          </Text>
          <View style={[styles.streakPill, { backgroundColor: p.accentSoft }]}>
            <Flame size={12} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.streakText, { color: p.accent }]}>
              {streak}D RACHA
            </Text>
          </View>
        </View>
        <Text style={[styles.title, { color: p.textPrimary }]}>{title}</Text>
      </View>

      {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 10,
  },
  left: {
    flex: 1,
    gap: 4,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  dateText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  streakText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
