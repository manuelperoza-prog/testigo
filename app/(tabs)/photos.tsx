import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, ShieldAlert } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function PhotosScreen() {
  const p = usePalette();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            SOLO LECTURA · VOTACIÓN 12H
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>Fotos</Text>
        </View>

        <View
          style={[
            styles.failPreview,
            {
              backgroundColor: p.contrastSoft,
              borderLeftColor: p.contrastBase,
            },
          ]}
        >
          <View style={styles.failHead}>
            <ShieldAlert size={14} color={p.contrastBase} strokeWidth={ICON_STROKE} />
            <Text style={[styles.eyebrow, { color: p.contrastBase }]}>
              TARJETA GRANDE DE FALLO · EJEMPLO
            </Text>
          </View>
          <Text style={[styles.failTitle, { color: p.textPrimary }]}>
            Sin fallos registrados aún
          </Text>
          <Text style={[styles.body, { color: p.textSecondary }]}>
            En la Fase 3 verás aquí el feed cronológico de evidencias (WebP
            comprimido), votación de 12 horas (Cumplió / Trampa) y las tarjetas
            críticas generadas por timeout o rechazo grupal.
          </Text>
        </View>

        <View style={[styles.empty, { borderTopColor: p.borderHairline }]}>
          <Camera size={22} color={p.accent} strokeWidth={ICON_STROKE} />
          <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
            La subida ocurre siempre en Hoy
          </Text>
          <Text style={[styles.bodyCenter, { color: p.textSecondary }]}>
            Esta pestaña es exclusiva para auditar evidencias, revisar tus
            registros privados y votar en los grupos.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 28 },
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
  failPreview: {
    marginTop: 18,
    padding: 16,
    borderLeftWidth: 3,
    borderRadius: 6,
    gap: 6,
  },
  failHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  failTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  body: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  empty: {
    marginTop: 22,
    paddingTop: 24,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  bodyCenter: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    textAlign: 'center',
    lineHeight: 19,
  },
});
