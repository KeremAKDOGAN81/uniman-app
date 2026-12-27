import { useState } from 'react';
import { Text, View } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { Field, RoundButton, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useCourse } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { confirmAction } from '@/lib/confirm';
import { chosenCourse, offerRepeat, resolveCourse, type CourseChoice } from '@/lib/courseChoice';
import { calculateRequiredFinal, finalMessage } from '@/lib/finalGrade';
import { parseNumber, parseScore } from '@/lib/parseNumber';
import { useAppStore } from '@/store/useAppStore';

/** Dersin hesabı varsa onu düzenler. */
export type FinalDraft = { courseId?: number };

type Row = { id: number; score: string; weight: string };

export function FinalSheet({ sheet, onSaved }: { sheet: SheetHandle<FinalDraft>; onSaved: (courseId: number) => void }) {
  return (
    <Sheet sheet={sheet} title="Final hesabı">
      <FinalForm draft={sheet.value ?? {}} close={sheet.close} onSaved={onSaved} />
    </Sheet>
  );
}

function FinalForm({
  draft: { courseId: startCourseId },
  close,
  onSaved,
}: {
  draft: FinalDraft;
  close: SheetHandle<FinalDraft>['close'];
  onSaved: (courseId: number) => void;
}) {
  const c = useColors();
  const activeTermId = useAppStore((state) => state.activeTermId);
  const finalPlans = useAppStore((state) => state.finalPlans);
  const saveFinalPlan = useAppStore((state) => state.saveFinalPlan);
  const course = useCourse(startCourseId);
  // Kaydedince form kapanırken düzenleme görünümüne geçmesin.
  const [item] = useState(() => finalPlans.find((plan) => plan.courseId === startCourseId));
  const [choice, setChoice] = useState<CourseChoice>({ courseId: course?.id ?? null, name: course?.name ?? '' });
  const [passing, setPassing] = useState(String(item?.passing ?? 60));
  // İlk satır vize, sonrakiler ödev, quiz, proje.
  const [rows, setRows] = useState<Row[]>([
    { id: 0, score: item ? String(item.midtermScore) : '', weight: String(item?.midtermWeight ?? 40) },
    ...(item?.extras ?? []).map((extra, index) => ({
      id: index + 1,
      score: String(extra.score),
      weight: String(extra.weight),
    })),
  ]);

  const change = (id: number, part: Partial<Row>) =>
    setRows((all) => all.map((row) => (row.id === id ? { ...row, ...part } : row)));

  const passingScore = parseScore(passing);
  const parsed = rows.map((row) => ({ score: parseScore(row.score), weight: parseNumber(row.weight) }));
  const complete =
    passingScore !== null && parsed.every((row) => row.score !== null && row.weight !== null && row.weight > 0);
  const [midterm, ...extras] = parsed.map((row) => ({ score: row.score ?? 0, weight: row.weight ?? 0 }));
  const result = complete
    ? calculateRequiredFinal({
        passing: passingScore,
        midtermScore: midterm.score,
        midtermWeight: midterm.weight,
        extras,
      })
    : null;

  const save = async () => {
    if (choice.courseId === null && !choice.name.trim()) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (passingScore === null || !result) {
      ask('Notlar eksik', 'Geçme notu ile her notu 0 ile 100 arasında, yüzdesiyle birlikte yaz.');
      return;
    }
    if (!result.ok) {
      ask('Yüzdeler fazla', result.error);
      return;
    }
    const write = async () => {
      const { courseId, repeats } = await resolveCourse(choice);
      if (courseId === null) return;
      await saveFinalPlan({
        courseId,
        passing: passingScore,
        midtermScore: midterm.score,
        midtermWeight: midterm.weight,
        extras,
      });
      onSaved(courseId);
      close(() => offerRepeat(courseId, repeats));
    };
    const chosen = chosenCourse(choice);
    if (!item && finalPlans.some((plan) => plan.courseId === chosen?.id)) {
      confirmAction('Bu dersin hesabı var', `${chosen?.name} için kayıtlı hesabın yerine bu geçer.`, write, 'Değiştir');
      return;
    }
    await write();
  };

  return (
    <>
      {item ? (
        <Text style={[type.item, { color: c.text }]}>{course?.name}</Text>
      ) : (
        <CourseField value={choice} onChange={setChoice} termId={course?.termId ?? activeTermId} />
      )}
      <Field label="Dersi geçme notu" value={passing} onChangeText={setPassing} keyboardType="decimal-pad" placeholder="60" />
      {rows.map((row, index) => (
        <View key={row.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
          <View style={{ flex: 1.4 }}>
            <Field
              label={index === 0 ? 'Vize notun' : `${index}. ek not`}
              value={row.score}
              onChangeText={(score) => change(row.id, { score })}
              keyboardType="decimal-pad"
              placeholder="70"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Yüzdesi"
              value={row.weight}
              onChangeText={(weight) => change(row.id, { weight })}
              keyboardType="decimal-pad"
              placeholder={index === 0 ? '40' : '10'}
            />
          </View>
          {index > 0 ? (
            <RoundButton
              icon="trash-outline"
              label={`${index}. ek notu kaldır`}
              onPress={() => setRows((all) => all.filter((other) => other.id !== row.id))}
            />
          ) : null}
        </View>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <SoftButton
          label="Ödev, quiz ya da proje ekle"
          onPress={() =>
            setRows((all) => [...all, { id: Math.max(...all.map((row) => row.id)) + 1, score: '', weight: '' }])
          }
        />
      </View>
      {result ? (
        <Text accessibilityLiveRegion="polite" style={[type.body, { color: result.ok ? c.text : c.danger }]}>
          {result.ok ? finalMessage(result.requiredFinal).text : result.error}
        </Text>
      ) : null}
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Hesabı kaydet'} onSave={save} />
    </>
  );
}
