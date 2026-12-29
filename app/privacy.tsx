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
    body: 'Ders, sınav ve ödev hatırlatmaları telefonunda kurulur. Bildirim içeriği hiçbir sunucuya gönderilmez.',
  },
  {
    title: 'Fotoğraflar',
    body: 'Uygulama galerini görmez. Yalnızca nota eklemek için seçtiğin fotoğrafın bir kopyasını saklar.',
  },
  {
    title: 'Program paylaşma',
    body: 'Haftalık programını paylaşırsan derslerin, günleri, saatleri ve sınıfları yazı olarak seçtiğin uygulamaya gider.',
  },
  {
    title: 'Yedek',
    body: 'Yedek dosyasında bütün kayıtların, profilin ve not fotoğrafların bulunur. Senin seçtiğin yere kaydedilir; sen paylaşmadıkça telefondan çıkmaz. Şifreli değildir, telefonundaki dosyaları görebilen biri okuyabilir. Kayıtların telefonun bulut yedeğine de girmez; telefon değiştirirken yedek dosyasını yeni telefona kendin taşı.',
  },
  {
    title: 'Silme',
    body: 'Derslerini, notlarını ve öteki kayıtlarını uygulamanın içinden silebilirsin. Ad, soyad ve bölüm değiştirilebilir ama boş bırakılamaz. Yedek paylaşırken, geri yüklerken ve fotoğraf eklerken oluşan geçici kopyalar, bir gün geçtikten sonra uygulama yeniden başladığında silinir. Kayıtların saklanma biçimini değiştiren bir güncellemeden önce uygulama, kayıtlarının o anki halini telefonda ayrıca saklar; bu kopya 30 gün geçtikten sonra uygulama yeniden başladığında silinir. Sildiğin bir kayıt o zamana kadar bu kopyada kalabilir. Uygulamayı kaldırınca hepsi silinir. Seçtiğin klasördeki yedek dosyaları kalır, onları kendin silebilirsin.',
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
          title="Gizlilik politikası"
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
