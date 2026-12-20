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
 * Outer camera viewfinder frame with a climber cleanly ascending a mountain peak + summit flag.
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

      {/* Mountain range */}
      <Path
        d="M18 46L32 29L39.5 39L43.5 34L48 46"
        stroke={innerColor}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Summit flag */}
      <Line
        x1={32}
        y1={29}
        x2={32}
        y2={18.5}
        stroke={innerColor}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Path d="M32 19L40 21.8L32 24.6" fill={innerColor} />

      {/* Climber cleanly ascending above the left slope (zero line crossing) */}
      <Circle cx={20.2} cy={27.2} r={2.3} fill={innerColor} />
      <Path
        d="M21 30L21.8 34.4M21.8 34.4L24.2 35.8M21.8 34.4L18.6 39.2M21.3 31.6L25 30.8M21.3 31.6L18 33.2"
        stroke={innerColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
