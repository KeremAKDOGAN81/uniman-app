import { useContext, useState } from 'react';
import { Text, View } from 'react-native';

import { SaveButton, Sheet, type SheetHandle } from '@/components/Sheet';
import { SheetFormContext } from '@/components/sheetForm';
import { Field, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { useActiveTerm, useTermCourses } from '@/hooks/useTermData';
import { ask } from '@/lib/ask';
import { normalizeCourseName } from '@/lib/courseName';
import { formatTurkishDay, isUpcoming, parseTurkishDay, typeTurkishDay } from '@/lib/dates';
import { nextTermName, termDatesFit } from '@/lib/terms';
import { useToast } from '@/lib/toast';
import type { Term } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Yeni dönem başlatma, arşive geçmiş dönem ekleme ya da var olanı düzenleme. */
export type TermDraft = { mode: 'start' | 'past' | 'edit'; item?: Term };

const TITLES = { start: 'Yeni dönem', past: 'Geçmiş dönem ekle', edit: 'Dönemi düzenle' };
const BUTTONS = { start: 'Dönemi başlat', past: 'Dönemi ekle', edit: 'Değişiklikleri kaydet' };

export function TermSheet({ sheet }: { sheet: SheetHandle<TermDraft> }) {
  return (
    <Sheet sheet={sheet} title={TITLES[sheet.value?.mode ?? 'start']}>
      {sheet.value ? <TermForm draft={sheet.value} close={sheet.close} /> : null}
    </Sheet>
  );
}

function TermForm({ draft: { mode, item }, close }: { draft: TermDraft; close: SheetHandle<TermDraft>['close'] }) {
  const startTerm = useAppStore((state) => state.startTerm);
  const addPastTerm = useAppStore((state) => state.addPastTerm);
  const updateTerm = useAppStore((state) => state.updateTerm);
  const activateTerm = useAppStore((state) => state.activateTerm);
  const toast = useToast((state) => state.show);
  const c = useColors();
  const { whileSaving } = useContext(SheetFormContext);
  // Form açıkken arşive giden dönem; başlatınca etkin dönem değişse de ekranda bu kalır.
  const active = useActiveTerm();
  const [current] = useState(active);
  const [name, setName] = useState(
    () => item?.name ?? (mode === 'start' && current ? nextTermName(current.name, new Date()) : '')
  );
  const [start, setStart] = useState(item?.startsOn ? formatTurkishDay(item.startsOn) : '');
  const [end, setEnd] = useState(item?.endsOn ? formatTurkishDay(item.endsOn) : '');

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      ask('Dönemin adı boş', 'Örneğin 2026-2027 Güz yaz.');
      return;
    }
    const startsOn = parseTurkishDay(start);
    const endsOn = parseTurkishDay(end);
    if ((start && !startsOn) || (end && !endsOn)) {
      ask('Tarih anlaşılmadı', 'Günü 08.02.2027 biçiminde yaz.');
      return;
    }
    if (!termDatesFit({ startsOn, endsOn })) {
      ask('Tarihler uyuşmuyor', 'Son ders günü ilk ders gününden sonra olmalı.');
      return;
    }
    const input = { name: trimmed, startsOn, endsOn };
    const result =
      mode === 'start'
        ? await startTerm(input)
        : item
          ? await updateTerm(item.id, input)
          : await addPastTerm(input);
    if (result === 'yearless') {
      ask('Dönemin yılını da yaz', 'Örneğin 2025-2026 Güz. Dönemler yılına göre sıralanıyor, arşivde yılı yazmayan bir dönem zaten var.');
      return;
    }
    if (result === 'duplicate') {
      const { terms, activeTermId } = useAppStore.getState();
      const same = terms.find((term) => normalizeCourseName(term.name) === normalizeCourseName(trimmed));
      // Yanlışlıkla başlatılıp geri alınan dönem arşivdedir; yenisi yerine o açılır.
      if (mode === 'start' && same && same.id !== activeTermId) {
        // Boş bırakılan tarih, dönemin kayıtlı tarihini silmez.
        const dates = { startsOn: startsOn ?? same.startsOn, endsOn: endsOn ?? same.endsOn };
        if (!termDatesFit(dates)) {
          ask(
            'Tarihler uyuşmuyor',
            `Son ders günü ilk ders gününden sonra olmalı. Arşivdeki ${same.name} için kayıtlı ${
              startsOn ? `son gün ${formatTurkishDay(dates.endsOn!)}` : `ilk gün ${formatTurkishDay(dates.startsOn!)}`
            }.`
          );
          return;
        }
        ask(
          `${same.name} arşivde var`,
          `Etkin yaparsan içindekilerle geri gelir, ${current?.name} arşive kaydedilir.`,
          [
            { text: 'Vazgeç', style: 'cancel' },
            {
              text: 'Etkin yap',
              onPress: () =>
                void whileSaving(async () => {
                  await activateTerm(same.id);
                  await updateTerm(same.id, { name: same.name, ...dates });
                  toast(`${same.name} etkin`);
                  close();
                }),
            },
          ]
        );
        return;
      }
      ask('Bu adda bir dönem var', `${trimmed} zaten kayıtlı.`);
      return;
    }
    toast(
      mode === 'start' ? `${current?.name} arşive kaydedildi` : item ? 'Dönem güncellendi' : 'Dönem arşive eklendi'
    );
    close();
  };

  return (
    <>
      <Field label="Dönemin adı" value={name} onChangeText={setName} placeholder="2026-2027 Güz" />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="İlk ders günü"
            value={start}
            onChangeText={(text) => setStart(typeTurkishDay(text))}
            keyboardType="number-pad"
            placeholder="08.02.2027"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Son ders günü"
            value={end}
            onChangeText={(text) => setEnd(typeTurkishDay(text))}
            keyboardType="number-pad"
            placeholder="28.05.2027"
          />
        </View>
      </View>
      <Text style={[type.small, { color: c.muted }]}>
        Tarihler isteğe bağlı. Yazarsan bu günlerin dışında ders bildirimi ve sabah özeti gelmez.
      </Text>
      {mode === 'start' && current ? <Closing term={current} /> : null}
      <SaveButton label={BUTTONS[mode]} onSave={save} />
    </>
  );
}

/** Yeni dönem başlayınca eskisine ne olacağı. */
function Closing({ term }: { term: Term }) {
  const c = useColors();
  const courses = useTermCourses(term.id);
  const notes = useAppStore((state) => state.notes);
  const reminders = useAppStore((state) => state.reminders);
  const [now] = useState(() => new Date());
  const ids = new Set(courses.map((course) => course.id));
  const isHere = ({ courseId }: { courseId: number | null }) => courseId !== null && ids.has(courseId);
  const coming = reminders.filter((item) => isHere(item) && !item.done && isUpcoming(item.dueAt, now)).length;

  return (
    <Text style={[type.body, { color: c.muted }]}>
      {`${term.name} arşive kaydedilir: ${courses.length} ders, ${notes.filter(isHere).length} not. Ders bildirimleri kapanır.`}
      {coming > 0 ? ` Yaklaşan ${coming} sınav ve ödevin hatırlatması kalır.` : ''}
    </Text>
  );
}
