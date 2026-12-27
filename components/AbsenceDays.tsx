import { Actions, SoftButton } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { formatMissedDay } from '@/lib/dates';
import type { Absence, Course } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yazılan devamsızlıklar; dokununca silinir. */
export function AbsenceDays({ course, missed }: { course: Course; missed: Absence[] }) {
  const removeAbsence = useAppStore((state) => state.removeAbsence);
  const dated = missed
    .flatMap(({ id, missedOn }) => (missedOn ? [{ id, day: missedOn }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
  const undated = missed.filter((item) => !item.missedOn);

  return (
    <Actions>
      {dated.map(({ id, day }) => (
        <SoftButton
          key={id}
          label={`${formatMissedDay(day)}  ×`}
          accessibilityLabel={`${formatMissedDay(day)} devamsızlığını sil`}
          onPress={() =>
            confirmDelete('Bu devamsızlık silinsin mi?', `${course.name}, ${formatMissedDay(day)}`, () => removeAbsence(id))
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
  );
}
