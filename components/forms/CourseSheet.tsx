import { useState } from 'react';
import { View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Field, Labelled, type Option } from '@/components/ui';
import { ask } from '@/lib/ask';
import { offerRepeat } from '@/lib/courseChoice';
import { letterFromScore, pointsFromLetter } from '@/lib/gpa';
import { parseNumber, parseScore } from '@/lib/parseNumber';
import { earlierCourse } from '@/lib/termScope';
import { useToast } from '@/lib/toast';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Düzenleme için ders; yeni ders için dönemi (verilmezse etkin dönem). `letter`, seçili gelecek harf. */
export type CourseDraft = { item?: Course; termId?: number; letter?: LetterGrade };

const NO_LETTER = '';
const LETTERS: Option<LetterGrade | typeof NO_LETTER>[] = [
  { key: NO_LETTER, label: 'Not yok' },
  ...LETTER_GRADES.map((letter) => ({ key: letter, label: `${letter}  ${pointsFromLetter(letter).toFixed(1)}` })),
];

/** Dersin adı, AKTS'si ve harf notu. Ad yalnızca buradan değişir. */
export function CourseSheet({ sheet }: { sheet: SheetHandle<CourseDraft> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Dersi düzenle' : 'Ders ekle'}>
      <CourseForm draft={sheet.value ?? {}} close={sheet.close} />
    </Sheet>
  );
}

function CourseForm({
  draft: { item, termId, letter: startLetter },
  close,
}: {
  draft: CourseDraft;
  close: SheetHandle<CourseDraft>['close'];
}) {
  const letterScale = useAppStore((state) => state.letterScale);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const addCourse = useAppStore((state) => state.addCourse);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const toast = useToast((state) => state.show);
  const [name, setName] = useState(item?.name ?? '');
  const [credits, setCredits] = useState(item?.credits == null ? '' : String(item.credits));
  const [score, setScore] = useState(item?.score100 == null || startLetter ? '' : String(item.score100));
  const [letter, setLetter] = useState<LetterGrade | typeof NO_LETTER>(startLetter ?? item?.letter ?? NO_LETTER);
  const courseTermId = item?.termId ?? termId ?? activeTermId;

  const changeScore = (value: string) => {
    setScore(value);
    const parsed = parseScore(value);
    if (parsed !== null) setLetter(letterFromScore(parsed, letterScale));
  };

  const save = async () => {
    const trimmed = name.trim();
    const ects = parseNumber(credits);
    const score100 = parseScore(score);
    if (!trimmed) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (credits.trim() || letter) {
      if (ects === null || ects <= 0) {
        ask('AKTS eksik', "AKTS 0'dan büyük bir sayı olmalı.");
        return;
      }
    }
    if (score.trim() && score100 === null) {
      ask('Not geçersiz', "100'lük not 0 ile 100 arasında olmalı.");
      return;
    }
    const grade = { credits: ects, letter: letter || null, score100 };
    const added = item ? null : await addCourse(courseTermId, trimmed);
    const result =
      added === 'duplicate' ? added : await updateCourse(added?.id ?? item!.id, { ...grade, name: trimmed });
    if (result === 'duplicate') {
      const term = useAppStore.getState().terms.find((other) => other.id === courseTermId);
      ask('Bu adda bir ders var', `${term?.name} döneminde ${trimmed} zaten kayıtlı.`);
      return;
    }
    toast(item ? 'Ders güncellendi' : 'Ders eklendi');
    close(() => {
      const { courses, terms } = useAppStore.getState();
      if (added && added !== 'duplicate') offerRepeat(added.id, earlierCourse(added, courses, terms));
    });
  };

  return (
    <>
      <Field label="Ders" value={name} onChangeText={setName} placeholder="Veri Yapıları" />
      <Labelled label="Harf notu">
        <ChipRow
          options={LETTERS}
          value={letter}
          onChange={(next) => {
            setLetter(next);
            setScore('');
          }}
        />
      </Labelled>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="AKTS" value={credits} onChangeText={setCredits} keyboardType="decimal-pad" placeholder="5" />
        </View>
        <View style={{ flex: 1.4 }}>
          <Field
            label="100'lük (isteğe bağlı)"
            value={score}
            onChangeText={changeScore}
            keyboardType="decimal-pad"
            placeholder="78"
          />
        </View>
      </View>
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Dersi ekle'} onSave={save} />
    </>
  );
}
