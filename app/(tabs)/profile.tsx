import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { LogOut, Pencil, Plus, RefreshCw, Share2, ShieldCheck, Trash2 } from 'lucide-react-native';
import { ConfirmModal } from '@/src/components/ConfirmModal';
import { DotLoader, PixelRefreshBanner } from '@/src/components/DotLoader';
import { EditHabitModal } from '@/src/components/EditHabitModal';
import { EditProfileModal } from '@/src/components/EditProfileModal';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { UpdateAvailableModal } from '@/src/components/UpdateAvailableModal';
import { supabase } from '@/src/lib/supabase';
import {
  cancelAlarmForLog,
  syncTodayAlarmsAndWidget,
} from '@/src/services/alarmSyncService';
import {
  deleteHabit,
  fetchOwnedHabits,
  fetchTodayDashboard,
  type HabitRow,
} from '@/src/services/habitService';
import { formatShortTime } from '@/src/utils/dates';
import {
  checkForAppUpdate,
  getCurrentAppVersion,
  type UpdateCheckResult,
} from '@/src/services/updateService';
import {
  createGroup,
  fetchMyGroupsAndFriends,
  joinGroupByCode,
  leaveGroup,
  type FriendSummary,
  type GroupWithMembers,
} from '@/src/services/groupService';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO, type ThemePreference } from '@/src/theme/tokens';

const THEME_OPTIONS: { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'ALABASTER' },
  { key: 'dark', label: 'OBSIDIAN' },
  { key: 'system', label: 'SISTEMA' },
];

export default function ProfileScreen() {
  const p = usePalette();
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const profile = useAppStore((s) => s.profile);
  const setProfile = useAppStore((s) => s.setProfile);
  const themePreference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [privateCount, setPrivateCount] = useState(0);
  const [newGroupName, setNewGroupName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [leaveTarget, setLeaveTarget] = useState<GroupWithMembers | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [ownedHabits, setOwnedHabits] = useState<HabitRow[]>([]);
  const [editHabitTarget, setEditHabitTarget] = useState<HabitRow | null>(null);
  const [deleteHabitTarget, setDeleteHabitTarget] = useState<HabitRow | null>(null);
  const [deletingHabit, setDeletingHabit] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!session?.user) return;
    try {
      const [grpData, privRes, profRes, myHabits] = await Promise.all([
        fetchMyGroupsAndFriends(session.user.id),
        supabase
          .from('habits')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', session.user.id)
          .eq('habit_scope', 'PRIVATE')
          .eq('active', true),
        supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle(),
        fetchOwnedHabits(session.user.id),
      ]);
      setGroups(grpData.groups);
      setFriends(grpData.friends);
      setPrivateCount(privRes.count ?? 0);
      setOwnedHabits(myHabits);
      if (profRes.data) setProfile(profRes.data);
    } catch (err) {
      console.warn('Error fetching profile data:', err);
    }
  }, [session?.user, setProfile]);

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

  async function handleThemeChange(pref: ThemePreference) {
    setThemePreference(pref);
    if (session?.user) {
      await supabase
        .from('profiles')
        .update({ theme_preference: pref })
        .eq('id', session.user.id);
    }
  }

  async function handleToggleEmailFallback(nextVal: boolean) {
    if (!session?.user || !profile) return;
    setProfile({ ...profile, email_fallback_enabled: nextVal });
    const { error } = await supabase
      .from('profiles')
      .update({ email_fallback_enabled: nextVal })
      .eq('id', session.user.id);
    if (error) {
      setProfile({ ...profile, email_fallback_enabled: !nextVal });
      setFeedback({ kind: 'error', text: error.message });
    }
  }

  async function handleCreateGroup() {
    if (!session?.user) return;
    setFeedback(null);
    if (!newGroupName.trim()) {
      setFeedback({ kind: 'error', text: 'Escribe el nombre de tu nuevo grupo.' });
      return;
    }
    setBusy(true);
    try {
      const g = await createGroup(newGroupName, session.user.id);
      setNewGroupName('');
      await loadData();
      setFeedback({
        kind: 'ok',
        text: `Grupo "${g.name}" creado. Comparte el código ${g.invite_code} (máx. 5 personas).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo crear el grupo.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinGroup() {
    setFeedback(null);
    if (!joinCode.trim()) {
      setFeedback({ kind: 'error', text: 'Ingresa un código de invitación (ej. TST-6AM1).' });
      return;
    }
    setBusy(true);
    try {
      const g = await joinGroupByCode(joinCode);
      setJoinCode('');
      await loadData();
      setFeedback({
        kind: 'ok',
        text: `Te uniste a "${g?.name ?? 'tu grupo'}".`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo unir al grupo.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirmLeave() {
    if (!session?.user || !leaveTarget) return;
    setLeaving(true);
    setFeedback(null);
    try {
      await leaveGroup(leaveTarget.id, session.user.id);
      const name = leaveTarget.name;
      setLeaveTarget(null);
      await loadData();
      setFeedback({ kind: 'ok', text: `Saliste del grupo "${name}".` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo salir del grupo.',
      });
      setLeaveTarget(null);
    } finally {
      setLeaving(false);
    }
  }

  async function shareCode(group: GroupWithMembers) {
    try {
      await Share.share({
        message: `Únete a mi grupo "${group.name}" en Testigo con el código: ${group.invite_code}`,
      });
    } catch {
      setFeedback({
        kind: 'ok',
        text: `Código del grupo "${group.name}": ${group.invite_code}`,
      });
    }
  }

  async function handleCheckUpdate() {
    setCheckingUpdate(true);
    setFeedback(null);
    const res = await checkForAppUpdate();
    setCheckingUpdate(false);
    if (res.hasUpdate) {
      setUpdateInfo(res);
      setUpdateModalOpen(true);
    } else if (res.message) {
      setFeedback({
        kind: res.status === 'up_to_date' ? 'ok' : 'error',
        text: res.message,
      });
    }
  }

  async function syncAlarmsAfterHabitChange(cancelledLogIds: string[] = []) {
    if (!session?.user) return;
    for (const lid of cancelledLogIds) {
      await cancelAlarmForLog(lid);
    }
    try {
      const nameMap = new Map(groups.map((g) => [g.id, g.name]));
      const dash = await fetchTodayDashboard(session.user.id, nameMap);
      await syncTodayAlarmsAndWidget({
        items: dash.todayItems,
        widgetDarkMode: p.mode === 'dark',
      });
    } catch {
      // non-fatal background sync
    }
  }

  async function confirmDeleteHabit() {
    if (!session?.user || !deleteHabitTarget) return;
    setDeletingHabit(true);
    setFeedback(null);
    try {
      const logIds = await deleteHabit(deleteHabitTarget.id, session.user.id);
      const removedTitle = deleteHabitTarget.title;
      setDeleteHabitTarget(null);
      await loadData();
      await syncAlarmsAfterHabitChange(logIds);
      setFeedback({ kind: 'ok', text: `Hábito "${removedTitle}" eliminado.` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el hábito.',
      });
      setDeleteHabitTarget(null);
    } finally {
      setDeletingHabit(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const displayName =
    profile?.display_name ?? session?.user?.email?.split('@')[0] ?? 'Usuario';
  const email = profile?.email ?? session?.user?.email ?? '';
  const initial = displayName.charAt(0).toUpperCase() || 'T';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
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
        <ScreenHeader title="Perfil" />

        <PixelRefreshBanner visible={refreshing} label="SYNC PERFIL" />

        {/* Profile identity + streaks */}
        <View style={[styles.profileRow, { borderBottomColor: p.borderHairline }]}>
          <View style={[styles.avatar, { backgroundColor: p.accent }]}>
            <Text style={[styles.avatarText, { color: p.onAccent }]}>
              {initial}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={[styles.name, { color: p.textPrimary }]}>
              {displayName}
            </Text>
            <Text style={[styles.sub, { color: p.textSecondary }]}>{email}</Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {profile?.timezone ?? 'America/Caracas'}
            </Text>
          </View>
          <Pressable
            onPress={() => setEditProfileOpen(true)}
            hitSlop={8}
            style={[
              styles.editBtn,
              { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
            ]}
          >
            <Pencil size={13} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.editBtnText, { color: p.textPrimary }]}>
              EDITAR
            </Text>
          </Pressable>
        </View>

        {/* Compact System Metrics */}
        <View style={[styles.metricsStrip, { borderBottomColor: p.borderHairline }]}>
          <View style={[styles.metricCell, { borderRightColor: p.borderHairline }]}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>MEJOR RACHA</Text>
            <Text style={[styles.metricVal, { color: p.accent }]}>
              {profile?.best_streak ?? 0}D
            </Text>
          </View>
          <View style={[styles.metricCell, { borderRightColor: p.borderHairline }]}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>PRIVADOS</Text>
            <Text style={[styles.metricVal, { color: p.textPrimary }]}>
              {privateCount}/3
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>GRUPOS</Text>
            <Text style={[styles.metricVal, { color: p.textPrimary }]}>
              {groups.length}/3
            </Text>
          </View>
        </View>

        {/* Theme Switcher */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>APARIENCIA</Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>PERSISTENTE</Text>
          </View>

          <View
            style={[
              styles.segWrap,
              { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
            ]}
          >
            {THEME_OPTIONS.map((opt) => {
              const active = themePreference === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => void handleThemeChange(opt.key)}
                  style={[styles.segBtn, active && { backgroundColor: p.accent }]}
                >
                  <Text
                    style={[
                      styles.segText,
                      { color: active ? p.onAccent : p.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Groups (max 3 groups / max 5 members) */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>MIS GRUPOS</Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {groups.length} / 3 · MÁX. 5 PERSONAS
            </Text>
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedbackBar,
                {
                  backgroundColor:
                    feedback.kind === 'error' ? p.contrastSoft : p.accentSoft,
                  borderLeftColor:
                    feedback.kind === 'error' ? p.contrastBase : p.accent,
                },
              ]}
            >
              <Text
                style={[
                  styles.feedbackText,
                  {
                    color:
                      feedback.kind === 'error' ? p.contrastBase : p.accent,
                  },
                ]}
              >
                {feedback.text}
              </Text>
            </View>
          ) : null}

          {groups.length === 0 ? (
            <Text style={[styles.sub, { color: p.textSecondary }]}>
              No perteneces a ningún grupo aún. Crea uno o únete con un código.
            </Text>
          ) : (
            groups.map((g) => (
              <View
                key={g.id}
                style={[
                  styles.groupCard,
                  { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
                ]}
              >
                <View style={styles.groupTop}>
                  <Text style={[styles.groupName, { color: p.textPrimary }]}>
                    {g.name}
                  </Text>
                  <Pressable
                    onPress={() => void shareCode(g)}
                    style={[
                      styles.codePill,
                      { backgroundColor: p.bgCanvas, borderColor: p.borderStrong },
                    ]}
                  >
                    <Text style={[styles.codeText, { color: p.textPrimary }]}>
                      {g.invite_code}
                    </Text>
                    <Share2 size={12} color={p.accent} strokeWidth={ICON_STROKE} />
                  </Pressable>
                </View>
                <Text style={[styles.sub, { color: p.textSecondary }]}>
                  {g.members.length}/5 miembros:{' '}
                  {g.members.map((m) => m.display_name).join(', ')}
                </Text>
                <View style={styles.groupFoot}>
                  <Pressable
                    onPress={() => setLeaveTarget(g)}
                    style={[styles.leaveBtn, { borderColor: p.borderHairline }]}
                  >
                    <Text style={[styles.leaveText, { color: p.contrastBase }]}>
                      SALIR DEL GRUPO
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}

          {/* Create group */}
          <View style={styles.inlineForm}>
            <TextInput
              value={newGroupName}
              onChangeText={setNewGroupName}
              placeholder="Nombre del nuevo grupo"
              placeholderTextColor={p.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: p.bgElevated,
                  borderColor: p.borderStrong,
                  color: p.textPrimary,
                },
              ]}
            />
            <Pressable
              disabled={busy}
              onPress={() => void handleCreateGroup()}
              style={[styles.inlineBtn, { backgroundColor: p.accent }]}
            >
              {busy ? (
                <DotLoader color={p.onAccent} />
              ) : (
                <>
                  <Plus size={14} color={p.onAccent} strokeWidth={ICON_STROKE} />
                  <Text style={[styles.inlineBtnText, { color: p.onAccent }]}>
                    Crear
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Join by code */}
          <View style={styles.inlineForm}>
            <TextInput
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="Código (ej. TST-6AM1)"
              placeholderTextColor={p.textMuted}
              autoCapitalize="characters"
              style={[
                styles.input,
                {
                  backgroundColor: p.bgElevated,
                  borderColor: p.borderStrong,
                  color: p.textPrimary,
                  fontFamily: TYPO.family.mono,
                },
              ]}
            />
            <Pressable
              disabled={busy}
              onPress={() => void handleJoinGroup()}
              style={[styles.inlineBtnLine, { borderColor: p.borderStrong }]}
            >
              <Text style={[styles.inlineBtnText, { color: p.textPrimary }]}>
                Unirme
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Derived Friends List */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>AMIGOS</Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              POR GRUPOS COMPARTIDOS
            </Text>
          </View>
          {friends.length === 0 ? (
            <Text style={[styles.sub, { color: p.textSecondary }]}>
              Tus amigos aparecen automáticamente al compartir al menos un grupo.
            </Text>
          ) : (
            <View style={styles.friendsWrap}>
              {friends.map((f) => (
                <View
                  key={f.user_id}
                  style={[
                    styles.friendPill,
                    { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
                  ]}
                >
                  <Text style={[styles.friendText, { color: p.textPrimary }]}>
                    {f.display_name} · {f.current_streak}D
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Alert Settings */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            ALERTAS Y RESPALDO
          </Text>
          <View style={styles.settingRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.settingTitle, { color: p.textPrimary }]}>
                Correo de respaldo ante fallos
              </Text>
              <Text style={[styles.sub, { color: p.textSecondary }]}>
                Envía aviso por correo si incumples en T+150 min
              </Text>
            </View>
            <Switch
              value={profile?.email_fallback_enabled ?? true}
              onValueChange={(v) => void handleToggleEmailFallback(v)}
              trackColor={{ false: p.borderStrong, true: p.accent }}
              thumbColor={p.onAccent}
            />
          </View>
        </View>

        {/* Permissions review */}
        <Pressable
          onPress={() => router.push('/(auth)/permissions-onboarding')}
          style={[styles.linkRow, { borderBottomColor: p.borderHairline }]}
        >
          <View style={styles.linkLeft}>
            <ShieldCheck size={18} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.linkText, { color: p.textPrimary }]}>
              Permisos críticos del sistema
            </Text>
          </View>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>VER</Text>
        </Pressable>

        {/* Version & GitHub Releases Update Checker */}
        <Pressable
          disabled={checkingUpdate}
          onPress={() => void handleCheckUpdate()}
          style={[styles.linkRow, { borderBottomColor: p.borderHairline }]}
        >
          <View style={styles.linkLeft}>
            <RefreshCw size={18} color={p.accent} strokeWidth={ICON_STROKE} />
            <View>
              <Text style={[styles.linkText, { color: p.textPrimary }]}>
                Buscar actualizaciones
              </Text>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                TESTIGO v{getCurrentAppVersion()} · GITHUB RELEASES
              </Text>
            </View>
          </View>
          {checkingUpdate ? (
            <DotLoader color={p.accent} />
          ) : (
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>REVISAR</Text>
          )}
        </Pressable>

        {/* My Habits management (edit / delete) right above Sign Out */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>MIS HÁBITOS</Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {ownedHabits.length} CREADOS
            </Text>
          </View>

          {ownedHabits.length === 0 ? (
            <Text style={[styles.sub, { color: p.textSecondary }]}>
              No has creado hábitos todavía. Toca "+ Nuevo" en la pestaña Hoy.
            </Text>
          ) : (
            ownedHabits.map((h) => {
              const scopeTag =
                h.habit_scope === 'PRIVATE'
                  ? 'PRIVADO'
                  : h.habit_scope === 'PERSONAL'
                  ? 'PERSONAL'
                  : 'GRUPAL';
              const dayNames = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
              const daysSummary =
                h.days_of_week.length === 7
                  ? 'TODOS LOS DÍAS'
                  : h.days_of_week.map((d) => dayNames[d] ?? '').join(' ');

              return (
                <View
                  key={h.id}
                  style={[
                    styles.habitRow,
                    {
                      backgroundColor: p.bgElevated,
                      borderColor: p.borderHairline,
                      opacity: h.active ? 1 : 0.65,
                    },
                  ]}
                >
                  <View style={styles.habitLeft}>
                    <Text style={[styles.habitTime, { color: h.active ? p.accent : p.textMuted }]}>
                      {formatShortTime(h.scheduled_time)}
                    </Text>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[styles.habitTitle, { color: p.textPrimary }]}
                        numberOfLines={1}
                      >
                        {h.title}
                      </Text>
                      <Text style={[styles.eyebrow, { color: p.textMuted }]} numberOfLines={1}>
                        {scopeTag} · {h.active ? daysSummary : 'PAUSADO'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.habitActions}>
                    <Pressable
                      onPress={() => setEditHabitTarget(h)}
                      hitSlop={6}
                      accessibilityLabel={`Editar ${h.title}`}
                      style={[
                        styles.habitActionBtn,
                        { backgroundColor: p.bgCanvas, borderColor: p.borderStrong },
                      ]}
                    >
                      <Pencil size={14} color={p.accent} strokeWidth={ICON_STROKE} />
                    </Pressable>
                    <Pressable
                      onPress={() => setDeleteHabitTarget(h)}
                      hitSlop={6}
                      accessibilityLabel={`Eliminar ${h.title}`}
                      style={[
                        styles.habitActionBtn,
                        { backgroundColor: p.contrastSoft, borderColor: p.contrastBase },
                      ]}
                    >
                      <Trash2 size={14} color={p.contrastBase} strokeWidth={ICON_STROKE} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Sign Out */}
        <Pressable
          onPress={() => void handleSignOut()}
          style={[
            styles.signOutBtn,
            { backgroundColor: p.contrastSoft, borderColor: p.contrastBase },
          ]}
        >
          <LogOut size={16} color={p.contrastBase} strokeWidth={ICON_STROKE} />
          <Text style={[styles.signOutText, { color: p.contrastBase }]}>
            Cerrar sesión
          </Text>
        </Pressable>
      </ScrollView>

      {/* Cross-platform Leave Group Confirmation Modal */}
      <ConfirmModal
        visible={leaveTarget !== null}
        title={leaveTarget ? `Salir de ${leaveTarget.name}` : 'Salir del grupo'}
        message="Dejarás de ver los hábitos grupales, las votaciones y el feed compartido de este grupo."
        confirmLabel="Sí, salir"
        destructive
        busy={leaving}
        onCancel={() => setLeaveTarget(null)}
        onConfirm={() => void confirmLeave()}
      />

      <ConfirmModal
        visible={deleteHabitTarget !== null}
        title={
          deleteHabitTarget
            ? `Eliminar "${deleteHabitTarget.title}"`
            : 'Eliminar hábito'
        }
        message="Se eliminará el hábito junto con su historial y se cancelarán las alarmas pendientes."
        confirmLabel="Sí, eliminar"
        destructive
        busy={deletingHabit}
        onCancel={() => setDeleteHabitTarget(null)}
        onConfirm={() => void confirmDeleteHabit()}
      />

      {session?.user ? (
        <EditHabitModal
          visible={editHabitTarget !== null}
          habit={editHabitTarget}
          userId={session.user.id}
          onClose={() => setEditHabitTarget(null)}
          onSaved={(cancelledIds) => {
            setFeedback({ kind: 'ok', text: 'Hábito actualizado correctamente.' });
            void loadData();
            void syncAlarmsAfterHabitChange(cancelledIds);
          }}
        />
      ) : null}

      <UpdateAvailableModal
        visible={updateModalOpen}
        update={updateInfo}
        onClose={() => setUpdateModalOpen(false)}
      />

      {session?.user ? (
        <EditProfileModal
          visible={editProfileOpen}
          userId={session.user.id}
          profile={profile}
          email={email}
          onClose={() => setEditProfileOpen(false)}
          onSaved={(updated) => {
            setProfile(updated);
            setFeedback({ kind: 'ok', text: 'Información de perfil actualizada.' });
            void loadData();
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 18,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  profileInfo: { flex: 1, gap: 2 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  editBtnText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  name: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  sub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  metricsStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  metricCell: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'transparent',
    gap: 4,
  },
  metricVal: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  segWrap: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  segText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  feedbackBar: {
    borderLeftWidth: 3,
    padding: 10,
    borderRadius: 4,
  },
  feedbackText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  groupTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  groupName: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    flex: 1,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  codeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  groupFoot: {
    paddingTop: 6,
    alignItems: 'flex-end',
  },
  leaveBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  leaveText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  inlineForm: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  inlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  inlineBtnLine: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inlineBtnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  friendsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  friendPill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  friendText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  linkRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  habitRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  habitLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  habitTime: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  habitTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  habitActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  habitActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutBtn: {
    marginTop: 22,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
