import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';

import { HolidaySheet } from '@/components/forms/HolidaySheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import { Page, PageHeader } from '@/components/Page';
import { useSheet } from '@/components/Sheet';
import { Actions, RoundButton, SoftButton } from '@/components/ui';
import { useClock } from '@/hooks/useClock';
import { holidayDetail, holidayList } from '@/lib/calendar';
import { confirmDelete } from '@/lib/confirm';
import { dayFromNow, toDateInput } from '@/lib/dates';
import { dayLabel } from '@/lib/dayLine';
import type { Holiday } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Bir yıl içindeki resmî tatiller ve kullanıcının tatilleri; işaret bugünde durur. */
export default function HolidaysScreen() {
  const router = useRouter();
  const now = useClock(60000);
  const own = useAppStore((state) => state.holidays);
  const removeHoliday = useAppStore((state) => state.removeHoliday);
  const sheet = useSheet<Holiday>();
  const [openId, setOpenId] = useState<number | null>(null);

  const today = toDateInput(now);
  const items = useMemo(() => holidayList(own, today, dayFromNow({ months: 12 })), [own, today]);
  const past = items.filter((item) => item.endsOn < today);
  const coming = items.filter((item) => item.endsOn >= today);

  const row = (item: (typeof items)[number], index: number, last: boolean) => {
    const mine = 'id' in item ? item : null;
    const id = mine ? `tatil-${mine.id}` : `resmi-${item.startsOn}-${item.name}`;
    const open = mine !== null && openId === mine.id;
    const detail = mine ? holidayDetail(item) : `Resmî tatil, ${holidayDetail(item)}`;
    return (
      <LineRow
        key={id}
        id={id}
        left={dayLabel(new Date(`${item.startsOn}T12:00:00`), now)}
        node="open"
        height={last ? 40 : detail.includes('\n') ? 94 : 70}
        line={!last}
        index={index}>
        <LineItem
          size="small"
          title={item.name}
          detail={detail}
          faded={item.endsOn < today}
          open={open}
          onPress={mine ? () => setOpenId(open ? null : mine.id) : undefined}>
          {mine ? (
            <Actions>
              <SoftButton label="Düzenle" onPress={() => sheet.show(mine)} />
              <SoftButton
                label="Sil"
                danger
                onPress={() => confirmDelete('Tatil silinsin mi?', mine.name, () => removeHoliday(mine.id))}
              />
            </Actions>
          ) : null}
        </LineItem>
      </LineRow>
    );
  };

  return (
    <Page
      header={
        <PageHeader
          title="Tatiller"
          actions={
            <>
              <RoundButton icon="add" filled label="Tatil ekle" onPress={() => sheet.show()} />
              <RoundButton icon="close" label="Kapat" onPress={() => router.back()} />
            </>
          }
        />
      }>
      <LineBoard marker={{ from: 'bugun', label: 'Bugün' }}>
        {past.map((item, index) => row(item, index, false))}
        <LineRow key="bugun" id="bugun" left="Bugün" height={64} index={past.length}>
          <LineItem size="small" faded title="Tatilde ders bildirimi ve sabah özeti gelmez" />
        </LineRow>
        {coming.map((item, index) => row(item, past.length + 1 + index, index === coming.length - 1))}
      </LineBoard>
      <HolidaySheet sheet={sheet} />
    </Page>
  );
}
