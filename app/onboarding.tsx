import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';

import { ProfileFields } from '@/components/forms/ProfileFields';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { PAGE_PADDING, PrimaryButton, TextButton, useColors, type IconName } from '@/components/ui';
import { type } from '@/constants/typography';
import { cleanProfile } from '@/lib/cleanProfile';
import { revealed } from '@/lib/motion';
import { ensureNotificationPermission } from '@/lib/notifications';
import { emptyProfile } from '@/lib/profile';
import { useAppStore } from '@/store/useAppStore';

const STEPS: { id: string; icon: IconName; title: string; body: string; button: string }[] = [
  {
    id: 'gun',
    icon: 'home-outline',
    title: 'Günün tek çizgide',
    body: 'Hangi derstesin, kaç dakika kaldı, sırada ne var: uygulamayı açınca görürsün.',
    button: 'Devam',
  },
  {
    id: 'program',
    icon: 'calendar-outline',
    title: 'Haftalık program',
    body: 'Derslerini saatleri ve sınıflarıyla ekle. İstersen dersten 1, 2 ya da 3 saat önce haber verelim.',
    button: 'Devam',
  },
  {
    id: 'hesap',
    icon: 'calculator-outline',
    title: 'Ortalama ve final',
    body: 'Harf notlarından dönem ortalamanı, vizenden finalde alman gereken notu hesapla.',
    button: 'Devam',
  },
  {
    id: 'notlar',
    icon: 'document-text-outline',
    title: 'Ders notları',
    body: 'Notunu dersine bağla, tahtanın fotoğrafını ekle, sonra ara ve bul.',
    button: 'Devam',
  },
  {
    id: 'takip',
    icon: 'checkmark-circle-outline',
    title: 'Sınav, ödev, devamsızlık',
    body: 'Tarihi gelen sınavı ve ödevi haber veririz. Bunun için bildirim izni gerekiyor.',
    button: 'Bildirimlere izin ver',
  },
];

export default function OnboardingScreen() {
  const introDone = useAppStore((state) => state.introDone);
  const completeIntro = useAppStore((state) => state.completeIntro);
  const [phase, setPhase] = useState<'intro' | 'profile'>(introDone ? 'profile' : 'intro');
  const finishIntro = async () => {
    await completeIntro();
    setPhase('profile');
  };
  return phase === 'intro' ? <Intro onDone={() => void finishIntro()} /> : <Profile />;
}

/** Tanıtım adımları çizginin durakları; işaret bulunulan adımda durur. */
function Intro({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;

  const next = async () => {
    if (!last) {
      setStep(step + 1);
      return;
    }
    await ensureNotificationPermission();
    onDone();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[type.title, { color: c.text, flex: 1 }]}>
            UniMan
          </Text>
          <TextButton label="Tanıtımı atla" onPress={onDone} />
        </View>
        <LineBoard marker={{ from: STEPS[step].id }} fill={{ from: STEPS[0].id }}>
          {STEPS.map((item, index) => {
            const active = index === step;
            return (
              <LineRow
                key={item.id}
                id={item.id}
                node={index < step ? 'filled' : 'open'}
                height={active ? 150 : 64}
                line={index < STEPS.length - 1}
                index={index}>
                <View style={styles.icon}>
                  <Ionicons name={item.icon} size={24} color={index <= step ? c.accent : c.muted} />
                </View>
                <LineItem
                  title={item.title}
                  size={active ? 'lead' : 'item'}
                  faded={!active}
                  onPress={() => setStep(index)}
                />
                {active ? (
                  <Animated.View entering={revealed} style={{ paddingBottom: 30, marginTop: -4 }}>
                    <Text style={[type.body, { color: c.muted }]}>{item.body}</Text>
                  </Animated.View>
                ) : null}
              </LineRow>
            );
          })}
        </LineBoard>
      </ScrollView>
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingBottom: 12, gap: 4 }}>
        <PrimaryButton label={STEPS[step].button} onPress={() => void next()} />
        {last ? (
          <View style={{ alignItems: 'center' }}>
            <TextButton label="Şimdi değil" onPress={onDone} />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function Profile() {
  const c = useColors();
  const router = useRouter();
  const profile = useAppStore((state) => state.profile);
  const saveProfile = useAppStore((state) => state.saveProfile);
  const [draft, setDraft] = useState(profile ?? emptyProfile());

  const save = async () => {
    const clean = cleanProfile(draft);
    if (!clean) return;
    await saveProfile(clean);
    // Tanıtım yeniden izlendiyse sekmeler altta duruyor; onlara dönülür, ikincisi açılmaz.
    router.dismissTo('/(tabs)');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 24, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <Text accessibilityRole="header" style={[type.title, { color: c.text }]}>
              Seni tanıyalım
            </Text>
            <Text style={[type.body, { color: c.muted }]}>
              Hesap açılmaz. Bu bilgiler yalnızca telefonunda kalır, sonra Ayarlar'dan değiştirebilirsin.
            </Text>
          </View>
          <ProfileFields value={draft} onChange={setDraft} />
          <PrimaryButton label="Kaydet ve başla" onPress={() => void save()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 34 },
  // Satırın solunda, çizgiyle kenar arasında durur.
  icon: { position: 'absolute', left: 30, top: -1 },
});
