import { LineItem } from '@/components/line/DayRows';
import { LineRow } from '@/components/line/LineBoard';
import { Actions, SoftButton } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import { dueLabel } from '@/lib/dayLine';
import { hapticSuccess } from '@/lib/haptics';
import type { Reminder } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Çizgi üzerinde bir sınav ya da ödev. */
export function ReminderRow({
  item,
  course,
  now,
  open,
  onToggle,
  onEdit,
  index,
  last,
}: {
  item: Reminder;
  /** Dersin adı; ders sayfasında ve derssiz kayıtta boş. */
  course?: string;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  index: number;
  last?: boolean;
}) {
  const toggleReminder = useAppStore((state) => state.toggleReminder);
  const removeReminder = useAppStore((state) => state.removeReminder);
  const due = dueLabel(item.dueAt, now);
  const kind = item.kind === 'sinav' ? 'Sınav' : 'Ödev';
  return (
    <LineRow
      id={`hatirlatma-${item.id}`}
      left={due.day}
      node={item.done ? 'filled' : 'open'}
      height={last ? 40 : 68}
      line={!last}
      index={index}>
      <LineItem
        title={item.title}
        detail={[`${kind}, ${item.done ? 'tamamlandı' : due.detail}`, course].filter(Boolean).join('\n')}
        faded={item.done}
        struck={item.done}
        open={open}
        onPress={onToggle}>
        <Actions>
          <SoftButton
            label={item.done ? 'Geri al' : 'Tamamlandı'}
            onPress={() => {
              hapticSuccess();
              void toggleReminder(item.id);
            }}
          />
          <SoftButton label="Düzenle" onPress={onEdit} />
          <SoftButton
            label="Sil"
            danger
            onPress={() => confirmDelete('Hatırlatma silinsin mi?', item.title, () => removeReminder(item.id))}
          />
        </Actions>
      </LineItem>
    </LineRow>
  );
}
