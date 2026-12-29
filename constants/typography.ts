import type { TextStyle } from 'react-native';

/** Ağırlık yazı tipi adıyla seçilir; `fontWeight` Android'de yanlış yazı tipine düşürür. */
export const fonts = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_500Medium',
  semibold: 'HankenGrotesk_600SemiBold',
  bold: 'HankenGrotesk_700Bold',
} as const;

const style = (
  fontFamily: string,
  fontSize: number,
  lineHeight: number,
  letterSpacing = 0,
  extra?: TextStyle
): TextStyle => ({ fontFamily, fontSize, lineHeight, letterSpacing, includeFontPadding: false, ...extra });

const digits: TextStyle = { fontVariant: ['tabular-nums'] };

/** Satır yükseklikleri büyük yazıda da harfin altına yetmeli: tests/yazi-boylari.test.mjs. */
export const type = {
  /** Ortalama ve final puanı. */
  figure: style(fonts.bold, 64, 66, -3, digits),
  title: style(fonts.bold, 34, 40, -1.1),
  titleSoft: style(fonts.medium, 34, 40, -1.1),
  /** Şu anki ders, boş ekran ve ders sayfası başlığı. */
  lead: style(fonts.bold, 28, 35, -0.9),
  sheetTitle: style(fonts.bold, 24, 33, -0.6),
  item: style(fonts.semibold, 19, 24, -0.3),
  itemSmall: style(fonts.semibold, 16.5, 21, -0.1),
  body: style(fonts.regular, 16, 23),
  small: style(fonts.regular, 15, 21),
  smallStrong: style(fonts.semibold, 15, 21),
  smallBold: style(fonts.bold, 15, 21),
  time: style(fonts.regular, 14, 20, 0, digits),
  timeStrong: style(fonts.bold, 14, 20, 0, digits),
  label: style(fonts.medium, 14, 20),
  button: style(fonts.semibold, 16, 21),
  buttonSmall: style(fonts.semibold, 14.5, 19),
  tab: style(fonts.medium, 12, 15),
  tabStrong: style(fonts.semibold, 12, 15),
} as const;
