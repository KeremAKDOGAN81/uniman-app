import { useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ProfileFields } from '@/components/forms/ProfileFields';
import { BackupRows } from '@/components/BackupRows';
import { Page, PageHeader } from '@/components/Page';
import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { Sheet, useSheet } from '@/components/Sheet';
import { ChipRow, Field, PAGE_PADDING, PrimaryButton, RoundButton, useColors, type Option } from '@/components/ui';
import { type } from '@/constants/typography';
import { ask } from '@/lib/ask';
import { cleanProfile } from '@/lib/cleanProfile';
import { LETTER_SCALE_PRESETS } from '@/lib/gpa';
import { ensureNotificationPermission } from '@/lib/notifications';
import { displayName, emptyProfile, profileSubtitle } from '@/lib/profile';
import { useToast } from '@/lib/toast';
import type { ThemeName } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

const THEMES: Option<ThemeName>[] = [
  { key: 'light', label: 'Açık' },
  { key: 'dark', label: 'Koyu' },
];

const SCALES = LETTER_SCALE_PRESETS.map((preset) => ({ key: preset.id, label: preset.label }));

export default function SettingsScreen() {
  const c = useColors();
  const router = useRouter();
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const profile = useAppStore((state) => state.profile);
  const semester = useAppStore((state) => state.activeSemester);
  const letterScale = useAppStore((state) => state.letterScale);
  const setLetterScale = useAppStore((state) => state.setLetterScale);
  const morningSummary = useAppStore((state) => state.morningSummaryEnabled);
  const setMorningSummary = useAppStore((state) => state.setMorningSummaryEnabled);
  const resetIntro = useAppStore((state) => state.resetIntro);
  const profileSheet = useSheet();
  const semesterSheet = useSheet();

  const checkNotifications = async () => {
    if (await ensureNotificationPermission()) {
      useToast.getState().show('Bildirimler açık');
      return;
    }
    ask('Bildirimler kapalı', 'Hatırlatma alabilmek için telefon ayarlarından UniMan bildirimlerini aç.', [
      { text: 'Şimdi değil', style: 'cancel' },
      { text: 'Ayarları aç', onPress: () => void Linking.openSettings() },
    ]);
  };

  return (
    <Page
      header={
        <PageHeader
          title="Ayarlar"
          actions={<RoundButton icon="close" label="Kapat" onPress={() => router.back()} />}
        />
      }>
      <View style={{ paddingHorizontal: PAGE_PADDING, gap: 34 }}>
        <SettingsSection title="Sen">
          <SettingsRow title={displayName(profile)} detail={profileSubtitle(profile) ?? undefined} onPress={() => profileSheet.show()} />
        </SettingsSection>

        <SettingsSection title="Not hesabı">
          <SettingsRow title="Dönem" detail={semester} onPress={() => semesterSheet.show()} />
          <View style={{ gap: 9 }}>
            <Text style={[type.itemSmall, { color: c.text }]}>Harf notu sınırları</Text>
            <ChipRow options={SCALES} value={letterScale} onChange={(next) => void setLetterScale(next)} />
            <Text style={[type.small, { color: c.muted }]}>
              {LETTER_SCALE_PRESETS.find((preset) => preset.id === letterScale)?.hint}
            </Text>
          </View>
        </SettingsSection>

        <SettingsSection title="Görünüm">
          <ChipRow options={THEMES} value={theme} onChange={(next) => void setTheme(next)} />
        </SettingsSection>

        <SettingsSection title="Bildirimler">
          <SettingsRow
            title="Sabah özeti"
            detail="Her sabah 07.30'da günün dersleri"
            end={
              <Switch
                accessibilityLabel="Sabah özeti"
                value={morningSummary}
                onValueChange={(next) => void setMorningSummary(next)}
                trackColor={{ true: c.accent, false: c.line }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <SettingsRow title="Bildirim izni" detail="Açık mı diye bak" onPress={() => void checkNotifications()} />
        </SettingsSection>

        <SettingsSection title="Yedek">
          <BackupRows />
        </SettingsSection>

        <SettingsSection title="Uygulama">
          <SettingsRow title="Gizlilik" detail="Verilerin yalnızca bu telefonda durur" onPress={() => router.push('/privacy')} />
          <SettingsRow
            title="Tanıtımı yeniden izle"
            onPress={() => void resetIntro().then(() => router.replace('/onboarding'))}
          />
        </SettingsSection>
      </View>

      <Sheet sheet={profileSheet} title="Bilgilerin">
        <ProfileForm close={profileSheet.close} />
      </Sheet>
      <Sheet sheet={semesterSheet} title="Dönem">
        <SemesterForm close={semesterSheet.close} />
      </Sheet>
    </Page>
  );
}

function ProfileForm({ close }: { close: () => void }) {
  const profile = useAppStore((state) => state.profile);
  const saveProfile = useAppStore((state) => state.saveProfile);
  const [draft, setDraft] = useState(profile ?? emptyProfile());

  const save = async () => {
    const clean = cleanProfile(draft);
    if (!clean) return;
    await saveProfile(clean);
    useToast.getState().show('Bilgilerin güncellendi');
    close();
  };

  return (
    <>
      <ProfileFields value={draft} onChange={setDraft} />
      <PrimaryButton label="Değişiklikleri kaydet" onPress={() => void save()} />
    </>
  );
}

function SemesterForm({ close }: { close: () => void }) {
  const c = useColors();
  const semester = useAppStore((state) => state.activeSemester);
  const setActiveSemester = useAppStore((state) => state.setActiveSemester);
  const [draft, setDraft] = useState(semester);

  const save = async () => {
    await setActiveSemester(draft);
    useToast.getState().show('Dönem değişti');
    close();
  };

  return (
    <>
      <Field label="Dönemin adı" value={draft} onChangeText={setDraft} placeholder="2026-2027 Güz" />
      <Text style={[type.small, { color: c.muted }]}>
        Ortalama yalnızca bu dönemin notlarından hesaplanır, yeni notlar bu döneme yazılır.
      </Text>
      <PrimaryButton label="Dönemi kaydet" onPress={() => void save()} />
    </>
  );
}
