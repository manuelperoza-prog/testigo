import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatShortTime } from '@/src/utils/dates';
import type { PendingProposal } from '@/src/services/habitService';

interface ProposalBannerProps {
  proposal: PendingProposal;
  busy?: boolean;
  onApprove: (habitId: string) => void;
  onReject: (habitId: string) => void;
  onDismissForNow: (proposal: PendingProposal) => void;
}

export function ProposalBanner({
  proposal,
  busy = false,
  onApprove,
  onReject,
  onDismissForNow,
}: ProposalBannerProps) {
  const p = usePalette();
  const alreadyApproved = proposal.myDecision === 'APPROVED';

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: p.accentSoft,
          borderColor: p.accent35,
          borderLeftColor: p.accent,
        },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.eyebrow, { color: p.accent }]}>
          PROPUESTA · {proposal.approvedCount}/{proposal.totalMembers} ·{' '}
          {formatShortTime(proposal.habit.scheduled_time)}
        </Text>
        <Pressable
          onPress={() => onDismissForNow(proposal)}
          style={[styles.dismissBtn, { borderColor: p.borderHairline }]}
          accessibilityLabel="Posponer propuesta"
        >
          <X size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
          <Text style={[styles.dismissText, { color: p.textSecondary }]}>
            LUEGO
          </Text>
        </Pressable>
      </View>

      <Text style={[styles.title, { color: p.textPrimary }]}>
        {proposal.habit.title}
      </Text>
      <Text style={[styles.sub, { color: p.textSecondary }]}>
        {proposal.proposerName} propone para {proposal.groupName}. Consenso total
        requerido.
      </Text>

      {alreadyApproved ? (
        <View style={styles.waitingRow}>
          <Text style={[styles.eyebrow, { color: p.accent }]}>
            YA APROBASTE · ESPERANDO AL RESTO DEL GRUPO
          </Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <Pressable
            disabled={busy}
            onPress={() => onApprove(proposal.habit.id)}
            style={[
              styles.btn,
              { backgroundColor: p.accent, opacity: busy ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.btnText, { color: p.onAccent }]}>Aprobar</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => onReject(proposal.habit.id)}
            style={[
              styles.btnLine,
              { borderColor: p.borderStrong, opacity: busy ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.btnText, { color: p.textPrimary }]}>
              Rechazar
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 6,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.7,
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  dismissText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  sub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  waitingRow: {
    paddingTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnLine: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
