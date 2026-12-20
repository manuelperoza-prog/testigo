import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LogOut, ShieldCheck } from 'lucide-react-native';
import { supabase } from '@/src/lib/supabase';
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

  async function handleThemeChange(pref: ThemePreference) {
    setThemePreference(pref);
    if (session?.user) {
      await supabase
        .from('profiles')
        .update({ theme_preference: pref })
        .eq('id', session.user.id);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const displayName =
    profile?.display_name ??
    session?.user?.email?.split('@')[0] ??
    'Usuario';
  const email = profile?.email ?? session?.user?.email ?? '';
  const initial = displayName.charAt(0).toUpperCase() || 'T';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            REGLAS · GRUPOS · TEMA
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>Perfil</Text>
        </View>

        <View
          style={[styles.profileRow, { borderBottomColor: p.borderHairline }]}
        >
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
              {
                backgroundColor: p.bgElevated,
                borderColor: p.borderHairline,
              },
            ]}
          >
            {THEME_OPTIONS.map((opt) => {
              const active = themePreference === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => void handleThemeChange(opt.key)}
                  style={[
                    styles.segBtn,
                    active && { backgroundColor: p.accent },
                  ]}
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

        {/* Groups & Friends placeholders for Phase 2 */}
        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.sectionHead}>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              MIS GRUPOS
            </Text>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              0 / 3 · MÁX. 5 PERSONAS
            </Text>
          </View>
          <Text style={[styles.sub, { color: p.textSecondary }]}>
            En la Fase 2 podrás crear grupos con código único TST-XXXX, unirte
            por código y ver tus amigos derivados automáticamente.
          </Text>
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

        {/* Sign Out */}
        <Pressable
          onPress={() => void handleSignOut()}
          style={[
            styles.signOutBtn,
            {
              backgroundColor: p.contrastSoft,
              borderColor: p.contrastBase,
            },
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
