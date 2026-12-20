import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Flame, Lock, Plus, Users } from 'lucide-react-native';
import { DotMatrixHeatmap } from '@/src/components/DotMatrixHeatmap';
import { NotificationBellModal } from '@/src/components/NotificationBellModal';
import { supabase } from '@/src/lib/supabase';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import type { Tables } from '@/src/types/database';

type NotificationRow = Tables<'notifications'>;

const EMPTY_HEATMAP = Array.from({ length: 56 }, () => 0);

function formatTodayLabel(): string {
  const now = new Date();
  const days = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
  const months = [
    'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
    'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC',
  ];
  return `${days[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]}`;
}

export default function TodayScreen() {
  const p = usePalette();
  const session = useAppStore((s) => s.session);
  const profile = useAppStore((s) => s.profile);
  const notifOpen = useAppStore((s) => s.notificationModalOpen);
  const setNotifOpen = useAppStore((s) => s.setNotificationModalOpen);

  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!session?.user) return;
    let active = true;
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (active && data) setNotifications(data);
      });
    return () => {
      active = false;
    };
  }, [session?.user]);

  const streak = profile?.current_streak ?? 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header: compact streak next to date, + Nuevo & Bell modal button */}
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.headerLeft}>
            <View style={styles.dateRow}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                {formatTodayLabel()}
              </Text>
              <View
                style={[styles.streakPill, { backgroundColor: p.accentSoft }]}
              >
                <Flame size={12} color={p.accent} strokeWidth={ICON_STROKE} />
                <Text style={[styles.streakText, { color: p.accent }]}>
                  {streak}D RACHA
                </Text>
              </View>
            </View>
            <Text style={[styles.title, { color: p.textPrimary }]}>Hoy</Text>
          </View>

          <View style={styles.headActions}>
            <Pressable
              style={[styles.newBtn, { backgroundColor: p.accent }]}
              accessibilityLabel="Crear nuevo hábito"
            >
              <Plus size={15} color={p.onAccent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.newBtnText, { color: p.onAccent }]}>
                Nuevo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setNotifOpen(true)}
              style={[
                styles.bellBtn,
                {
                  backgroundColor: p.bgElevated,
                  borderColor: p.borderStrong,
                },
              ]}
              accessibilityLabel="Abrir notificaciones"
            >
              <Bell size={18} color={p.textPrimary} strokeWidth={ICON_STROKE} />
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.bellBadge,
                    { backgroundColor: p.contrastBase },
                  ]}
                >
                  <Text
                    style={[styles.bellBadgeText, { color: p.onContrast }]}
                  >
                    {unreadCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Hero Focus: Large completion % + 8-week GitHub-style matrix */}
        <View style={[styles.hero, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.heroTop}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              CUMPLIMIENTO HOY
            </Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              0 / 0 HECHOS
            </Text>
          </View>

          <View style={styles.heroValueRow}>
            <Text style={[styles.heroPct, { color: p.textPrimary }]}>0%</Text>
            <Text style={[styles.heroSub, { color: p.textSecondary }]}>
              Crea tu primer hábito en Fase 2
            </Text>
          </View>

          <View
            style={[styles.progressTrack, { backgroundColor: p.borderHairline }]}
          >
            <View
              style={[
                styles.progressFill,
                { backgroundColor: p.accent, width: '0%' },
              ]}
            />
          </View>

          <DotMatrixHeatmap levels={EMPTY_HEATMAP} />
        </View>

        {/* Routine section placeholder (styled with high visual presence) */}
        <View style={styles.section}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            RUTINAS DEL DÍA
          </Text>

          <View
            style={[
              styles.routinePreview,
              {
                backgroundColor: p.bgElevated,
                borderColor: p.borderHairline,
                borderLeftColor: p.accent,
              },
            ]}
          >
            <View style={styles.routineTop}>
              <Text style={[styles.routineTime, { color: p.accent }]}>
                --:--
              </Text>
              <View style={styles.routineInfo}>
                <Text style={[styles.routineTitle, { color: p.textPrimary }]}>
                  Listo para conectar hábitos y alarmas
                </Text>
                <View style={styles.routineMeta}>
                  <Lock size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
                  <Text style={[styles.metaText, { color: p.textSecondary }]}>
                    PRIVADO (3)
                  </Text>
                  <Text style={[styles.metaText, { color: p.textSecondary }]}>
                    · PERSONAL
                  </Text>
                  <Users size={12} color={p.textSecondary} strokeWidth={ICON_STROKE} />
                  <Text style={[styles.metaText, { color: p.textSecondary }]}>
                    GRUPAL
                  </Text>
                </View>
              </View>
            </View>
            <View
              style={[
                styles.routineFoot,
                { borderTopColor: p.borderHairline },
              ]}
            >
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                FASE 2 · SUPABASE CONECTADO
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <NotificationBellModal
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        items={notifications}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerLeft: { flex: 1, gap: 4 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  eyebrow: {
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
  headActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  newBtnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 99,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  hero: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: -6,
  },
  heroPct: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotLg,
  },
  heroSub: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoMd,
  },
  progressTrack: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  section: {
    paddingTop: 18,
    gap: 12,
  },
  routinePreview: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 15,
    gap: 12,
  },
  routineTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  routineTime: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  routineInfo: { flex: 1, gap: 6 },
  routineTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  routineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  metaText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  routineFoot: {
    borderTopWidth: 1,
    paddingTop: 10,
  },
});
