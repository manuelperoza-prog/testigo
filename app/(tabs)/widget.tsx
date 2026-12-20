import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePalette } from '@/src/theme/usePalette';
import { ALABASTER_PALETTE, OBSIDIAN_PALETTE, TYPO } from '@/src/theme/tokens';

export default function WidgetScreen() {
  const p = usePalette();
  const [darkWidget, setDarkWidget] = useState(p.mode === 'dark');
  const w = darkWidget ? OBSIDIAN_PALETTE : ALABASTER_PALETTE;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            GLANCE (ANDROID) · WIDGETKIT (IOS)
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>Widget</Text>
        </View>

        <View
          style={[
            styles.stage,
            {
              backgroundColor: p.bgElevated,
              borderColor: p.borderHairline,
            },
          ]}
        >
          <View
            style={[
              styles.widgetCard,
              {
                backgroundColor: w.bgCanvas,
                borderColor: w.borderStrong,
              },
            ]}
          >
            <View style={styles.wTop}>
              <Text style={[styles.eyebrow, { color: w.textSecondary }]}>
                TESTIGO · TODOS
              </Text>
              <View style={[styles.wBadge, { backgroundColor: w.accentSoft }]}>
                <Text style={[styles.eyebrow, { color: w.accent }]}>
                  AL DÍA
                </Text>
              </View>
            </View>

            <View style={styles.wMain}>
              <View>
                <Text style={[styles.wPct, { color: w.accent }]}>0%</Text>
                <Text style={[styles.eyebrow, { color: w.textMuted }]}>
                  0 / 0 HECHOS
                </Text>
              </View>
              <View style={styles.wNext}>
                <Text style={[styles.wNextTitle, { color: w.textPrimary }]}>
                  Sin pendientes
                </Text>
                <Text style={[styles.eyebrow, { color: w.textSecondary }]}>
                  FASE 4 NATIVO
                </Text>
              </View>
            </View>

            <View
              style={[styles.wBar, { backgroundColor: w.accentSoft }]}
            >
              <View
                style={[
                  styles.wBarFill,
                  { backgroundColor: w.accent, width: '0%' },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={[styles.row, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: p.textPrimary }]}>
              Superficie Obsidian en widget
            </Text>
            <Text style={[styles.rowSub, { color: p.textSecondary }]}>
              Vista previa de contraste oscuro / claro
            </Text>
          </View>
          <Switch
            value={darkWidget}
            onValueChange={setDarkWidget}
            trackColor={{ false: p.borderStrong, true: p.accent }}
            thumbColor={p.onAccent}
          />
        </View>

        <Pressable
          style={[styles.cta, { backgroundColor: p.accent }]}
          onPress={() => {}}
        >
          <Text style={[styles.ctaText, { color: p.onAccent }]}>
            Fijar en pantalla de inicio (Fase 4)
          </Text>
        </Pressable>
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
  stage: {
    marginTop: 18,
    padding: 18,
    borderWidth: 1,
    borderRadius: 14,
  },
  widgetCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  wTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  wMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wPct: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotLg,
  },
  wNext: {
    alignItems: 'flex-end',
    gap: 4,
  },
  wNextTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  wBar: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  wBarFill: { height: '100%' },
  row: {
    marginTop: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  rowSub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  cta: {
    marginTop: 18,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
