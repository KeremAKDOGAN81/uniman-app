import { useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PAGE_PADDING, useColors } from '@/components/ui';
import { type } from '@/constants/typography';

/** Ekranın kendisi: sabit başlık, altında kayan içerik. */
export function Page({ header, children }: { header: ReactNode; children: ReactNode }) {
  const c = useColors();
  /** Alt çubuk sekmelerin üstünde yüzer; son satır altında kalmasın. */
  const bar = useContext(BottomTabBarHeightContext) ?? 0;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: bar + 56 }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function PageHeader({
  title,
  soft,
  note,
  actions,
  children,
}: {
  title: string;
  /** Başlığın yanındaki soluk kısım. */
  soft?: string;
  note?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.2}
          style={[type.title, { color: c.text, flex: 1 }]}>
          {title}
          {soft ? <Text style={[type.titleSoft, { color: c.muted }]}>{` ${soft}`}</Text> : null}
        </Text>
        {actions}
      </View>
      {note ? <Text style={[type.small, { color: c.muted }]}>{note}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 46, marginRight: -8 },
});
