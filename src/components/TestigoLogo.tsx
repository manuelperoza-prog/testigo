import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

interface TestigoLogoProps {
  size?: number;
  frameColor?: string;
  innerColor?: string;
  bgColor?: string;
}

/**
 * Brand logo for Testigo:
 * Outer camera viewfinder frame with a climber/runner reaching a mountain peak + flag inside.
 */
export function TestigoLogo({
  size = 52,
  frameColor = '#FFFFFF',
  innerColor = '#FFFFFF',
  bgColor = '#8B5CF6',
}: TestigoLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {/* Rounded violet badge */}
      <Rect x={2} y={2} width={60} height={60} rx={16} fill={bgColor} />

      {/* Outer camera viewfinder corner brackets */}
      <Path
        d="M14 23V16C14 14.9 14.9 14 16 14H23"
        stroke={frameColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M41 14H48C49.1 14 50 14.9 50 16V23"
        stroke={frameColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M50 41V48C50 49.1 49.1 50 48 50H41"
        stroke={frameColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M23 50H16C14.9 50 14 49.1 14 48V41"
        stroke={frameColor}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Mountain peak */}
      <Path
        d="M18 45L31 28L39 38L43 33L47 45"
        stroke={innerColor}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Summit flag */}
      <Line
        x1={31}
        y1={28}
        x2={31}
        y2={18.5}
        stroke={innerColor}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path
        d="M31 19L38.5 21.5L31 24"
        fill={innerColor}
      />

      {/* Climber / runner silhouette moving up the ridge */}
      <Circle cx={22.5} cy={31.5} r={2.2} fill={innerColor} />
      <Path
        d="M22.5 34.2L20.5 38.5L17.5 41.5M20.5 38.5L24.2 40.5M22 35.5L26.2 34"
        stroke={innerColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
