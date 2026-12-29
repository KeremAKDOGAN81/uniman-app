import type { ThemeChoice, ThemeName } from '@/lib/types';

export type ThemeColors = {
  bg: string;
  /** Alttan açılan sayfanın zemini. */
  sheet: string;
  /** Sade düğme, seçenek ve yazı alanı zemini. */
  soft: string;
  line: string;
  /** Çizgide henüz gelmemiş dersin rengi. */
  segment: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  /** Alt çubuk ve üstündeki kapalı sekmelerin simgeleri. */
  bar: string;
  onBar: string;
  warning: string;
  danger: string;
};

/** `phone`: telefonun kendi teması; söylemiyorsa açık. */
export function themeFor(choice: ThemeChoice, phone: string | null | undefined): ThemeName {
  if (choice !== 'system') return choice;
  return phone === 'dark' ? 'dark' : 'light';
}

/** Gün çizgisi: beyaz zemin, tek vurgu yeşil. Kurallar docs/tasarim-dili.md dosyasında. */
export const palettes: Record<ThemeName, ThemeColors> = {
  light: {
    bg: '#FFFFFF',
    sheet: '#FFFFFF',
    soft: '#EAF1ED',
    line: '#DBE7E1',
    segment: '#BFE3D3',
    text: '#10221B',
    muted: '#5E6F67',
    accent: '#00805A',
    onAccent: '#FFFFFF',
    bar: '#10221B',
    onBar: '#A9BDB3',
    warning: '#B45309',
    danger: '#C0291F',
  },
  dark: {
    bg: '#0F1A16',
    sheet: '#16241E',
    soft: '#22342C',
    line: '#24362E',
    segment: '#1F5743',
    text: '#E9F3EE',
    muted: '#93A69D',
    accent: '#45CF9D',
    onAccent: '#06251A',
    bar: '#22342C',
    onBar: '#93A69D',
    warning: '#F0A44B',
    danger: '#FF8A7E',
  },
};
