import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { ProfileFields } from '@/components/forms/ProfileFields';
import { LineItem } from '@/components/line/DayRows';
import { CONTENT_X, LineBoard, LineRow } from '@/components/line/LineBoard';
import { PAGE_PADDING, PrimaryButton, TextButton, useColors, type IconName } from '@/components/ui';
import { type } from '@/constants/typography';
import { cleanProfile } from '@/lib/cleanProfile';
import { arriveAt, firstStop, headFor, isLit, isOpen } from '@/lib/introStops';
import { revealedOnArrival, usePlay } from '@/lib/motion';
import { ensureNotificationPermission } from '@/lib/notifications';
import { emptyProfile } from '@/lib/profile';
import { useAppStore } from '@/store/useAppStore';

const STEPS: { id: string; icon: IconName; title: string; body: string }[] = [
  {
    id: 'gun',
    icon: 'home-outline',
    title: 'Günün tek çizgide',
    body: 'Hangi derstesin, kaç dakika kaldı, sırada ne var: uygulamayı açınca görürsün.',
  },
  {
    id: 'program',
    icon: 'calendar-outline',
    title: 'Haftalık program',
    body: 'Derslerini saatleri ve sınıflarıyla ekle. İstersen dersten 10 dakika önce, istersen 3 saat önce haber verelim.',
  },
  {
    id: 'hesap',
    icon: 'calculator-outline',
    title: 'Ortalama ve final',
    body: 'Harf notlarından dönem ortalamanı, vizenden finalde alman gereken notu hesapla.',
  },
  {
    id: 'notlar',
    icon: 'document-text-outline',
    title: 'Ders notları',
    body: 'Notunu dersine bağla, tahtanın fotoğrafını ekle, sonra ara ve bul.',
  },
  {
    id: 'takip',
    icon: 'checkmark-circle-outline',
    title: 'Sınav, ödev, devamsızlık',
    body: 'Tarihi gelen sınavı ve ödevi haber veririz. Bunun için bildirim izni gerekiyor.',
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

/** Tanıtım adımları çizginin durakları; önce işaret gider, durak işaret varınca açılır. */
function Intro({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const play = usePlay();
  const [at, setAt] = useState(firstStop);
  // Yoldayken son durağın düğmesi çıkmaz; art arda dokunan kişiye okumadan izin sorulmasın.
  const last = isOpen(at, STEPS.length - 1);
  const list = useRef<ScrollViewInstance>(null);
  const reduced = useReducedMotion();
  // Küçük ekranda ya da büyük yazıda son durağın yazısı düğmelerin altında kalıyor. "Şimdi değil"
  // çıkınca liste kısalır, kaydırma ondan sonra yapılır.
  const showLast = () => {
    if (last) list.current?.scrollToEnd({ animated: !reduced });
  };

  const go = (stop: number) => setAt((now) => headFor(now, stop));
  const next = async () => {
    if (!last) {
      go(Math.min(at.stop + 1, STEPS.length - 1));
      return;
    }
    await ensureNotificationPermission();
    onDone();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ScrollView
        ref={list}
        onLayout={showLast}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[type.title, { color: c.text, flex: 1 }]}>
            UniMan
          </Text>
          <TextButton label="Tanıtımı atla" onPress={onDone} />
        </View>
        <LineBoard
          marker={{ from: STEPS[at.stop].id }}
          fill={{ from: STEPS[0].id }}
          onArrive={(id) => setAt((now) => arriveAt(now, STEPS.findIndex((item) => item.id === id)))}>
          {STEPS.map((item, index) => {
            const open = isOpen(at, index);
            const lit = isLit(at, index);
            const here = index === at.stop;
            const going = here && !open;
            return (
              <LineRow
                key={item.id}
                id={item.id}
                node={lit && !here ? 'filled' : 'open'}
                height={here ? 150 : 64}
                line={index < STEPS.length - 1}
                index={index}>
                <View style={styles.icon}>
                  <Ionicons name={item.icon} size={24} color={lit ? c.accent : c.muted} />
                </View>
                {/* Yoldayken açık hâli saydam durur: yeri tam ayrılır, varınca alttaki satırlar kaymaz. */}
                <View collapsable={false} style={{ opacity: going ? 0 : 1 }}>
                  <LineItem
                    title={item.title}
                    size={here ? 'lead' : 'item'}
                    faded={!open}
                    onPress={() => go(index)}
                  />
                  {here ? (
                    <Animated.View
                      key={open ? 'acik' : 'yolda'}
                      entering={open ? play(revealedOnArrival) : undefined}
                      style={{ paddingBottom: 30, marginTop: -4 }}>
                      <Text style={[type.body, { color: c.muted }]}>{item.body}</Text>
                    </Animated.View>
                  ) : null}
                </View>
                {going ? (
                  <View pointerEvents="none" style={styles.going}>
                    <LineItem title={item.title} faded />
                  </View>
                ) : null}
              </LineRow>
            );
          })}
        </LineBoard>
      </ScrollView>
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingBottom: 12, gap: 4 }}>
        <PrimaryButton label={last ? 'Bildirimlere izin ver' : 'Devam'} onPress={() => void next()} />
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
  going: { position: 'absolute', left: CONTENT_X, right: PAGE_PADDING, top: 0 },
});
