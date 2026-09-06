import { Platform, TextStyle } from 'react-native';

/** Serif titles; system sans for body (full Turkish glyph coverage). */
export const fonts = {
  display: 'SourceSerif4_700Bold',
  displayRegular: 'SourceSerif4_400Regular',
  displaySemibold: 'SourceSerif4_600SemiBold',
  body: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) as string,
  bodyMedium: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }) as string,
  bodySemibold: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }) as string,
  bodyBold: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }) as string,
} as const;

export const type = {
  displayHero: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
  } satisfies TextStyle,
  displayTitle: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.3,
  } satisfies TextStyle,
  title: {
    fontFamily: fonts.displaySemibold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  } satisfies TextStyle,
  section: {
    fontFamily: fonts.displaySemibold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
  } satisfies TextStyle,
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  } satisfies TextStyle,
  bodyStrong: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
  } satisfies TextStyle,
  caption: {
    fontFamily: fonts.bodySemibold,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  } satisfies TextStyle,
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
    fontWeight: '700',
    textTransform: 'uppercase',
  } satisfies TextStyle,
  tab: {
    fontFamily: fonts.bodySemibold,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
  } satisfies TextStyle,
} as const;
