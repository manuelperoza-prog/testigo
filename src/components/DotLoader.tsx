import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { usePalette } from '@/src/theme/usePalette';
import { TYPO } from '@/src/theme/tokens';

const INLINE_FRAMES = ['[■□□]', '[□■□]', '[□□■]', '[□■□]'];
const BLOCK_STEPS = ['08%', '24%', '49%', '73%', '91%', '99%'];

interface DotLoaderProps {
  /** Compact inline pixel indicator for buttons/rows, or block card for screens/refresh. */
  variant?: 'inline' | 'block';
  color?: string;
  label?: string;
  /** Shows a pulsing pixel-matrix percentage readout (DotGothic16). */
  showPercent?: boolean;
}

export function DotLoader({
  variant = 'inline',
  color,
  label,
  showPercent = false,
}: DotLoaderProps) {
  const p = usePalette();
  const tint = color ?? p.accent;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, variant === 'block' ? 160 : 180);
    return () => clearInterval(id);
  }, [variant]);

  if (variant === 'inline') {
    const frame = INLINE_FRAMES[tick % INLINE_FRAMES.length];
    return (
      <View style={styles.inlineRow}>
        <Text style={[styles.inlineGlyph, { color: tint }]}>{frame}</Text>
        {label ? (
          <Text style={[styles.inlineLabel, { color: tint }]}>{label}</Text>
        ) : null}
      </View>
    );
  }

  const pct = BLOCK_STEPS[Math.min(tick, BLOCK_STEPS.length - 1)];
  const activeCol = tick % 5;

  return (
    <View style={styles.blockWrap}>
      {showPercent ? (
        <Text style={[styles.bigPct, { color: p.textPrimary }]}>{pct}</Text>
      ) : null}
      <View style={styles.matrixRow}>
        {[0, 1, 2, 3, 4].map((i) => {
          const isLead = i === activeCol;
          const isNear = Math.abs(i - activeCol) === 1;
          return (
            <View
              key={i}
              style={[
                styles.pixel,
                {
                  backgroundColor: isLead
                    ? tint
                    : isNear
                      ? p.accentSoft
                      : p.borderStrong,
                  opacity: isLead ? 1 : isNear ? 0.9 : 0.45,
                },
              ]}
            />
          );
        })}
      </View>
      {label ? (
        <Text style={[styles.blockLabel, { color: p.textSecondary }]}>
          {label}
          {'.'.repeat((tick % 3) + 1)}
        </Text>
      ) : null}
    </View>
  );
}

interface PixelRefreshBannerProps {
  visible: boolean;
  label?: string;
}

/**
 * Slim DotGothic16 refresh bar shown under ScreenHeader while pull-to-refresh runs,
 * replacing the generic Android circular spinner aesthetic.
 */
export function PixelRefreshBanner({
  visible,
  label = 'SYNC',
}: PixelRefreshBannerProps) {
  const p = usePalette();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!visible) {
      setTick(0);
      return;
    }
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 110);
    return () => clearInterval(id);
  }, [visible]);

  if (!visible) return null;

  const activeIdx = tick % 6;
  const pct = `${String(Math.min(99, 12 + tick * 17)).padStart(2, '0')}%`;

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
      ]}
    >
      <Text style={[styles.bannerLabel, { color: p.accent }]}>{label}</Text>
      <View style={styles.bannerCells}>
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <View
            key={idx}
            style={[
              styles.bannerPixel,
              {
                backgroundColor:
                  idx === activeIdx
                    ? p.accent
                    : idx < activeIdx
                      ? p.accentSoft
                      : p.borderHairline,
              },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.bannerPct, { color: p.textPrimary }]}>{pct}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inlineGlyph: {
    fontFamily: TYPO.family.dot,
    fontSize: 15,
    lineHeight: 18,
    letterSpacing: 1,
  },
  inlineLabel: {
    fontFamily: TYPO.family.dot,
    fontSize: 13,
    letterSpacing: 0.6,
  },
  blockWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  bigPct: {
    fontFamily: TYPO.family.dot,
    fontSize: 38,
    letterSpacing: 1.5,
  },
  matrixRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  pixel: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  blockLabel: {
    fontFamily: TYPO.family.dot,
    fontSize: 14,
    letterSpacing: 1.2,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 10,
  },
  bannerLabel: {
    fontFamily: TYPO.family.dot,
    fontSize: 13,
    letterSpacing: 1,
  },
  bannerCells: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
  },
  bannerPixel: {
    flex: 1,
    height: 6,
    borderRadius: 1,
    maxWidth: 20,
  },
  bannerPct: {
    fontFamily: TYPO.family.dot,
    fontSize: 16,
    minWidth: 38,
    textAlign: 'right',
    letterSpacing: 0.5,
  },
});
