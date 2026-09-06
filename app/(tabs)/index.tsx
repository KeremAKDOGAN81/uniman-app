import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import {
  EduHomeTopBar,
  EduJoinHero,
  EduSectionTitle,
  greetingForHour,
} from '@/components/edu';
import { SwipeTabShell } from '@/components/SwipeTabShell';
import { PrimaryButton, useColors } from '@/components/ui';
import { hrefForSwipeTab } from '@/constants/swipeTabs';
import { type } from '@/constants/typography';
import { useClock } from '@/hooks/useClock';
import { cardRadius, eduCardShadow } from '@/lib/courseColor';
import {
  formatDurationMinutes,
  minutesFromClock,
  minutesUntilEnd,
  minutesUntilStart,
  pickNowAndNext,
  todayWeekday,
} from '@/lib/dates';
import { displayName, profileSubtitle } from '@/lib/profile';
import { useAppStore } from '@/store/useAppStore';

export default function HomeScreen() {
  const c = useColors();
  const schedule = useAppStore((state) => state.schedule);
  const reminders = useAppStore((state) => state.reminders);
  const profile = useAppStore((state) => state.profile);
  const router = useRouter();
  const now = useClock(30000);
  const today = todayWeekday();
  const todaysClasses = useMemo(() => {
    const rows = today ? schedule.filter((item) => item.weekday === today) : [];
    return [...rows].sort((a, b) => (minutesFromClock(a.startTime) ?? 0) - (minutesFromClock(b.startTime) ?? 0));
  }, [schedule, today]);
  const { current, next } = pickNowAndNext(todaysClasses, now);
  const openReminders = reminders.filter((item) => !item.done);
  const greeting = useMemo(() => greetingForHour(now.getHours()), [now]);

  const joinedToday = useMemo(() => {
    if (todaysClasses.length === 0) return 0;
    if (current) {
      const idx = todaysClasses.indexOf(current);
      return idx >= 0 ? idx + 1 : todaysClasses.length;
    }
    if (next) {
      const idx = todaysClasses.indexOf(next);
      return idx >= 0 ? idx : 1;
    }
    return todaysClasses.length;
  }, [todaysClasses, current, next]);

  const hero = useMemo(() => {
    if (current) {
      const left = minutesUntilEnd(current, now) ?? 0;
      return {
        title: `${current.title} — ${formatDurationMinutes(left)} kaldı`,
        subtitle: current.room || 'Ders devam ediyor',
        button: 'Derse git',
        time: current.endTime,
        action: () =>
          router.push({ pathname: '/course', params: { name: current.title } } as never),
      };
    }
    if (next) {
      const until = minutesUntilStart(next, now) ?? 0;
      return {
        title: `${next.title} — ${formatDurationMinutes(until)} sonra`,
        subtitle: next.room || 'Sıradaki ders',
        button: 'Derse git',
        time: next.startTime,
        action: () =>
          router.push({ pathname: '/course', params: { name: next.title } } as never),
      };
    }
    if ((today === 'Cumartesi' || today === 'Pazar') && todaysClasses.length === 0) {
      return {
        title: 'Hafta sonu — program duruyor',
        subtitle: schedule.length ? 'Pazartesi gelince burası dolacak' : 'İstersen Cumartesi dersi de ekleyebilirsin',
        button: schedule.length ? 'Program' : 'Program kur',
        time: null,
        action: () => router.navigate(hrefForSwipeTab('schedule') as never),
      };
    }
    if (todaysClasses.length === 0) {
      return {
        title: 'Bugün ders yok',
        subtitle: today ? `${today} için program ekle` : 'Program ekle',
        button: 'Ders ekle',
        time: null,
        action: () => router.navigate(hrefForSwipeTab('schedule') as never),
      };
    }
    return {
      title: 'Bugünkü dersler bitti',
      subtitle: 'Yarın için hazırlan',
      button: 'Program',
      time: null,
      action: () => router.navigate(hrefForSwipeTab('schedule') as never),
    };
  }, [current, next, today, todaysClasses.length, now, router, schedule.length]);

  return (
    <SwipeTabShell tab="index">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28, gap: 18 }} showsVerticalScrollIndicator={false}>
        <EduHomeTopBar
          greeting={greeting}
          name={displayName(profile)}
          subtitle={profileSubtitle(profile)}
          notifyCount={openReminders.length}
          onNotify={() => router.navigate(hrefForSwipeTab('track') as never)}
          onSettings={() => router.push('/settings' as never)}
        />

        <EduJoinHero
          title={hero.title}
          subtitle={hero.subtitle}
          buttonLabel={hero.button}
          statLabel={todaysClasses.length ? 'Bugünkü ders' : undefined}
          statValue={todaysClasses.length ? `${joinedToday}/${todaysClasses.length}` : null}
          timeLabel={hero.time}
          onPress={hero.action}
        />

        {schedule.length === 0 ? (
          <View
            style={{
              backgroundColor: c.card,
              borderRadius: cardRadius,
              padding: 18,
              borderWidth: 1,
              borderColor: c.line,
              gap: 12,
              ...eduCardShadow,
            }}>
            <Text style={{ color: c.text, ...type.section }}>İlk adım: programını kur</Text>
            <Text style={{ color: c.muted, ...type.body, lineHeight: 21 }}>
              Bugünkü derslerini ekle; ana sayfa buradan dolacak.
            </Text>
            <PrimaryButton
              label="Programa ilk dersi ekle"
              onPress={() => router.navigate(hrefForSwipeTab('schedule') as never)}
            />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <EduSectionTitle
              title="Günün dersleri"
              action="Program"
              onAction={() => router.navigate(hrefForSwipeTab('schedule') as never)}
            />
            {todaysClasses.length === 0 ? (
              <View
                style={{
                  backgroundColor: c.card,
                  borderRadius: cardRadius,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: c.line,
                  ...eduCardShadow,
                }}>
                <Text style={{ color: c.text, ...type.bodyStrong }}>Bugün için kayıt yok</Text>
                <Text style={{ color: c.muted, ...type.body, marginTop: 6, lineHeight: 20 }}>
                  Program sekmesinden {today ?? 'bu güne'} ders ekleyebilirsin.
                </Text>
              </View>
            ) : (
              todaysClasses.map((item, index) => {
                const isLive = current?.id === item.id;
                const isNext = !isLive && next?.id === item.id;
                return (
                  <Animated.View
                    key={item.id}
                    entering={FadeInDown.delay(40 * index).duration(320).springify()}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/course',
                          params: { name: item.title },
                        } as never)
                      }
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: c.card,
                        borderRadius: cardRadius,
                        borderWidth: 1,
                        borderColor: isLive ? c.accent : c.line,
                        overflow: 'hidden',
                        ...eduCardShadow,
                      }}>
                      <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: item.color || c.accent }} />
                      <View style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 14, gap: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ color: c.accent, ...type.bodyStrong, fontSize: 13 }}>
                            {item.startTime} – {item.endTime}
                          </Text>
                          {isLive ? (
                            <View
                              style={{
                                backgroundColor: `${c.accent}14`,
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                              }}>
                              <Text style={{ color: c.accent, fontSize: 10, fontWeight: '800' }}>ŞİMDİ</Text>
                            </View>
                          ) : null}
                          {isNext ? (
                            <View
                              style={{
                                backgroundColor: c.bg,
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderWidth: 1,
                                borderColor: c.line,
                              }}>
                              <Text style={{ color: c.muted, fontSize: 10, fontWeight: '800' }}>SIRADA</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={{ color: c.text, ...type.bodyStrong }} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
                          {item.room?.trim() ? item.room : 'Sınıf belirtilmedi'}
                        </Text>
                      </View>
                      <Text style={{ color: c.muted, paddingRight: 12, fontSize: 16 }}>›</Text>
                    </Pressable>
                  </Animated.View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>
    </SwipeTabShell>
  );
}
