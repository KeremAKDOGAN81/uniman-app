import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Press, useColors } from '@/components/ui';
import { type } from '@/constants/typography';

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[type.label, { color: c.accent }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Ayar satırı: dokununca açılır ya da sağında kendi denetimi (`end`) durur. */
export function SettingsRow({
  title,
  detail,
  onPress,
  end,
}: {
  title: string;
  detail?: string;
  onPress?: () => void;
  end?: ReactNode;
}) {
  const c = useColors();
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 }}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[type.itemSmall, { color: c.text }]}>{title}</Text>
        {detail ? <Text style={[type.small, { color: c.muted }]}>{detail}</Text> : null}
      </View>
      {end ?? <Ionicons name="chevron-forward" size={19} color={c.muted} />}
    </View>
  );
  return onPress ? <Press onPress={onPress}>{content}</Press> : content;
}
