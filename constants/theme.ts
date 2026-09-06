export type ThemeName = 'light' | 'dark';

export type ThemeColors = {
  bg: string;
  bgElevated: string;
  card: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  blue: string;
  warning: string;
  danger: string;
  success: string;
  tabBar: string;
  orange: string;
  pink: string;
  teal: string;
};

/** Campus Ink — A layout grammar + B ink/serif brand */
export const palettes: Record<ThemeName, ThemeColors> = {
  light: {
    bg: '#F4F6F8',
    bgElevated: '#FFFFFF',
    card: '#FFFFFF',
    line: '#E2E8F0',
    text: '#0A0A0A',
    muted: '#64748B',
    accent: '#0F3D68',
    onAccent: '#FFFFFF',
    blue: '#1D4ED8',
    warning: '#C2410C',
    danger: '#DC2626',
    success: '#15803D',
    tabBar: '#FFFFFF',
    orange: '#C2410C',
    pink: '#0F3D68',
    teal: '#0F766E',
  },
  dark: {
    bg: '#0B1220',
    bgElevated: '#121A2A',
    card: '#151E30',
    line: '#243044',
    text: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#7EB6E8',
    onAccent: '#0B1220',
    blue: '#93B4FF',
    warning: '#FB923C',
    danger: '#F87171',
    success: '#4ADE80',
    tabBar: '#0B1220',
    orange: '#FB923C',
    pink: '#7EB6E8',
    teal: '#5EEAD4',
  },
};

export const letterColors: Record<string, string> = {
  AA: '#15803D',
  BA: '#16A34A',
  BB: '#65A30D',
  CB: '#CA8A04',
  CC: '#D97706',
  DC: '#EA580C',
  DD: '#C2410C',
  FD: '#F87171',
  FF: '#DC2626',
};

export const eduHeroGradient = ['#0F3D68', '#1E5A8A'] as const;
export const eduHeroGradientDark = ['#1E3A5F', '#0F3D68'] as const;
