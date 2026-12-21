import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Plus, ShieldAlert } from 'lucide-react-native';
import {
  checkNativePermissions,
  isNativeAlarmAvailable,
} from '@/modules/invasive-alarm/src';
import { PixelRefreshBanner } from '@/src/components/DotLoader';
import { DotMatrixHeatmap } from '@/src/components/DotMatrixHeatmap';
import { HabitRoutineCard } from '@/src/components/HabitRoutineCard';
import { NotificationBellModal } from '@/src/components/NotificationBellModal';
import { ProofCameraModal } from '@/src/components/ProofCameraModal';
import { ProposalBanner } from '@/src/components/ProposalBanner';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import {
  cancelAlarmForLog,
  syncTodayAlarmsAndWidget,
} from '@/src/services/alarmSyncService';
import {
  fetchMyGroupsAndFriends,
  type GroupWithMembers,
} from '@/src/services/groupService';
import {
  dismissNotificationFromHome,
  fetchTodayDashboard,
  markAllNotificationsRead,
  voteGroupProposal,
  type NotificationRow,
  type PendingProposal,
  type TodayHabitItem,
} from '@/src/services/habitService';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

const EMPTY_HEATMAP = Array.from({ length: 56 }, () => 0);

export default function TodayScreen() {
  const p = usePalette();
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const notifOpen = useAppStore((s) => s.notificationModalOpen);
  const setNotifOpen = useAppStore((s) => s.setNotificationModalOpen);

  const [refreshing, setRefreshing] = useState(false);
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [todayItems, setTodayItems] = useState<TodayHabitItem[]>([]);
  const [proposals, setProposals] = useState<PendingProposal[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [heatmap, setHeatmap] = useState<number[]>(EMPTY_HEATMAP);
  const [memberTotals, setMemberTotals] = useState<
    Map<string, { completed: number; total: number; hasFail: boolean }>
  >(new Map());
  const [filter, setFilter] = useState<string>('all');
  const [evidenceTarget, setEvidenceTarget] = useState<TodayHabitItem | null>(null);
  const [missingCriticalPerms, setMissingCriticalPerms] = useState(false);

  const loadData = useCallback(async () => {
    if (!session?.user) return;
    try {
      if (Platform.OS === 'android' && isNativeAlarmAvailable) {
        checkNativePermissions()
          .then((perms) => {
            setMissingCriticalPerms(
              !perms.notifications || !perms.exactAlarms || !perms.fullScreenIntent
            );
          })
          .catch(() => {});
      }
      const { groups: myGroups } = await fetchMyGroupsAndFriends(session.user.id);
      setGroups(myGroups);
      const nameMap = new Map(myGroups.map((g) => [g.id, g.name]));
      const dash = await fetchTodayDashboard(session.user.id, nameMap);
      setTodayItems(dash.todayItems);
      setProposals(dash.pendingProposals);
      setNotifications(dash.notifications);
      setHeatmap(dash.heatmapLevels);
      setMemberTotals(dash.memberTotals);
      void syncTodayAlarmsAndWidget({
        items: dash.todayItems,
        widgetDarkMode: p.mode === 'dark',
      });
    } catch (err) {
      console.warn('Error loading dashboard:', err);
    }
  }, [session?.user]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  async function handleProposalVote(habitId: string, decision: 'APPROVED' | 'REJECTED') {
    setBusyProposalId(habitId);
    try {
      const res = await voteGroupProposal(habitId, decision);
      await loadData();
      if (decision === 'REJECTED') {
        Alert.alert('Propuesta rechazada', 'No se activará en el grupo.');
      } else if (res?.approval_status === 'ACTIVE') {
        Alert.alert('Consenso alcanzado', 'El hábito grupal ya está activo para todos.');
      }
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'No se pudo procesar tu voto.'
      );
    } finally {
      setBusyProposalId(null);
    }
  }

  async function handleDismissProposal(proposal: PendingProposal) {
    setProposals((prev) =>
      prev.map((x) =>
        x.habit.id === proposal.habit.id ? { ...x, dismissedFromHome: true } : x
      )
    );
    if (proposal.notificationId) {
      try {
        await dismissNotificationFromHome(proposal.notificationId);
      } catch {
        // non-fatal UI preference
      }
    }
  }

  async function handleOpenBell() {
    setNotifOpen(true);
    if (session?.user && notifications.some((n) => !n.is_read && n.kind !== 'PROPOSAL')) {
      try {
        await markAllNotificationsRead(session.user.id);
      } catch {
        // keep UI responsive
      }
    }
  }

  function handleEvidencePress(item: TodayHabitItem) {
    if (!item.log) {
      Alert.alert('Sincronizando', 'Espera un momento y desliza para recargar el día.');
      return;
    }
    setEvidenceTarget(item);
  }

  const totalCount = todayItems.length;
  const doneCount = todayItems.filter((i) => i.log?.status === 'COMPLETED').length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const remaining = Math.max(0, totalCount - doneCount);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const visibleProposals = proposals.filter((pr) => !pr.dismissedFromHome);

  const filterOptions = useMemo(
    () => [
      { id: 'all', label: 'TODOS' },
      { id: 'PERSONAL', label: 'PERSONALES' },
      { id: 'PRIVATE', label: 'PRIVADOS' },
      ...groups.map((g) => ({ id: g.id, label: g.name.toUpperCase() })),
    ],
    [groups]
  );

  const filteredItems = useMemo(() => {
    return todayItems.filter((it) => {
      if (filter === 'all') return true;
      if (filter === 'PRIVATE') return it.habit.habit_scope === 'PRIVATE';
      if (filter === 'PERSONAL') return it.habit.habit_scope === 'PERSONAL';
      return it.habit.group_id === filter;
    });
  }, [todayItems, filter]);

  // First group progress strip
  const featuredGroup = groups[0] ?? null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor="transparent"
            colors={['transparent']}
            progressBackgroundColor="transparent"
            progressViewOffset={-160}
          />
        }
      >
        {/* Shared Header across all tabs */}
        <ScreenHeader
          title="Hoy"
          rightSlot={
            <>
              <Pressable
                onPress={() => router.push('/create-habit')}
                style={[styles.newBtn, { backgroundColor: p.accent }]}
                accessibilityLabel="Crear nuevo hábito"
              >
                <Plus size={15} color={p.onAccent} strokeWidth={ICON_STROKE} />
                <Text style={[styles.newBtnText, { color: p.onAccent }]}>Nuevo</Text>
              </Pressable>

              <Pressable
                onPress={() => void handleOpenBell()}
                style={[
                  styles.bellBtn,
                  { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
                ]}
                accessibilityLabel="Abrir notificaciones"
              >
                <Bell size={18} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                {unreadCount > 0 ? (
                  <View style={[styles.bellBadge, { backgroundColor: p.contrastBase }]}>
                    <Text style={[styles.bellBadgeText, { color: p.onContrast }]}>
                      {unreadCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            </>
          }
        />

        <PixelRefreshBanner visible={refreshing} label="SYNC HOY" />

        {missingCriticalPerms ? (
          <Pressable
            onPress={() => router.push('/(auth)/permissions-onboarding')}
            style={[
              styles.permBanner,
              {
                backgroundColor: p.contrastSoft,
                borderColor: p.contrastBase,
              },
            ]}
          >
            <ShieldAlert size={16} color={p.contrastBase} strokeWidth={ICON_STROKE} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.permTitle, { color: p.contrastBase }]}>
                Notificaciones o alarmas bloqueadas
              </Text>
              <Text style={[styles.permSub, { color: p.textSecondary }]}>
                Toca aquí para activar permisos críticos y pantalla completa.
              </Text>
            </View>
            <Text style={[styles.eyebrow, { color: p.contrastBase }]}>ACTIVAR</Text>
          </Pressable>
        ) : null}

        {/* Hero: Large % + 8-week GitHub-style matrix */}
        <View style={[styles.hero, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.heroTop}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              CUMPLIMIENTO HOY
            </Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {doneCount} / {totalCount} HECHOS
            </Text>
          </View>

          <View style={styles.heroValueRow}>
            <Text style={[styles.heroPct, { color: p.textPrimary }]}>{pct}%</Text>
            <Text style={[styles.heroSub, { color: p.textSecondary }]}>
              {totalCount === 0
                ? 'Sin hábitos programados hoy'
                : remaining === 0
                ? 'Día completado'
                : `${remaining} pendiente${remaining > 1 ? 's' : ''}`}
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: p.borderHairline }]}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: p.accent, width: `${pct}%` },
              ]}
            />
          </View>

          <DotMatrixHeatmap levels={heatmap} />
        </View>

        {/* Dismissible Group Habit Proposals */}
        {visibleProposals.length > 0 ? (
          <View style={styles.proposalStack}>
            {visibleProposals.map((pr) => (
              <ProposalBanner
                key={pr.habit.id}
                proposal={pr}
                busy={busyProposalId === pr.habit.id}
                onApprove={(id) => void handleProposalVote(id, 'APPROVED')}
                onReject={(id) => void handleProposalVote(id, 'REJECTED')}
                onDismissForNow={(prop) => void handleDismissProposal(prop)}
              />
            ))}
          </View>
        ) : null}

        {/* Featured Group Daily Progress (no private habits exposed) */}
        {featuredGroup ? (
          <View style={[styles.groupBand, { borderBottomColor: p.borderHairline }]}>
            <View style={styles.heroTop}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                {featuredGroup.name.toUpperCase()} · HOY
              </Text>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                SIN PRIVADOS
              </Text>
            </View>
            <View style={styles.memberGrid}>
              {featuredGroup.members.map((m) => {
                const stats = memberTotals.get(m.user_id) ?? {
                  completed: 0,
                  total: 0,
                  hasFail: false,
                };
                const mPct =
                  stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
                const label = m.user_id === session?.user.id ? 'Tú' : m.display_name.split(' ')[0];
                return (
                  <View key={m.user_id} style={styles.memberCol}>
                    <View style={styles.memberTop}>
                      <Text style={[styles.memberName, { color: p.textPrimary }]} numberOfLines={1}>
                        {label}
                      </Text>
                      <Text style={[styles.memberPct, { color: p.textSecondary }]}>
                        {mPct}%
                      </Text>
                    </View>
                    <View style={[styles.memberBar, { backgroundColor: p.borderHairline }]}>
                      <View
                        style={{
                          height: '100%',
                          width: `${stats.hasFail ? 100 : mPct}%`,
                          backgroundColor: stats.hasFail ? p.contrastBase : p.accent,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filterOptions.map((opt) => {
            const active = filter === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setFilter(opt.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? p.accent : 'transparent',
                    borderColor: active ? p.accent : p.borderHairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? p.onAccent : p.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Routine Cards */}
        <View style={styles.routineStack}>
          {filteredItems.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                No hay hábitos en esta vista
              </Text>
              <Text style={[styles.emptyBody, { color: p.textSecondary }]}>
                Toca “+ Nuevo” para crear un hábito Personal, Privado (máx. 3) o
                proponer uno Grupal por consenso.
              </Text>
            </View>
          ) : (
            filteredItems.map((it) => (
              <HabitRoutineCard
                key={it.habit.id}
                item={it}
                onPressEvidence={handleEvidencePress}
              />
            ))
          )}
        </View>
      </ScrollView>

      <NotificationBellModal
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        items={notifications}
        proposals={proposals}
        onApproveProposal={(id) => void handleProposalVote(id, 'APPROVED')}
        onRejectProposal={(id) => void handleProposalVote(id, 'REJECTED')}
      />

      <ProofCameraModal
        visible={evidenceTarget !== null}
        item={evidenceTarget}
        onClose={() => setEvidenceTarget(null)}
        onUploaded={() => {
          if (evidenceTarget?.log?.id) {
            void cancelAlarmForLog(evidenceTarget.log.id);
          }
          void loadData();
          Alert.alert(
            'Evidencia subida',
            'Tu hábito quedó completado y se cancelaron las alarmas pendientes.'
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 28 },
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
  progressFill: { height: '100%' },
  proposalStack: {
    paddingTop: 14,
    gap: 10,
  },
  groupBand: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  memberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  memberCol: {
    minWidth: 68,
    flex: 1,
    gap: 5,
  },
  memberTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  memberName: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  memberPct: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  memberBar: {
    height: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  filterRow: {
    paddingTop: 14,
    paddingBottom: 12,
    gap: 6,
  },
  filterPill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  routineStack: {
    gap: 10,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 18,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  emptyBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  permBanner: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  permTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansSm,
  },
  permSub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
});
