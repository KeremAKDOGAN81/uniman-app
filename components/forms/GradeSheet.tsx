import { useState } from 'react';
import { View } from 'react-native';

import { CourseField } from '@/components/forms/CourseField';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { ChipRow, Field, Labelled, PrimaryButton } from '@/components/ui';
import { ask } from '@/lib/ask';
import { letterFromScore, pointsFromLetter } from '@/lib/gpa';
import { offerCourseRename } from '@/lib/offerCourseRename';
import { parseNumber, parseScore } from '@/lib/parseNumber';
import { useToast } from '@/lib/toast';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yeni ders için (varsa) ad, düzenleme için kayıt. */
export type GradeDraft = { name?: string; item?: Course };

const LETTERS = LETTER_GRADES.map((letter) => ({
  key: letter,
  label: `${letter}  ${pointsFromLetter(letter).toFixed(1)}`,
}));

export function GradeSheet({ sheet }: { sheet: SheetHandle<GradeDraft> }) {
  return (
    <Sheet sheet={sheet} title={sheet.value?.item ? 'Notu düzenle' : 'Not ekle'}>
      <GradeForm draft={sheet.value ?? {}} close={sheet.close} />
    </Sheet>
  );
}

function GradeForm({ draft: { name: startName, item }, close }: { draft: GradeDraft; close: SheetHandle<GradeDraft>['close'] }) {
  const letterScale = useAppStore((state) => state.letterScale);
  const addCourse = useAppStore((state) => state.addCourse);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const toast = useToast((state) => state.show);
  const [name, setName] = useState(item?.name ?? startName ?? '');
  const [ects, setEcts] = useState(item ? String(item.ects) : '5');
  const [score, setScore] = useState(item?.score100 == null ? '' : String(item.score100));
  const [letter, setLetter] = useState<LetterGrade>(item?.letter ?? 'CC');

  const changeScore = (value: string) => {
    setScore(value);
    const parsed = parseScore(value);
    if (parsed !== null) setLetter(letterFromScore(parsed, letterScale));
  };

  const save = async () => {
    const trimmed = name.trim();
    const credits = parseNumber(ects);
    const score100 = parseScore(score);
    if (!trimmed) {
      ask('Ders adı boş', 'Dersin adını yaz.');
      return;
    }
    if (credits === null || credits <= 0) {
      ask('AKTS eksik', "AKTS 0'dan büyük bir sayı olmalı.");
      return;
    }
    if (score.trim() && score100 === null) {
      ask('Not geçersiz', "100'lük not 0 ile 100 arasında olmalı.");
      return;
    }
    const input = {
      name: trimmed,
      ects: credits,
      letter: score100 === null ? letter : letterFromScore(score100, letterScale),
      score100,
    };
    if (item) await updateCourse(item.id, input);
    else await addCourse(input);
    toast(item ? 'Not güncellendi' : 'Not eklendi');
    close(() => {
      if (item) offerCourseRename(item.name, trimmed);
    });
  };

  return (
    <>
      <CourseField value={name} onChange={setName} />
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
          <Field label="AKTS" value={ects} onChangeText={setEcts} keyboardType="decimal-pad" placeholder="5" />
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
      <PrimaryButton label={item ? 'Değişiklikleri kaydet' : 'Notu ekle'} onPress={() => void save()} />
    </>
  );
}
