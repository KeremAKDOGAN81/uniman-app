import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildDayLine,
  dueLabel,
  gpaBetweenStops,
  gradeStops,
  liveRow,
  nextClassDay,
  shortDuration,
} from '@/lib/dayLine';
import { comingWeek } from '@/lib/dates';

let id = 0;
const ders = (weekday, title, startTime, endTime) => ({ id: ++id, weekday, title, startTime, endTime, room: '' });
const sali = [
  ders('Salı', 'Olasılık', '14:00', '15:50'),
  ders('Salı', 'Denklemler', '09:00', '10:50'),
  ders('Salı', 'Veri', '11:00', '12:50'),
];
const an = (saat) => new Date(`2026-10-13T${saat}:00`); // Salı
const ozet = (line) => line.rows.map((r) => (r.kind === 'gap' ? `boş ${r.minutes}` : `${r.item.title} ${r.state}`));

test('dersler saat sırasıyla, aradaki boşluklarla birlikte dizilir', () => {
  assert.deepEqual(ozet(buildDayLine(sali, an('10:24'))), [
    'Denklemler live',
    'boş 10',
    'Veri next',
    'boş 70',
    'Olasılık next',
  ]);
});

test('işaret şu anki dersin geçen süresi kadar ilerisinde durur', () => {
  const line = buildDayLine(sali, an('09:55'));
  assert.deepEqual(line.marker, { row: line.rows[0].key, ratio: 0.5 });
  assert.equal(line.rows[0].minutesLeft, 55);
});

test('işaret boş saatte boşluğun içinde durur, biten dersler geçmiş sayılır', () => {
  const line = buildDayLine(sali, an('13:25'));
  assert.deepEqual(line.marker, { row: line.rows[3].key, ratio: 0.5 });
  assert.deepEqual(ozet(line), ['Denklemler past', 'boş 10', 'Veri past', 'boş 70', 'Olasılık next']);
});

test('ders biter bitmez sıradaki derse geçilir', () => {
  const bitisik = [ders('Salı', 'A', '09:00', '10:00'), ders('Salı', 'B', '10:00', '11:00')];
  const line = buildDayLine(bitisik, an('10:00'));
  assert.deepEqual(ozet(line), ['A past', 'B live']);
  assert.deepEqual(line.marker, { row: line.rows[1].key, ratio: 0 });
});

test('ilk dersten önce, son dersten sonra ve başka günde işaret derslerin dışındadır', () => {
  assert.equal(buildDayLine(sali, an('08:00')).marker, 'before');
  assert.equal(buildDayLine(sali, an('15:50')).marker, 'after');
  const baskaGun = buildDayLine(sali, null);
  assert.equal(baskaGun.marker, null);
  assert.ok(baskaGun.rows.every((r) => r.kind === 'gap' || r.state === 'next'));
  assert.equal(baskaGun.endTime, '15:50');
});

test('ders olmayan gün boş çizgi verir', () => {
  assert.deepEqual(buildDayLine([], an('10:00')), { rows: [], marker: null, endTime: null });
});

test('yedekten gelen çakışan ya da bitişi hatalı ders çizgiyi bozmaz', () => {
  const line = buildDayLine([ders('Salı', 'A', '09:00', '11:00'), ders('Salı', 'B', '10:00', '09:00')], an('10:30'));
  assert.deepEqual(ozet(line), ['A live', 'B live']);
  assert.equal(line.endTime, '11:00');
  assert.deepEqual(line.marker, { row: line.rows[1].key, ratio: 0.5 });
});

test('çakışan derslerde işaret geriye sıçramadan, sonraki ders başlayınca onun satırına geçer', () => {
  const line = (saat) =>
    buildDayLine(
      [ders('Salı', 'Uzun', '09:00', '13:00'), ders('Salı', 'Kısa', '10:00', '11:00'), ders('Salı', 'Son', '14:00', '15:00')],
      an(saat)
    );
  const yer = (saat) => {
    const { rows, marker } = line(saat);
    const at = rows.find((row) => row.key === marker.row);
    return [at.kind === 'gap' ? 'boş' : at.item.title, marker.ratio];
  };
  assert.deepEqual(yer('09:30'), ['Uzun', 0.5]);
  assert.deepEqual(yer('10:00'), ['Kısa', 0]);
  // Kısa ders bitti, uzun olan 13:00'e kadar sürüyor: gün bitmiş sayılmaz.
  assert.deepEqual(yer('11:30'), ['Kısa', 0.5]);
  assert.deepEqual(yer('13:30'), ['boş', 0.5]);
  assert.deepEqual(ozet(line('11:30')), ['Uzun live', 'Kısa past', 'boş 60', 'Son next']);
});

test('aynı saatte başlayan iki derste işaret alttakinin satırındadır', () => {
  const line = buildDayLine([ders('Salı', 'A', '09:00', '10:00'), ders('Salı', 'B', '09:00', '10:00')], an('09:30'));
  assert.deepEqual(line.marker, { row: line.rows[1].key, ratio: 0.5 });
});

test('çakışan derslerden yalnız son başlayan büyük yazılır, o bitince öteki', () => {
  const buyuk = (saat) => {
    const { rows } = buildDayLine([ders('Salı', 'Uzun', '09:00', '12:00'), ders('Salı', 'Kısa', '10:00', '11:00')], an(saat));
    return rows.find((row) => row.key === liveRow(rows))?.item.title ?? null;
  };
  assert.deepEqual(['08:00', '09:30', '10:30', '11:30', '12:30'].map(buyuk), [null, 'Uzun', 'Kısa', 'Uzun', null]);
});

test('süre kısa yazılır', () => {
  assert.equal(shortDuration(26), '26 dk');
  assert.equal(shortDuration(60), '1 sa');
  assert.equal(shortDuration(110), '1 sa 50 dk');
});

test('bugün ders yoksa sıradaki dersli gün bulunur', () => {
  const nextDay = (schedule, now) => nextClassDay(schedule, now, { startsOn: null, endsOn: null, holidays: [] });
  const hafta = [ders('Pazartesi', 'Fizik', '13:00', '14:00'), ders('Pazartesi', 'İngilizce', '09:00', '10:00')];
  const cumartesi = nextDay(hafta, new Date('2026-10-17T12:00:00'));
  assert.equal(cumartesi.label, 'Pazartesi');
  assert.equal(cumartesi.date.getDate(), 19);
  assert.deepEqual(cumartesi.items.map((i) => i.title), ['İngilizce', 'Fizik']);
  assert.equal(nextDay(hafta, new Date('2026-10-18T12:00:00')).label, 'Yarın');
  // Tek dersli gün bugünse bir sonraki hafta gösterilir.
  assert.equal(nextDay(hafta, new Date('2026-10-19T20:00:00')).label, 'Pazartesi');
  assert.equal(nextDay([], new Date('2026-10-18T12:00:00')), null);
});

test('hatırlatmanın günü takvime göre yazılır', () => {
  const now = new Date('2026-10-13T22:00:00');
  const yaz = (t) => dueLabel(new Date(t).toISOString(), now);
  assert.deepEqual(yaz('2026-10-13T23:30:00'), { day: 'Bugün', detail: '23:30, 1 sa 30 dk sonra' });
  assert.deepEqual(yaz('2026-10-14T08:00:00'), { day: 'Yarın', detail: '08:00' });
  assert.deepEqual(yaz('2026-10-19T09:00:00'), { day: '19 Eki', detail: '09:00, 6 gün sonra' });
  assert.deepEqual(yaz('2026-10-13T20:00:00'), { day: 'Bugün', detail: '20:00, zamanı geçti' });
  assert.deepEqual(yaz('2026-10-12T20:00:00'), { day: 'Dün', detail: '20:00, zamanı geçti' });
});

test('not cetveli CC’ye kadar iner, daha düşük not varsa ona kadar uzar', () => {
  assert.deepEqual(gradeStops(['AA', 'BB']), ['AA', 'BA', 'BB', 'CB', 'CC']);
  assert.deepEqual(gradeStops([]), ['AA', 'BA', 'BB', 'CB', 'CC']);
  assert.deepEqual(gradeStops(['DD']), ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD']);
});

test('ortalama iki harf notu arasındaki yerine oturur', () => {
  assert.deepEqual(gpaBetweenStops(3.25), { above: 'BA', below: 'BB', ratio: 0.5 });
  assert.deepEqual(gpaBetweenStops(4), { above: 'AA', below: 'AA', ratio: 0 });
  assert.deepEqual(gpaBetweenStops(3), { above: 'BB', below: 'BB', ratio: 0 });
  assert.deepEqual(gpaBetweenStops(0), { above: 'FF', below: 'FF', ratio: 0 });
});

test('gün şeridi bugünden başlar ve hiçbir günü geçmiş tarihe koymaz', () => {
  const pazar = comingWeek(new Date('2026-12-27T15:53:00'));
  assert.deepEqual(
    pazar.map((gun) => `${gun.label} ${gun.dayNum}`),
    ['Paz 27', 'Pzt 28', 'Sal 29', 'Çar 30', 'Per 31', 'Cum 1', 'Cmt 2']
  );
  assert.deepEqual(pazar.map((gun) => gun.key).slice(0, 2), ['Pazar', 'Pazartesi']);
});
