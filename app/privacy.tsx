import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Page, PageHeader } from '@/components/Page';
import { PAGE_PADDING, RoundButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';

const SECTIONS = [
  {
    title: 'Veriler nerede?',
    body: 'UniMan verilerini yalnızca bu telefonda, uygulamanın kendi veritabanında saklar. Hesap oluşturmaz, buluta göndermez.',
  },
  {
    title: 'Bildirimler',
    body: 'Ders ve sınav hatırlatmaları telefonunda kurulur. Bildirim içeriği hiçbir sunucuya gönderilmez.',
  },
  {
    title: 'Yedek',
    body: 'Yedek dosyası senin seçtiğin yere kaydedilir; sen paylaşmadıkça telefondan çıkmaz. Şifreli değildir, telefonundaki dosyaları görebilen biri okuyabilir. Kayıtların telefonun bulut yedeğine de girmez; telefon değiştirirken yedek dosyasını yeni telefona kendin taşı.',
  },
  {
    title: 'İletişim',
    body: 'Soruların için GitHub Issues: github.com/KeremAKDOGAN81/uniman-app',
  },
];

export default function PrivacyScreen() {
  const c = useColors();
  const router = useRouter();
  return (
    <Page
      header={
        <PageHeader
          title="Gizlilik"
          actions={<RoundButton icon="close" label="Kapat" onPress={() => router.back()} />}
        />
      }>
      <View style={{ paddingHorizontal: PAGE_PADDING, gap: 26 }}>
        {SECTIONS.map((section) => (
          <View key={section.title} style={{ gap: 4 }}>
            <Text accessibilityRole="header" style={[type.item, { color: c.text }]}>
              {section.title}
            </Text>
            <Text style={[type.body, { color: c.muted }]}>{section.body}</Text>
          </View>
        ))}
      </View>
    </Page>
  );
}
