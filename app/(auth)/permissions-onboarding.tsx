import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

const PERMISSION_ITEMS = [
  { name: 'Notificaciones', desc: 'Recordatorios T-15 hasta T+90 min' },
  { name: 'Alarmas exactas', desc: 'SCHEDULE_EXACT_ALARM (Android) / AlarmKit (iOS)' },
  { name: 'Pantalla completa', desc: 'USE_FULL_SCREEN_INTENT en T+120 min' },
  { name: 'Mostrar sobre otras apps', desc: 'Overlay cuando el dispositivo está desbloqueado' },
  { name: 'Cámara y capturas', desc: 'Evidencia en vivo + validación EXIF ≤ 10 min' },
  { name: 'Exención de batería', desc: 'Evita que Xiaomi/Samsung/Oppo cierren alarmas' },
];

export default function PermissionsOnboardingScreen() {
  const p = usePalette();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.iconRow}>
            <ShieldCheck size={20} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              CONFIGURACIÓN NATIVA · FASE 4
            </Text>
          </View>
          <Text style={[styles.title, { color: p.textPrimary }]}>
            Permisos críticos
          </Text>
          <Text style={[styles.subtitle, { color: p.textSecondary }]}>
            Estos permisos se conectarán a los módulos nativos Kotlin y Swift en
            la Fase 4 para garantizar las alarmas invasivas.
          </Text>
        </View>

        <View style={styles.list}>
          {PERMISSION_ITEMS.map((item) => (
            <View
              key={item.name}
              style={[styles.row, { borderBottomColor: p.borderHairline }]}
            >
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: p.textPrimary }]}>
                  {item.name}
                </Text>
                <Text style={[styles.rowDesc, { color: p.textSecondary }]}>
                  {item.desc}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: p.contrastSoft }]}>
                <Text style={[styles.badgeText, { color: p.contrastBase }]}>
                  FASE 4
                </Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => router.replace('/(tabs)')}
          style={[styles.cta, { backgroundColor: p.accent }]}
        >
          <Text style={[styles.ctaText, { color: p.onAccent }]}>
            Continuar a Testigo
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  header: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    gap: 8,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  subtitle: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  list: {
    marginTop: 8,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  rowDesc: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  cta: {
    marginTop: 22,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
