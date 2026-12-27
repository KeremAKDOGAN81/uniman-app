import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { AttendanceDraft } from '@/components/forms/AttendanceSheet';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, Press, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useTermCourses } from '@/hooks/useTermData';
import { absenceStatus } from '@/lib/attendance';
import { confirmDelete } from '@/lib/confirm';
import { formatMissedDay } from '@/lib/dates';
import { revealed, rowEnter, rowExit, rowLayout } from '@/lib/motion';
import type { Absence, Course } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Bundan çok hak ayrı parçalarla okunmaz, tek çizgi olur. */
const MOST_PIECES = 16;

/** Yatık çizgi: her parça bir hak, dolu parçalar kullanılanlar. */
function RightsLine({ used, limit }: { used: number; limit: number }) {
  const c = useColors();
  const left = limit - used;
  const color = left <= 0 ? c.danger : left === 1 || used / limit >= 0.75 ? c.warning : c.accent;
  if (limit > MOST_PIECES) {
    return (
      <View style={[styles.piece, { backgroundColor: c.line }]}>
        <View style={[styles.piece, { width: `${Math.min(100, (used / limit) * 100)}%`, backgroundColor: color }]} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: limit }, (_, index) => (
        <View key={index} style={[styles.piece, { flex: 1, backgroundColor: index < used ? color : c.line }]} />
      ))}
    </View>
  );
}

/** Hakkı girilen dersler çizgileriyle, girilmeyenler altta. */
export function AttendancePane({
  sheet,
  absence,
}: {
  sheet: SheetHandle<AttendanceDraft>;
  absence: SheetHandle<number>;
}) {
  const c = useColors();
  const courses = useTermCourses();
  const absences = useAppStore((state) => state.absences);
  const [openId, setOpenId] = useState<number | null>(null);

  if (courses.length === 0) {
    return (
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
        <Empty
          title="Takipte ders yok"
          body="Dersi ve devamsızlık hakkını ekle, kaç hakkın kaldığını buradan gör."
          action="Ders ekle"
          onAction={() => sheet.show()}
        />
      </View>
    );
  }

  const missedIn = (course: Course) => absences.filter((item) => item.courseId === course.id);
  const tracked = courses.flatMap((course) => (course.absenceLimit ? [{ ...course, limit: course.absenceLimit }] : []));
  const untracked = courses.filter((course) => !course.absenceLimit);

  return (
    <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 10, gap: 30 }}>
      {tracked.map((course, index) => {
        const missed = missedIn(course);
        const status = absenceStatus(course.limit, missed.length);
        const open = openId === course.id;
        return (
          <Animated.View key={course.id} layout={rowLayout} entering={rowEnter(index)} exiting={rowExit}>
            <Press
              onPress={() => setOpenId(open ? null : course.id)}
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${course.name}, ${course.limit} haktan ${missed.length} kullanıldı, ${status}`}
              style={{ gap: 11 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <Text style={[type.item, { color: c.text, flex: 1 }]}>{course.name}</Text>
                <Text style={[type.smallStrong, { color: missed.length >= course.limit ? c.danger : c.muted }]}>
                  {status}
                </Text>
              </View>
              <RightsLine used={missed.length} limit={course.limit} />
            </Press>
            {open ? <AttendanceDetails course={course} missed={missed} sheet={sheet} absence={absence} /> : null}
          </Animated.View>
        );
      })}
      {untracked.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={[type.label, { color: c.muted }]}>
            Takip edilmiyor
          </Text>
          {untracked.map((course, index) => {
            const count = missedIn(course).length;
            return (
              <Animated.View
                key={course.id}
                layout={rowLayout}
                entering={rowEnter(tracked.length + index)}
                exiting={rowExit}>
                <Press
                  onPress={() => sheet.show({ courseId: course.id })}
                  accessibilityLabel={`${course.name}${count > 0 ? `, ${count} devamsızlık` : ''}, devamsızlık hakkını yaz`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                  <Text style={[type.itemSmall, { color: c.muted, flex: 1 }]}>{course.name}</Text>
                  {count > 0 ? (
                    <Text style={[type.small, { color: c.muted }]}>{`${count} devamsızlık`}</Text>
                  ) : null}
                </Press>
              </Animated.View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function AttendanceDetails({
  course,
  missed,
  sheet,
  absence,
}: {
  course: Course;
  missed: Absence[];
  sheet: SheetHandle<AttendanceDraft>;
  absence: SheetHandle<number>;
}) {
  const c = useColors();
  const removeAbsence = useAppStore((state) => state.removeAbsence);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const dated = missed
    .flatMap(({ id, missedOn }) => (missedOn ? [{ id, day: missedOn }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
  const undated = missed.filter((item) => !item.missedOn);

  return (
    <Animated.View entering={revealed} style={{ gap: 14, paddingTop: 16 }}>
      {missed.length > 0 ? (
        <Actions>
          {dated.map(({ id, day }) => (
            <SoftButton
              key={id}
              label={`${formatMissedDay(day)}  ×`}
              accessibilityLabel={`${formatMissedDay(day)} devamsızlığını sil`}
              onPress={() =>
                confirmDelete('Bu devamsızlık silinsin mi?', `${course.name}, ${formatMissedDay(day)}`, () =>
                  removeAbsence(id)
                )
              }
            />
          ))}
          {undated.length > 0 ? (
            <SoftButton
              label={`Günü belli olmayan ${undated.length}  ×`}
              accessibilityLabel="Günü belli olmayan bir devamsızlığı sil"
              onPress={() =>
                confirmDelete('Bir devamsızlık silinsin mi?', `${course.name}, günü belli olmayan`, () =>
                  removeAbsence(undated[0].id)
                )
              }
            />
          ) : null}
        </Actions>
      ) : (
        <Text style={[type.small, { color: c.muted }]}>Henüz devamsızlık yok.</Text>
      )}
      <Actions>
        <SoftButton label="Devamsızlık ekle" onPress={() => absence.show(course.id)} />
        <SoftButton label="Düzenle" onPress={() => sheet.show({ courseId: course.id })} />
        <SoftButton label="Takibi bırak" onPress={() => void updateCourse(course.id, { absenceLimit: null })} />
      </Actions>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { height: 6, borderRadius: 3 },
});
