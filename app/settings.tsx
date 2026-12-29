import { useState } from 'react';
import { Linking, Platform, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ProfileFields } from '@/components/forms/ProfileFields';
import { ScaleSheet } from '@/components/forms/ScaleSheet';
import { BackupRows } from '@/components/BackupRows';
import { Page, PageHeader } from '@/components/Page';
import { SettingsRow, SettingsSection } from '@/components/SettingsRow';
import { SaveButton, Sheet, useSheet } from '@/components/Sheet';
import { ChipRow, PAGE_PADDING, RoundButton, SoftButton, useColors, type Option } from '@/components/ui';
import { type } from '@/constants/typography';
import { useActiveTerm } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { holidayList } from '@/lib/calendar';
import { cleanProfile } from '@/lib/cleanProfile';
import { dayFromNow, formatDay, toDateInput } from '@/lib/dates';
import { LETTER_SCALE_PRESETS, scaleHint, scaleLimits, type LetterScaleId } from '@/lib/gpa';
import { ensureNotificationPermission } from '@/lib/notifications';
import { displayName, emptyProfile, profileSubtitle } from '@/lib/profile';
import { openExactTime } from '@/lib/reminderFollowUp';
import { useToast } from '@/lib/toast';
import type { ThemeName } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

const THEMES: Option<ThemeName>[] = [
  { key: 'light', label: 'Açık' },
  { key: 'dark', label: 'Koyu' },
];

const SCALES: Option<LetterScaleId>[] = [
  ...LETTER_SCALE_PRESETS.map((preset) => ({ key: preset.id, label: preset.label })),
  { key: 'own', label: 'Kendi okulum' },
];

export default function SettingsScreen() {
  const c = useColors();
  const router = useRouter();
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const profile = useAppStore((state) => state.profile);
  const term = useActiveTerm();
  const letterScale = useAppStore((state) => state.letterScale);
  const setLetterScale = useAppStore((state) => state.setLetterScale);
  const ownScale = useAppStore((state) => state.calc.ownScale);
  const holidays = useAppStore((state) => state.holidays);
  const morningSummary = useAppStore((state) => state.morningSummaryEnabled);
  const setMorningSummary = useAppStore((state) => state.setMorningSummaryEnabled);
  const exactTime = useAppStore((state) => state.exactTime);
  const mutedChannels = useAppStore((state) => state.mutedChannels);
  const resetIntro = useAppStore((state) => state.resetIntro);
  const profileSheet = useSheet();
  const scaleSheet = useSheet();
  const today = toDateInput();
  const nextHoliday = holidayList(holidays, today, dayFromNow({ months: 12 })).find((item) => item.endsOn >= today);
  const holidayText =
    nextHoliday &&
    (nextHoliday.startsOn <= today
      ? `Bugün ${nextHoliday.name}`
      : `Sıradaki ${nextHoliday.name}, ${formatDay(nextHoliday.startsOn)}`);

  const checkNotifications = async () => {
    if (await ensureNotificationPermission()) {
      void useAppStore.getState().refreshOnFocus();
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

        <SettingsSection title="Dönem">
          <SettingsRow title="Dönemler" detail={term?.name} onPress={() => router.push('/terms')} />
          <SettingsRow
            title="Tatiller"
            detail={holidayText}
            onPress={() => router.push('/holidays')}
          />
        </SettingsSection>

        <SettingsSection title="Not hesabı">
          <View style={{ gap: 9 }}>
            <Text style={[type.itemSmall, { color: c.text }]}>Harf notu sınırları</Text>
            <ChipRow
              options={SCALES}
              value={letterScale}
              onChange={(next) => {
                // Sınırları girilmeden seçilirse form açılır, kaydedince seçili olur.
                if (next === 'own' && !ownScale) scaleSheet.show();
                else void setLetterScale(next);
              }}
            />
            <Text style={[type.small, { color: c.muted }]}>
              {scaleHint(scaleLimits(letterScale, ownScale))}
            </Text>
            {letterScale === 'own' ? (
              <View style={{ alignItems: 'flex-start' }}>
                <SoftButton label="Sınırları düzenle" onPress={() => scaleSheet.show()} />
              </View>
            ) : null}
          </View>
        </SettingsSection>

        <SettingsSection title="Görünüm">
          <ChipRow options={THEMES} value={theme} onChange={(next) => void setTheme(next)} />
        </SettingsSection>

        <SettingsSection title="Bildirimler">
          <SettingsRow
            title="Sabah özeti"
            detail="07.30'da günün dersleri, sınavları ve ödevleri. Boş günde gelmez"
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
          {mutedChannels.length > 0 ? (
            <SettingsRow
              title="Telefonda kapatılmış bildirimler"
              detail={`${mutedChannels.join(', ')}. Açmak için dokun`}
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
          {Platform.OS === 'android' ? (
            <SettingsRow
              title="Tam saatinde bildirim"
              detail={exactTime ? 'Açık' : 'Kapalı, bildirimler gecikebilir'}
              onPress={() => void openExactTime()}
            />
          ) : null}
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

      <ScaleSheet sheet={scaleSheet} />
      <Sheet sheet={profileSheet} title="Bilgilerin">
        <ProfileForm close={profileSheet.close} />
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
      <SaveButton label="Değişiklikleri kaydet" onSave={save} />
    </>
  );
}
