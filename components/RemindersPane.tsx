import { Fragment, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import type { ReminderDraft } from '@/components/forms/ReminderSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { ReminderRow } from '@/components/ReminderRow';
import type { SheetHandle } from '@/components/Sheet';
import { ChipRow, Empty, PAGE_PADDING, type Option } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { isUpcoming } from '@/lib/dates';
import { findNextExam } from '@/lib/homeInsights';
import { useAppStore } from '@/store/useAppStore';

type Filter = 'open' | 'past' | 'done' | 'all';

const FILTERS: Option<Filter>[] = [
  { key: 'open', label: 'Yaklaşan' },
  { key: 'past', label: 'Zamanı geçen' },
  { key: 'done', label: 'Tamamlanan' },
  { key: 'all', label: 'Tümü' },
];

const NONE: Record<Filter, string> = {
  open: 'Yaklaşan bir şey yok',
  past: 'Zamanı geçen yok',
  done: 'Tamamlanan yok',
  all: 'Hatırlatma yok',
};

/** Sınav ve ödevler tarih sırasıyla; işaret şu anda durur. */
export function RemindersPane({ sheet }: { sheet: SheetHandle<ReminderDraft> }) {
  const reminders = useAppStore((state) => state.reminders);
  const now = useClock(15000);
  const [filter, setFilter] = useState<Filter>('open');
  const [openId, setOpenId] = useState<number | null>(null);

  // Yeni hatırlatma hep ileri tarihli; eklenince göründüğü listeye geç.
  const adding = sheet.open && !sheet.value?.item;
  useEffect(() => {
    if (adding) setFilter((last) => (last === 'all' ? last : 'open'));
  }, [adding]);


  const { past, coming } = useMemo(() => {
    const shown = reminders
      .filter((item) => {
        if (filter === 'all') return true;
        if (filter === 'done') return item.done;
        return !item.done && isUpcoming(item.dueAt, now) === (filter === 'open');
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    return {
      past: shown.filter((item) => !isUpcoming(item.dueAt, now)),
      coming: shown.filter((item) => isUpcoming(item.dueAt, now)),
    };
  }, [reminders, filter, now]);

  if (reminders.length === 0) {
    return (
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
        <Empty
          title="Hatırlatma yok"
          body="Sınav ya da ödev tarihini ekle, zamanı gelince haber verelim."
          action="Hatırlatma ekle"
          onAction={() => sheet.show()}
        />
      </View>
    );
  }

  const exam = findNextExam(reminders, now);
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const count = past.length + coming.length;
  const row = (item: (typeof reminders)[number], index: number) => (
    <ReminderRow
      key={item.id}
      item={item}
      now={now}
      index={index}
      last={index === count - 1 && !(filter === 'all' && coming.length === 0)}
      open={openId === item.id}
      onToggle={() => setOpenId((last) => (last === item.id ? null : item.id))}
      onEdit={() => sheet.show({ item })}
    />
  );
  // Şu an, yalnızca sırada bekleyenlerin göründüğü listelerde anlamlı.
  const showNow = filter === 'open' || filter === 'all';

  return (
    <Fragment>
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingBottom: 24 }}>
        <ChipRow options={FILTERS} value={filter} onChange={setFilter} />
      </View>
      {count === 0 ? (
        <View style={{ paddingHorizontal: PAGE_PADDING }}>
          <Empty title={NONE[filter]} />
        </View>
      ) : (
        <LineBoard marker={showNow ? { from: 'simdi', label: time } : null}>
          {past.map((item, index) => row(item, index))}
          {showNow ? (
            <LineRow key="simdi" id="simdi" left={time} height={62} line={coming.length > 0} index={past.length}>
              <LineItem size="small" faded title={exam ? `Sıradaki sınava ${exam.countdown}` : 'Şimdi'} />
            </LineRow>
          ) : null}
          {coming.map((item, index) => row(item, past.length + index))}
        </LineBoard>
      )}
    </Fragment>
  );
}
