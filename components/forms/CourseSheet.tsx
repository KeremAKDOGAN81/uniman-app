import { useContext, useState } from 'react';
import { Text, View } from 'react-native';

import { ScaleSheet } from '@/components/forms/ScaleSheet';
import { SaveButton, Sheet, useSheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { ChipRow, Field, Labelled, SoftButton, useColors, type Option } from '@/components/ui';
import { type } from '@/constants/typography';
import { ask } from '@/lib/ask';
import { offerRepeat } from '@/lib/courseChoice';
import { letterFromScore, pointsFromLetter, scaleHint, scaleLimits, scaleName } from '@/lib/gpa';
import { parseNumber, parseScore } from '@/lib/parseNumber';
import { earlierCourse } from '@/lib/termScope';
import { useToast } from '@/lib/toast';
import { LETTER_GRADES, type Course, type LetterGrade } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Düzenleme için ders; yeni ders için dönemi (verilmezse etkin dönem). `letter`, seçili gelecek harf. */
export type CourseDraft = { item?: Course; termId?: number; letter?: LetterGrade };

const NO_LETTER = '';
const NO_REPEAT = 0;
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
  const c = useColors();
  const scaleSheet = useSheet();
  const { markEdited } = useContext(SheetFormContext);
  const letterScale = useAppStore((state) => state.letterScale);
  const ownScale = useAppStore((state) => state.calc.ownScale);
  const activeTermId = useAppStore((state) => state.activeTermId);
  const addCourse = useAppStore((state) => state.addCourse);
  const updateCourse = useAppStore((state) => state.updateCourse);
  const toast = useToast((state) => state.show);
  const [name, setName] = useState(item?.name ?? '');
  const [credits, setCredits] = useState(item?.credits == null ? '' : String(item.credits));
  const [score, setScore] = useState(item?.score100 == null || startLetter ? '' : String(item.score100));
  const [letter, setLetter] = useState<LetterGrade | typeof NO_LETTER>(startLetter ?? item?.letter ?? NO_LETTER);
  const courseTermId = item?.termId ?? termId ?? activeTermId;
  // Eklerken sorulan tekrar bağı burada sonradan kurulur ya da kaldırılır.
  const [older] = useState(() => {
    if (!item) return null;
    const { courses, terms } = useAppStore.getState();
    const course = courses.find((other) => other.id === item.repeatsId) ?? earlierCourse(item, courses, terms);
    return course && { id: course.id, termName: terms.find((term) => term.id === course.termId)?.name ?? '' };
  });
  const [repeatsId, setRepeatsId] = useState(item?.repeatsId ?? NO_REPEAT);

  /** 100'lük notun harfi; sınırlar bu form açıkken de değişebilir. */
  const letterOf = (value: string) => {
    const parsed = parseScore(value);
    const { letterScale: scale, calc } = useAppStore.getState();
    return parsed === null ? letter : letterFromScore(parsed, scaleLimits(scale, calc.ownScale));
  };
  const changeScore = (value: string) => {
    setScore(value);
    setLetter(letterOf(value));
  };
  const limitsChanged = () => {
    const next = letterOf(score);
    if (next === letter) return;
    // Yazı yazılmadı ama harf değişti; form kaydedilmeden kapatılırsa sorulsun.
    markEdited();
    setLetter(next);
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
    const grade = {
      credits: ects,
      letter: letter || null,
      score100,
      ...(older ? { repeatsId: repeatsId || null } : {}),
    };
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
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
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
      <View style={{ gap: 10, alignItems: 'flex-start' }}>
        <Text style={[type.small, { color: c.muted }]}>
          {`100'lük notun harfi ${scaleName(letterScale, ownScale)} sınırlarıyla bulunur: ${scaleHint(scaleLimits(letterScale, ownScale))}.`}
        </Text>
        <SoftButton label="Sınırları değiştir" onPress={() => scaleSheet.show()} />
      </View>
      {older ? (
        <Labelled label="Tekrar mı?">
          <ChipRow
            options={[
              { key: NO_REPEAT, label: 'Hayır' },
              { key: older.id, label: `${older.termName} dersinin tekrarı` },
            ]}
            value={repeatsId}
            onChange={setRepeatsId}
          />
        </Labelled>
      ) : null}
      <SaveButton label={item ? 'Değişiklikleri kaydet' : 'Dersi ekle'} onSave={save} />
      <ScaleSheet sheet={scaleSheet} editing={{ courseId: item?.id, onSaved: limitsChanged }} />
    </>
  );
}
