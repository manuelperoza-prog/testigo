import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import type { FeedItem } from '@/src/services/evidenceService';

interface VoteBarProps {
  item: FeedItem;
  busy?: boolean;
  onVote: (logId: string, vote: 'VALID' | 'REJECT') => void;
}

function getVotingTimeLeft(expiresIso: string | null): { closed: boolean; label: string } {
  if (!expiresIso) return { closed: false, label: 'ABIERTO' };
  const diffMs = new Date(expiresIso).getTime() - Date.now();
  if (diffMs <= 0) return { closed: true, label: 'VOTACIÓN CERRADA' };
  const totalMin = Math.floor(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return { closed: false, label: `CIERRA EN ${h}H ${m}M` };
}

export function VoteBar({ item, busy = false, onVote }: VoteBarProps) {
  const p = usePalette();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { closed, label } = getVotingTimeLeft(item.log.voting_expires_at);
  const threshold = Math.floor(item.otherMembersCount / 2) + 1;

  function handleRejectPress() {
    if (closed || busy) return;
    const projectedRejects = item.rejectCount + (item.myVote === 'REJECT' ? 0 : 1);
    const isDecisive = item.otherMembersCount === 1 || projectedRejects >= threshold;

    if (isDecisive) {
      setConfirmOpen(true);
      return;
    }

    onVote(item.log.id, 'REJECT');
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          disabled={closed || busy}
          onPress={() => onVote(item.log.id, 'VALID')}
          style={[
            styles.btn,
            {
              backgroundColor:
                item.myVote === 'VALID' ? p.accentSoft : 'transparent',
              borderColor:
                item.myVote === 'VALID' ? p.accent : p.borderStrong,
              opacity: closed || busy ? 0.45 : 1,
            },
          ]}
        >
          <Check
            size={14}
            color={item.myVote === 'VALID' ? p.accent : p.textPrimary}
            strokeWidth={ICON_STROKE}
          />
          <Text
            style={[
              styles.btnText,
              {
                color: item.myVote === 'VALID' ? p.accent : p.textPrimary,
              },
            ]}
          >
            CUMPLIÓ ({item.validCount})
          </Text>
        </Pressable>

        <Pressable
          disabled={closed || busy}
          onPress={handleRejectPress}
          style={[
            styles.btn,
            {
              backgroundColor:
                item.myVote === 'REJECT' ? p.contrastSoft : 'transparent',
              borderColor:
                item.myVote === 'REJECT' ? p.contrastBase : p.borderStrong,
              opacity: closed || busy ? 0.45 : 1,
            },
          ]}
        >
          <X
            size={14}
            color={item.myVote === 'REJECT' ? p.contrastBase : p.textPrimary}
            strokeWidth={ICON_STROKE}
          />
          <Text
            style={[
              styles.btnText,
              {
                color: item.myVote === 'REJECT' ? p.contrastBase : p.textPrimary,
              },
            ]}
          >
            TRAMPA ({item.rejectCount})
          </Text>
        </Pressable>
      </View>

      <View style={styles.foot}>
        <Text style={[styles.meta, { color: p.textMuted }]}>
          UMBRAL: {threshold}/{item.otherMembersCount}
        </Text>
        <Text
          style={[
            styles.meta,
            { color: closed ? p.textMuted : p.textSecondary },
          ]}
        >
          {label}
        </Text>
      </View>

      <ConfirmModal
        visible={confirmOpen}
        title="Confirmar voto de trampa"
        message={`¿Estás seguro de marcar "${item.habitTitle}" de ${item.authorName} como trampa? Este voto revertirá el hábito a FALLADO y reiniciará su racha global a 0.`}
        confirmLabel="Sí, es trampa"
        destructive
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          onVote(item.log.id, 'REJECT');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 9,
  },
  btnText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  foot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meta: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
});
