import { useColorScheme } from 'react-native';

import { themeFor } from '@/constants/theme';
import type { ThemeName } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Ekrandaki tema; "Telefonla aynı" seçiliyse telefonunki değişince değişir. */
export function useTheme(): ThemeName {
  const choice = useAppStore((state) => state.theme);
  return themeFor(choice, useColorScheme());
}
