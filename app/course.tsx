import { useMemo } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { EmptyState, Screen, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { hrefForSwipeTab } from '@/constants/swipeTabs';
import { buildCourseCatalog, findCatalogEntry } from '@/lib/courseCatalog';
import { cardRadius, eduCardShadow, normalizeCourseName } from '@/lib/courseColor';
import { formatDateTime, formatMissedDay, toDateInput } from '@/lib/dates';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { renderMarkdownPreview } from '@/lib/markdownPreview';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

function ActionTile({
  label,
  hint,
  onPress,
  accent,
}: {
  label: string;
  hint: string;
  onPress: () => void;
  accent: string;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => {
        hapticSelect();
        onPress();
      }}
      style={({ pressed }) => ({
        width: '48%',
        flexGrow: 1,
        backgroundColor: c.card,
        borderRadius: cardRadius,
        borderWidth: 1,
        borderColor: c.line,
        padding: 14,
        gap: 4,
        opacity: pressed ? 0.9 : 1,
        ...eduCardShadow,
      })}>
      <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: accent, marginBottom: 4 }} />
      <Text style={{ color: c.text, ...type.bodyStrong }}>{label}</Text>
      <Text style={{ color: c.muted, fontSize: 12, lineHeight: 16 }}>{hint}</Text>
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: c.line,
        gap: 12,
      }}>
      <Text style={{ color: c.muted, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: c.text, ...type.bodyStrong, flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

export default function CourseHubScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast((s) => s.show);
  const params = useLocalSearchParams<{ name?: string | string[] }>();
  const courseName = Array.isArray(params.name) ? params.name[0] : params.name;

  const courses = useAppStore((s) => s.courses);
  const schedule = useAppStore((s) => s.schedule);
  const attendance = useAppStore((s) => s.attendance);
  const examTargets = useAppStore((s) => s.examTargets);
  const notes = useAppStore((s) => s.notes);
  const reminders = useAppStore((s) => s.reminders);
  const bumpAttendance = useAppStore((s) => s.bumpAttendance);
  const recordAttendanceAbsence = useAppStore((s) => s.recordAttendanceAbsence);
  const ensureAttendanceForCourse = useAppStore((s) => s.ensureAttendanceForCourse);

  const catalog = useMemo(
    () => buildCourseCatalog({ courses, schedule, attendance, examTargets, notes, reminders }),
    [courses, schedule, attendance, examTargets, notes, reminders]
  );

  const entry = useMemo(
    () => (courseName ? findCatalogEntry(courseName, catalog) : undefined),
    [courseName, catalog]
  );

  const normalized = courseName ? normalizeCourseName(courseName) : '';
  const slots = schedule.filter((item) => normalizeCourseName(item.title) === normalized);
  const grade = courses.find((item) => normalizeCourseName(item.name) === normalized);
  const attendanceRow = attendance.find((item) => normalizeCourseName(item.name) === normalized);
  const finalTarget = examTargets.find((item) => normalizeCourseName(item.name) === normalized);
  const courseNotes = notes
    .filter((note) => normalizeCourseName(note.courseName || note.title) === normalized)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const courseReminders = reminders.filter(
    (item) =>
      normalizeCourseName(item.courseName || item.title) === normalized ||
      normalizeCourseName(item.title) === normalized
  );

  const saveAbsence = async (date?: string) => {
    let row = attendanceRow;
    if (!row) {
      await ensureAttendanceForCourse(entry!.name);
      row = useAppStore.getState().attendance.find((item) => normalizeCourseName(item.name) === normalized);
    }
    if (!row) return;
    if (row.used >= row.limit) {
      Alert.alert('Limit doldu', `${entry!.name} için devamsızlık hakkın bitti (${row.limit}).`);
      return;
    }
    if (date) {
      const result = await recordAttendanceAbsence(row.id, date);
      if (result === 'duplicate') {
        Alert.alert('Zaten kayıtlı', 'Bu gün için zaten devamsızlık var.');
        return;
      }
      if (result !== 'ok') return;
    } else {
      await bumpAttendance(row.id, 1);
    }
    hapticSuccess();
    toast(date ? `Devamsızlık: ${formatMissedDay(date)}` : 'Devamsızlık kaydedildi');
  };

  const onBumpAttendance = () => {
    Alert.alert('Devamsızlık ekle', 'Gelmediğin günü kaydedebilirsin.', [
      { text: 'Bugün', onPress: () => void saveAbsence(toDateInput()) },
      { text: 'Tarihsiz +1', onPress: () => void saveAbsence() },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  };

  if (!courseName || !entry) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <Screen>
          <EmptyState
            emoji="📚"
            title="Ders bulunamadı"
            body="Ana sayfadaki ders listesinden birini seç."
            actionLabel="Ana sayfa"
            onAction={() => router.replace(hrefForSwipeTab('index') as never)}
          />
        </Screen>
      </SafeAreaView>
    );
  }

  const summaryBits = [
    grade ? `Not ${grade.letter}` : null,
    attendanceRow ? `Devam ${attendanceRow.used}/${attendanceRow.limit}` : null,
    finalTarget
      ? finalTarget.requiredFinal <= 0
        ? 'Final: geçiyor'
        : `Final ${finalTarget.requiredFinal}`
      : null,
    courseNotes.length ? `${courseNotes.length} not` : null,
  ].filter(Boolean) as string[];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <Screen style={{ paddingTop: 4 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 20 }} showsVerticalScrollIndicator={false}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Geri">
            <Text style={{ color: c.accent, fontWeight: '700', fontSize: 15 }}>‹ Geri</Text>
          </Pressable>

          <Animated.View entering={FadeInDown.duration(280)} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: entry.color, minHeight: 48 }} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ color: c.text, ...type.displayTitle }}>{entry.name}</Text>
                {summaryBits.length > 0 ? (
                  <Text style={{ color: c.muted, ...type.body, lineHeight: 20 }}>{summaryBits.join(' · ')}</Text>
                ) : (
                  <Text style={{ color: c.muted, ...type.body }}>Bu ders için henüz kayıt yok.</Text>
                )}
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: c.line }} />
          </Animated.View>

          <View style={{ gap: 10 }}>
            <Text style={{ color: c.text, ...type.section }}>Ne yapmak istersin?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <ActionTile
                label="Not yaz"
                hint="Bu derse not ekle"
                accent={c.teal}
                onPress={() =>
                  router.push({ pathname: '/(tabs)/notes', params: { ders: entry.name } } as never)
                }
              />
              <ActionTile
                label="Devamsızlık"
                hint="Gelmediğin günü kaydet"
                accent={c.danger}
                onPress={() => void onBumpAttendance()}
              />
              <ActionTile
                label="Hatırlatma"
                hint="Sınav veya ödev planla"
                accent={c.warning}
                onPress={() =>
                  router.push({ pathname: '/(tabs)/track', params: { ders: entry.name } } as never)
                }
              />
              {!grade ? (
                <ActionTile
                  label="AGNO ekle"
                  hint="Harf notu / AKTS kaydet"
                  accent={c.blue}
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/calculator', params: { tab: 'agno', ders: entry.name } } as never)
                  }
                />
              ) : null}
              {!finalTarget ? (
                <ActionTile
                  label="Final hesabı"
                  hint="Hedef puanı çıkar"
                  accent={c.orange}
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/calculator', params: { tab: 'final', ders: entry.name } } as never)
                  }
                />
              ) : null}
            </View>
          </View>

          <View style={{ gap: 4 }}>
            <Text style={{ color: c.text, ...type.section, marginBottom: 6 }}>Program</Text>
            {slots.length === 0 ? (
              <Text style={{ color: c.muted, ...type.body }}>
                Programda saat yok.{' '}
                <Text
                  style={{ color: c.accent, fontWeight: '700' }}
                  onPress={() => router.push(hrefForSwipeTab('schedule') as never)}>
                  Programa ekle
                </Text>
              </Text>
            ) : (
              slots.map((item) => (
                <InfoRow
                  key={item.id}
                  label={item.weekday}
                  value={`${item.startTime}–${item.endTime}${item.room ? ` · ${item.room}` : ''}`}
                />
              ))
            )}
          </View>

          {(grade || attendanceRow || finalTarget) && (
            <View style={{ gap: 4 }}>
              <Text style={{ color: c.text, ...type.section, marginBottom: 6 }}>Durum</Text>
              {grade ? (
                <InfoRow
                  label="AGNO kaydı"
                  value={`${grade.letter} · ${grade.ects} AKTS${grade.semester ? ` · ${grade.semester}` : ''}`}
                />
              ) : null}
              {attendanceRow ? (
                <InfoRow
                  label="Devamsızlık"
                  value={
                    attendanceRow.missedDates.length
                      ? `${attendanceRow.used}/${attendanceRow.limit} · ${attendanceRow.missedDates
                          .slice(0, 2)
                          .map((d) => formatMissedDay(d))
                          .join(', ')}`
                      : `${attendanceRow.used} / ${attendanceRow.limit}`
                  }
                />
              ) : null}
              {finalTarget ? (
                <InfoRow
                  label="Final hedefi"
                  value={
                    finalTarget.requiredFinal <= 0
                      ? 'Geçiyorsun'
                      : `${finalTarget.requiredFinal} puan · yıl içi ${finalTarget.yearPoints}`
                  }
                />
              ) : null}
              <Pressable
                onPress={() => router.push(hrefForSwipeTab('calculator') as never)}
                style={{ paddingTop: 10 }}>
                <Text style={{ color: c.accent, fontWeight: '700', fontSize: 14 }}>Final / AGNO hesabına git ›</Text>
              </Pressable>
            </View>
          )}

          {courseReminders.length > 0 ? (
            <View style={{ gap: 4 }}>
              <Text style={{ color: c.text, ...type.section, marginBottom: 6 }}>Hatırlatmalar</Text>
              {courseReminders.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(hrefForSwipeTab('track') as never)}
                  style={{
                    paddingVertical: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: c.line,
                    gap: 2,
                  }}>
                  <Text style={{ color: c.text, ...type.bodyStrong }}>{item.title}</Text>
                  <Text style={{ color: c.muted, fontSize: 13 }}>{formatDateTime(item.dueAt)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: c.text, ...type.section }}>Notlar</Text>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/(tabs)/notes', params: { ders: entry.name } } as never)
                }
                hitSlop={8}>
                <Text style={{ color: c.accent, fontWeight: '700', fontSize: 13 }}>Yaz ›</Text>
              </Pressable>
            </View>
            {courseNotes.length === 0 ? (
              <Text style={{ color: c.muted, ...type.body }}>Bu derse henüz not yok.</Text>
            ) : (
              courseNotes.map((note, index) => (
                <Animated.View
                  key={note.id}
                  entering={FadeInDown.delay(40 * index).duration(280)}
                  style={{
                    backgroundColor: c.card,
                    borderRadius: cardRadius,
                    borderWidth: 1,
                    borderColor: c.line,
                    padding: 14,
                    gap: 8,
                    ...eduCardShadow,
                  }}>
                  <Text style={{ color: c.text, ...type.bodyStrong }}>{note.title}</Text>
                  <Text style={{ color: c.muted, fontSize: 12 }}>{formatDateTime(note.createdAt)}</Text>
                  {note.imageUri ? (
                    <Image
                      source={{ uri: note.imageUri }}
                      style={{ width: '100%', height: 140, borderRadius: 12, backgroundColor: c.line }}
                      resizeMode="cover"
                    />
                  ) : null}
                  {note.body ? (
                    <View style={{ gap: 2 }}>
                      {renderMarkdownPreview(note.body, { color: c.text }, { color: c.muted, lineHeight: 20 })}
                    </View>
                  ) : null}
                </Animated.View>
              ))
            )}
          </View>
        </ScrollView>
      </Screen>
    </SafeAreaView>
  );
}
