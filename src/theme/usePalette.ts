import { useColorScheme } from 'react-native';
import { useAppStore } from '@/src/store/useAppStore';
import {
  ALABASTER_PALETTE,
  OBSIDIAN_PALETTE,
  type PaletteTokens,
} from '@/src/theme/tokens';

export function usePalette(): PaletteTokens {
  const systemScheme = useColorScheme();
  const themePreference = useAppStore((s) => s.themePreference);

  const effectiveDark =
    themePreference === 'system'
      ? systemScheme !== 'light'
      : themePreference === 'dark';

  return effectiveDark ? OBSIDIAN_PALETTE : ALABASTER_PALETTE;
}
