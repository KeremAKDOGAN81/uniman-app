import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { AttendanceDraft } from '@/components/forms/AttendanceSheet';
import type { SheetHandle } from '@/components/Sheet';
import { Actions, Empty, PAGE_PADDING, Press, SoftButton, useColors } from '@/components/ui';
import { type } from '@/constants/typography';
import { confirmDelete } from '@/lib/confirm';
import { formatMissedDay } from '@/lib/dates';
import { revealed, rowEnter, rowExit, rowLayout } from '@/lib/motion';
import type { AttendanceItem } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';

/** Bundan çok hak ayrı parçalarla okunmaz, tek çizgi olur. */
const MOST_PIECES = 16;

/** Yatık çizgi: her parça bir hak, dolu parçalar kullanılanlar. */
function RightsLine({ used, limit }: { used: number; limit: number }) {
  const c = useColors();
  const left = limit - used;
  const color = left <= 0 ? c.danger : left === 1 || used / limit >= 0.75 ? c.warning : c.accent;
  if (limit > MOST_PIECES) {
    return (
      <View style={[styles.piece, { backgroundColor: c.line }]}>
        <View style={[styles.piece, { width: `${Math.min(100, (used / limit) * 100)}%`, backgroundColor: color }]} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: limit }, (_, index) => (
        <View key={index} style={[styles.piece, { flex: 1, backgroundColor: index < used ? color : c.line }]} />
      ))}
    </View>
  );
}

export function AttendancePane({
  sheet,
  absence,
}: {
  sheet: SheetHandle<AttendanceDraft>;
  absence: SheetHandle<string>;
}) {
  const c = useColors();
  const attendance = useAppStore((state) => state.attendance);
  const [openId, setOpenId] = useState<number | null>(null);

  if (attendance.length === 0) {
    return (
      <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 22 }}>
        <Empty
          title="Takipte ders yok"
          body="Dersi ve devamsızlık hakkını ekle, kaç hakkın kaldığını buradan gör."
          action="Ders ekle"
          onAction={() => sheet.show()}
        />
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: PAGE_PADDING, paddingTop: 10, gap: 30 }}>
      {attendance.map((item, index) => {
        const left = item.limit - item.used;
        const open = openId === item.id;
        return (
          <Animated.View key={item.id} layout={rowLayout} entering={rowEnter(index)} exiting={rowExit}>
            <Press
              onPress={() => setOpenId(open ? null : item.id)}
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${item.name}, ${item.limit} haktan ${item.used} kullanıldı`}
              style={{ gap: 11 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <Text style={[type.item, { color: c.text, flex: 1 }]}>{item.name}</Text>
                <Text style={[type.smallStrong, { color: left <= 0 ? c.danger : c.muted }]}>
                  {left <= 0 ? 'Hakkın doldu' : `${left} hak kaldı`}
                </Text>
              </View>
              <RightsLine used={item.used} limit={item.limit} />
            </Press>
            {open ? (
              <AttendanceDetails item={item} sheet={sheet} absence={absence} />
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

function AttendanceDetails({
  item,
  sheet,
  absence,
}: {
  item: AttendanceItem;
  sheet: SheetHandle<AttendanceDraft>;
  absence: SheetHandle<string>;
}) {
  const c = useColors();
  const bumpAttendance = useAppStore((state) => state.bumpAttendance);
  const removeAttendanceDate = useAppStore((state) => state.removeAttendanceDate);
  const removeAttendance = useAppStore((state) => state.removeAttendance);
  const undated = item.used - item.missedDates.length;

  return (
    <Animated.View entering={revealed} style={{ gap: 14, paddingTop: 16 }}>
      {item.used > 0 ? (
        <Actions>
          {item.missedDates.map((date) => (
            <SoftButton
              key={date}
              label={`${formatMissedDay(date)}  ×`}
              accessibilityLabel={`${formatMissedDay(date)} devamsızlığını sil`}
              onPress={() =>
                confirmDelete('Bu devamsızlık silinsin mi?', `${item.name}, ${formatMissedDay(date)}`, () =>
                  removeAttendanceDate(item.id, date)
                )
              }
            />
          ))}
          {undated > 0 ? (
            <SoftButton
              label={`Günü belli olmayan ${undated}  ×`}
              accessibilityLabel="Günü belli olmayan bir devamsızlığı sil"
              onPress={() =>
                confirmDelete('Bir devamsızlık silinsin mi?', `${item.name}, günü belli olmayan`, () =>
                  bumpAttendance(item.id, -1)
                )
              }
            />
          ) : null}
        </Actions>
      ) : (
        <Text style={[type.small, { color: c.muted }]}>Henüz devamsızlık yok.</Text>
      )}
      <Actions>
        <SoftButton label="Devamsızlık ekle" disabled={item.used >= item.limit} onPress={() => absence.show(item.name)} />
        <SoftButton label="Düzenle" onPress={() => sheet.show({ item })} />
        <SoftButton
          label="Sil"
          danger
          onPress={() => confirmDelete('Ders takipten çıkarılsın mı?', item.name, () => removeAttendance(item.id))}
        />
      </Actions>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  piece: { height: 6, borderRadius: 3 },
});
