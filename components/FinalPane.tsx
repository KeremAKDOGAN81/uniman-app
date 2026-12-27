import { Fragment } from 'react';
import { View } from 'react-native';

import { Figure } from '@/components/Figure';
import type { FinalDraft } from '@/components/forms/FinalSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, SoftButton, useColors } from '@/components/ui';
import { useTermCourses } from '@/hooks/useTermData';
import { confirmDelete } from '@/lib/confirm';
import { planResult } from '@/lib/finalGrade';
import { useAppStore } from '@/store/useAppStore';

const NO_ROOM = 'Finale yüzde kalmıyor';

function verdict(required: number): string {
  if (required > 100) return 'Finalden 100 alsan da yetmiyor';
  if (required <= 0) return 'Yıl içi notun geçmeye yetiyor';
  return 'Finalden en az bu kadar gerekiyor';
}

/** Etkin dönemin finalden gereken puanları, çoktan aza; işaret seçili derste durur. */
export function FinalPane({
  sheet,
  selectedId,
  onSelect,
}: {
  sheet: SheetHandle<FinalDraft>;
  /** Seçili dersin numarası. */
  selectedId: number | null;
  onSelect: (courseId: number | null) => void;
}) {
  const c = useColors();
  const courses = useTermCourses();
  const plans = useAppStore((state) => state.finalPlans);
  const removeFinalPlan = useAppStore((state) => state.removeFinalPlan);

  // Finale yüzde kalmayan hesabın puanı olmaz; sonda durur.
  const rows = courses
    .flatMap((course) => {
      const plan = plans.find((item) => item.courseId === course.id);
      return plan ? [{ course, plan, result: planResult(plan) }] : [];
    })
    .sort((a, b) => (b.result?.requiredFinal ?? -Infinity) - (a.result?.requiredFinal ?? -Infinity) || 0);

  if (rows.length === 0) {
    return (
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
        <Empty
          title="Final hesabı yok"
          body="Vize notunu ve yüzdesini yaz, finalden kaç alman gerektiğini gör."
          action="Hesap ekle"
          onAction={() => sheet.show()}
        />
      </View>
    );
  }

  const shown = rows.find((row) => row.course.id === selectedId) ?? rows[0];

  return (
    <Fragment>
      {shown.result ? (
        <Figure
          value={Math.max(0, shown.result.requiredFinal)}
          color={shown.result.requiredFinal > 100 ? c.danger : undefined}
          title={shown.course.name}
          details={[verdict(shown.result.requiredFinal), `Geçme notu ${shown.plan.passing}`]}
        />
      ) : null}
      <LineBoard marker={{ from: `final-${shown.course.id}` }}>
        {rows.map(({ course, result }, index) => {
          const open = course.id === selectedId;
          const last = index === rows.length - 1;
          return (
            <LineRow
              key={`final-${course.id}`}
              id={`final-${course.id}`}
              left={result ? String(Math.max(0, result.requiredFinal)) : undefined}
              node="open"
              height={last ? 40 : 70}
              line={!last}
              index={index}>
              <LineItem
                size="small"
                title={course.name}
                detail={result ? `Yıl içinden ${result.yearPoints} puan, final %${result.finalWeight}` : NO_ROOM}
                open={open}
                onPress={() => onSelect(open ? null : course.id)}>
                <Actions>
                  <SoftButton label="Düzenle" onPress={() => sheet.show({ courseId: course.id })} />
                  <SoftButton
                    label="Sil"
                    danger
                    onPress={() => confirmDelete('Hesap silinsin mi?', course.name, () => removeFinalPlan(course.id))}
                  />
                </Actions>
              </LineItem>
            </LineRow>
          );
        })}
      </LineBoard>
    </Fragment>
  );
}
