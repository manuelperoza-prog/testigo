import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { usePalette } from '@/src/theme/usePalette';
import { TYPO } from '@/src/theme/tokens';

interface DotMatrixHeatmapProps {
  /** Array of 56 intensity values (0..3) representing the last 8 weeks */
  levels: number[];
}

export function DotMatrixHeatmap({ levels }: DotMatrixHeatmapProps) {
  const p = usePalette();
  const cols = 14;
  const rows: number[][] = [];
  for (let i = 0; i < levels.length; i += cols) {
    rows.push(levels.slice(i, i + cols));
  }

  const getColor = (level: number) => {
    if (level >= 3) return p.accent;
    if (level === 2) return p.accent65;
    if (level === 1) return p.accent35;
    return p.accentSoft;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: p.textMuted }]}>
          CONSTANCIA · 8 SEMANAS
        </Text>
        <View style={styles.legend}>
          <Text style={[styles.legendText, { color: p.textMuted }]}>–</Text>
          {[0, 1, 2, 3].map((lvl) => (
            <View
              key={lvl}
              style={[styles.legendDot, { backgroundColor: getColor(lvl) }]}
            />
          ))}
          <Text style={[styles.legendText, { color: p.textMuted }]}>+</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.row}>
            {row.map((lvl, cIdx) => {
              const isToday =
                rIdx === rows.length - 1 && cIdx === row.length - 1;
              return (
                <View
                  key={cIdx}
                  style={[
                    styles.cell,
                    { backgroundColor: getColor(lvl) },
                    isToday && {
                      borderWidth: 1,
                      borderColor: p.textPrimary,
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  grid: {
    gap: 5,
  },
  row: {
    flexDirection: 'row',
    gap: 5,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 3,
  },
});
