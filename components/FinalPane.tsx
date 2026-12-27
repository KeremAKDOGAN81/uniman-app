import { Fragment } from 'react';
import { View } from 'react-native';

import { Figure } from '@/components/Figure';
import type { FinalDraft } from '@/components/forms/FinalSheet';
import { LineItem } from '@/components/line/DayRows';
import { LineBoard, LineRow } from '@/components/line/LineBoard';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, SoftButton, useColors } from '@/components/ui';
import { confirmDelete } from '@/lib/confirm';
import type { ExamTarget } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

function finalWeight(target: ExamTarget): number {
  return 100 - target.midtermWeight - target.extras.reduce((sum, extra) => sum + extra.weight, 0);
}

function verdict(required: number): string {
  if (required > 100) return 'Finalden 100 alsan da yetmiyor';
  if (required <= 0) return 'Yıl içi notun geçmeye yetiyor';
  return 'Finalden en az bu kadar gerekiyor';
}

/** Finalden gereken puanlar, çoktan aza; işaret seçili derste durur. */
export function FinalPane({
  sheet,
  selectedId,
  onSelect,
}: {
  sheet: SheetHandle<FinalDraft>;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const c = useColors();
  const targets = useAppStore((state) => state.examTargets);
  const removeExamTarget = useAppStore((state) => state.removeExamTarget);

  if (targets.length === 0) {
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

  const shown = targets.find((item) => item.id === selectedId) ?? targets[0];
  const sorted = [...targets].sort((a, b) => b.requiredFinal - a.requiredFinal);

  return (
    <Fragment>
      <Figure
        value={Math.max(0, shown.requiredFinal)}
        color={shown.requiredFinal > 100 ? c.danger : undefined}
        title={shown.name}
        details={[verdict(shown.requiredFinal), `Geçme notu ${shown.passing}`]}
      />
      <LineBoard marker={{ from: `final-${shown.id}` }}>
        {sorted.map((item, index) => {
          const open = item.id === selectedId;
          const last = index === sorted.length - 1;
          return (
            <LineRow
              key={`final-${item.id}`}
              id={`final-${item.id}`}
              left={String(Math.max(0, item.requiredFinal))}
              node="open"
              height={last ? 40 : 70}
              line={!last}
              index={index}>
              <LineItem
                size="small"
                title={item.name}
                detail={`Yıl içinden ${item.yearPoints} puan, final %${finalWeight(item)}`}
                open={open}
                onPress={() => onSelect(open ? null : item.id)}>
                <Actions>
                  <SoftButton label="Düzenle" onPress={() => sheet.show({ item })} />
                  <SoftButton
                    label="Sil"
                    danger
                    onPress={() => confirmDelete('Hesap silinsin mi?', item.name, () => removeExamTarget(item.id))}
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
