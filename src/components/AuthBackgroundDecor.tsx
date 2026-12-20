import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { usePalette } from '@/src/theme/usePalette';

/**
 * Subtle violet line-art background accents for Auth screens:
 * dumbbells, plate of food, camera viewfinder, and mountain climber with summit flag.
 */
export function AuthBackgroundDecor() {
  const p = usePalette();
  const stroke = p.accent;
  const opacity = p.mode === 'dark' ? 0.14 : 0.11;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Top-left: Dumbbell / weights */}
      <View style={styles.topLeft}>
        <Svg width={132} height={72} viewBox="0 0 132 72" fill="none" opacity={opacity}>
          <Line x1={18} y1={36} x2={114} y2={36} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
          <Rect x={24} y={18} width={10} height={36} rx={3} stroke={stroke} strokeWidth={2.2} />
          <Rect x={38} y={24} width={8} height={24} rx={2.5} stroke={stroke} strokeWidth={2.2} />
          <Rect x={86} y={24} width={8} height={24} rx={2.5} stroke={stroke} strokeWidth={2.2} />
          <Rect x={98} y={18} width={10} height={36} rx={3} stroke={stroke} strokeWidth={2.2} />
        </Svg>
      </View>

      {/* Top-right: Healthy meal bowl / plate + steam */}
      <View style={styles.topRight}>
        <Svg width={120} height={110} viewBox="0 0 120 110" fill="none" opacity={opacity}>
          <Path d="M22 62C22 83 39 98 60 98C81 98 98 83 98 62H22Z" stroke={stroke} strokeWidth={2.2} strokeLinejoin="round" />
          <Path d="M36 62C42 50 56 48 64 56C72 48 84 52 86 62" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Path d="M44 40C42 32 47 28 45 20" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Path d="M62 36C60 28 65 24 63 16" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Path d="M80 42C78 34 83 30 81 22" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <Line x1={38} y1={104} x2={82} y2={104} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>

      {/* Bottom-left: Camera frame + runner icon */}
      <View style={styles.bottomLeft}>
        <Svg width={116} height={116} viewBox="0 0 116 116" fill="none" opacity={opacity}>
          <Path d="M16 38V22C16 18.7 18.7 16 22 16H38" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M78 16H94C97.3 16 100 18.7 100 22V38" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M100 78V94C100 97.3 97.3 100 94 100H78" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M38 100H22C18.7 100 16 97.3 16 94V78" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />
          <Circle cx={58} cy={58} r={22} stroke={stroke} strokeWidth={2} strokeDasharray="5 5" />
          <Circle cx={58} cy={58} r={6} stroke={stroke} strokeWidth={2} />
        </Svg>
      </View>

      {/* Bottom-right: Mountain range + climber + summit flag */}
      <View style={styles.bottomRight}>
        <Svg width={180} height={140} viewBox="0 0 180 140" fill="none" opacity={opacity + 0.04}>
          <Path d="M10 132L76 42L116 96L142 64L174 132" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M62 61L76 68L88 58" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          {/* Flag */}
          <Line x1={76} y1={42} x2={76} y2={14} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M76 15L104 23L76 31" fill={stroke} />
          {/* Climber figure */}
          <Circle cx={46} cy={70} r={4.5} fill={stroke} />
          <Path d="M46 75L42 86L34 94M42 86L50 92M45 78L56 76" stroke={stroke} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          {/* Soft ambient peak ring */}
          <Circle cx={142} cy={30} r={14} stroke={stroke} strokeWidth={1.8} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topLeft: {
    position: 'absolute',
    top: 24,
    left: -14,
    transform: [{ rotate: '-14deg' }],
  },
  topRight: {
    position: 'absolute',
    top: 32,
    right: -12,
    transform: [{ rotate: '10deg' }],
  },
  bottomLeft: {
    position: 'absolute',
    bottom: 24,
    left: -18,
    transform: [{ rotate: '8deg' }],
  },
  bottomRight: {
    position: 'absolute',
    bottom: -4,
    right: -14,
  },
});
