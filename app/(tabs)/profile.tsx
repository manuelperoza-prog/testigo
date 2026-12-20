import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { AlertTriangle, LogOut, Plus, Share2, ShieldCheck } from 'lucide-react-native';
import { supabase } from '@/src/lib/supabase';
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
  const themePreference = useAppStore((s) => s.themePreference);
  const setThemePreference = useAppStore((s) => s.setThemePreference);

  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [groupError, setGroupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadGroups = useCallback(async () => {
    if (!session?.user) return;
    try {
      const res = await fetchMyGroupsAndFriends(session.user.id);
      setGroups(res.groups);
      setFriends(res.friends);
    } catch (err) {
      console.warn('Error fetching groups:', err);
    }
  }, [session?.user]);

  useFocusEffect(
    useCallback(() => {
      void loadGroups();
    }, [loadGroups])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadGroups();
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

  async function handleCreateGroup() {
    if (!session?.user) return;
    setGroupError(null);
    if (!newGroupName.trim()) {
      setGroupError('Escribe el nombre de tu nuevo grupo.');
      return;
    }
    setBusy(true);
    try {
      const g = await createGroup(newGroupName, session.user.id);
      setNewGroupName('');
      await loadGroups();
      Alert.alert(
        'Grupo creado',
        `Comparte el código ${g.invite_code} (máximo 5 personas).`
      );
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : 'No se pudo crear el grupo.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinGroup() {
    setGroupError(null);
    if (!joinCode.trim()) {
      setGroupError('Ingresa un código de invitación (ej. TST-8K4P).');
      return;
    }
    setBusy(true);
    try {
      const g = await joinGroupByCode(joinCode);
      setJoinCode('');
      await loadGroups();
      Alert.alert('Unido al grupo', `Ahora eres parte de "${g?.name ?? 'tu grupo'}".`);
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : 'No se pudo unir al grupo.');
    } finally {
      setBusy(false);
    }
  }

  function confirmLeaveGroup(g: GroupWithMembers) {
    if (!session?.user) return;
    Alert.alert(
      `Salir de ${g.name}`,
      'Dejarás de ver los hábitos grupales y el feed compartido.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Salir',
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveGroup(g.id, session.user.id);
              await loadGroups();
            } catch (err) {
              setGroupError(err instanceof Error ? err.message : 'Error al salir.');
            }
          },
        },
      ]
    );
  }

  async function shareCode(group: GroupWithMembers) {
    try {
      await Share.share({
        message: `Únete a mi grupo "${group.name}" en Testigo con el código: ${group.invite_code}`,
      });
    } catch {
      // cancelled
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
            tintColor={p.accent}
          />
        }
      >
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            REGLAS · GRUPOS · TEMA
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>Perfil</Text>
        </View>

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
              {profile?.timezone ?? 'America/Caracas'} · RACHA{' '}
              {profile?.current_streak ?? 0}D
            </Text>
          </View>
        </View>

        {/* Theme Switcher */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              APARIENCIA
            </Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              PERSISTENTE
            </Text>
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
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              MIS GRUPOS
            </Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {groups.length} / 3 · MÁX. 5 PERSONAS
            </Text>
          </View>

          {groupError ? (
            <View
              style={[
                styles.errorBar,
                { backgroundColor: p.contrastSoft, borderLeftColor: p.contrastBase },
              ]}
            >
              <Text style={[styles.errorText, { color: p.contrastBase }]}>
                {groupError}
              </Text>
            </View>
          ) : null}

          {groups.map((g) => (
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
                <Pressable onPress={() => confirmLeaveGroup(g)}>
                  <Text style={[styles.leaveText, { color: p.contrastBase }]}>
                    Salir del grupo
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}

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
                <ActivityIndicator color={p.onAccent} size="small" />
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
              placeholder="Código (ej. TST-8K4P)"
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

        {/* Permissions review */}
        <Pressable
          onPress={() => router.push('/(auth)/permissions-onboarding')}
          style={[styles.linkRow, { borderBottomColor: p.borderHairline }]}
        >
          <View style={styles.linkLeft}>
            <ShieldCheck size={18} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.linkText, { color: p.textPrimary }]}>
              Revisar permisos críticos del SO
            </Text>
          </View>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>VER</Text>
        </Pressable>

        {/* Test T+120m Alarm Takeover */}
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/alarm-takeover',
              params: {
                title: 'Simulación: Leer 20 páginas',
                groupName: 'Escuadrón Demo',
              },
            })
          }
          style={[styles.linkRow, { borderBottomColor: p.borderHairline }]}
        >
          <View style={styles.linkLeft}>
            <AlertTriangle size={18} color={p.contrastBase} strokeWidth={ICON_STROKE} />
            <Text style={[styles.linkText, { color: p.textPrimary }]}>
              Probar pantalla de alarma T+120m
            </Text>
          </View>
          <Text style={[styles.eyebrow, { color: p.contrastBase }]}>DEMO</Text>
        </Pressable>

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: {
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 4,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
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
  name: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  sub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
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
  errorBar: {
    borderLeftWidth: 3,
    padding: 9,
    borderRadius: 4,
  },
  errorText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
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
    paddingTop: 4,
    alignItems: 'flex-end',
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
