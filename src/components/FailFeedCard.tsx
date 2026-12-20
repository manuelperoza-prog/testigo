import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatRelativeTime } from '@/src/utils/dates';
import type { FeedItem } from '@/src/services/evidenceService';

interface FailFeedCardProps {
  item: FeedItem;
}

export function FailFeedCard({ item }: FailFeedCardProps) {
  const p = usePalette();
  const { log, habitTitle, authorName, groupName } = item;
  const isPeerRejected = log.failure_reason === 'peer_rejected';

  const scopeText =
    log.habit_scope === 'PRIVATE'
      ? 'PRIVADO'
      : (groupName ?? 'AMIGOS').toUpperCase();

  const detailText = isPeerRejected
    ? 'La evidencia fue rechazada por mayoría del grupo. La racha global se reinició a 0.'
    : 'Sin evidencia válida tras el límite máximo (+2h 30m). La racha global se reinició a 0.';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: p.contrastSoft,
          borderLeftColor: p.contrastBase,
        },
      ]}
    >
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <AlertTriangle
            size={14}
            color={p.contrastBase}
            strokeWidth={ICON_STROKE}
          />
          <Text style={[styles.eyebrow, { color: p.contrastBase }]}>
            FALLO · {scopeText}
          </Text>
        </View>
        <Text style={[styles.eyebrow, { color: p.contrastBase }]}>
          {formatRelativeTime(log.completed_at ?? log.deadline_at)}
        </Text>
      </View>

      <Text style={[styles.title, { color: p.textPrimary }]}>
        {authorName === 'Tú'
          ? `Fallaste: ${habitTitle}`
          : `${authorName} falló: ${habitTitle}`}
      </Text>

      <Text style={[styles.body, { color: p.textSecondary }]}>{detailText}</Text>

      <View
        style={[
          styles.foot,
          { borderTopColor: 'rgba(244, 63, 94, 0.22)' },
        ]}
      >
        <Text style={[styles.eyebrow, { color: p.contrastBase }]}>
          {isPeerRejected ? 'PEER_REJECTED' : 'TIMEOUT · PG_CRON'}
        </Text>
        <Text style={[styles.eyebrow, { color: p.contrastBase }]}>
          RACHA: 0 DÍAS
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 3,
    borderRadius: 8,
    padding: 16,
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    lineHeight: 21,
  },
  body: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  foot: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
