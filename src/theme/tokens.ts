export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface PaletteTokens {
  mode: ThemeMode;
  bgCanvas: string;
  bgElevated: string;
  bgHover: string;
  borderHairline: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Morado (Violet) Primary Accent
  accent: string;
  accentHover: string;
  accentSoft: string;
  accent35: string;
  accent65: string;
  onAccent: string;
  // 3-Tone High-Contrast Companion (Coral / Critical Red)
  contrastBase: string;
  contrastStrong: string;
  contrastSoft: string;
  onContrast: string;
}

export const OBSIDIAN_PALETTE: PaletteTokens = {
  mode: 'dark',
  bgCanvas: '#09090D',
  bgElevated: '#111117',
  bgHover: '#191922',
  borderHairline: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  textPrimary: '#F4F4F8',
  textSecondary: '#9A9AA8',
  textMuted: '#636372',
  accent: '#8B5CF6',
  accentHover: '#A78BFA',
  accentSoft: 'rgba(139, 92, 246, 0.14)',
  accent35: 'rgba(139, 92, 246, 0.35)',
  accent65: 'rgba(139, 92, 246, 0.65)',
  onAccent: '#FFFFFF',
  contrastBase: '#F43F5E',
  contrastStrong: '#FB7185',
  contrastSoft: 'rgba(244, 63, 94, 0.15)',
  onContrast: '#FFFFFF',
};

export const ALABASTER_PALETTE: PaletteTokens = {
  mode: 'light',
  bgCanvas: '#F7F7F9',
  bgElevated: '#FFFFFF',
  bgHover: '#ECECF1',
  borderHairline: 'rgba(9, 9, 13, 0.09)',
  borderStrong: 'rgba(9, 9, 13, 0.18)',
  textPrimary: '#0D0D12',
  textSecondary: '#525260',
  textMuted: '#828292',
  accent: '#6D28D9',
  accentHover: '#5B21B6',
  accentSoft: 'rgba(109, 40, 217, 0.10)',
  accent35: 'rgba(109, 40, 217, 0.35)',
  accent65: 'rgba(109, 40, 217, 0.65)',
  onAccent: '#FFFFFF',
  contrastBase: '#E11D48',
  contrastStrong: '#BE123C',
  contrastSoft: 'rgba(225, 29, 72, 0.10)',
  onContrast: '#FFFFFF',
};

// Strict 3x3 Typography Matrix (9 exact tokens — never invent arbitrary font sizes)
export const TYPO = {
  family: {
    sans: 'PlusJakartaSans_400Regular',
    sansSemi: 'PlusJakartaSans_600SemiBold',
    sansBold: 'PlusJakartaSans_700Bold',
    mono: 'JetBrainsMono_500Medium',
    monoSemi: 'JetBrainsMono_600SemiBold',
    dot: 'DotGothic16_400Regular',
  },
  size: {
    sansLg: 28, // 1.75rem
    sansMd: 15, // 0.9375rem
    sansSm: 13, // 0.8125rem
    monoLg: 24, // 1.5rem
    monoMd: 13, // 0.8125rem
    monoSm: 11, // 0.6875rem
    dotLg: 40,  // 2.5rem
    dotMd: 20,  // 1.25rem
    dotSm: 14,  // 0.875rem
  },
} as const;

export const ICON_STROKE = 1.6;
