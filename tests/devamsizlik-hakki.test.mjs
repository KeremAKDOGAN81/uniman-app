import './helpers/app.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { absenceRight, readAbsenceRight, weeklyLoad, changeAbsenceForm, readAbsenceForm } from '@/lib/attendance';

const saat = (weekday, startTime, endTime) => ({ id: 1, courseId: 1, weekday, startTime, endTime, room: '', remindMinutes: 0 });
const hak = (part) => absenceRight({ weeks: 14, attendance: 70, hours: 3, longestDay: 3, ...part });

test('hak; hafta, haftalık saat ve devam yüzdesinden bulunur', () => {
  // 14 × 3 = 42 saatin %30'u 12,6; 12 saat kaçırılabilir, günde 3 saatten 4 gün.
  assert.deepEqual(hak(), { total: 42, missable: 12, days: 4 });
  assert.deepEqual(hak({ attendance: 80 }), { total: 42, missable: 8, days: 2 });
  assert.deepEqual(hak({ weeks: 15, hours: 2, longestDay: 2 }), { total: 30, missable: 9, days: 4 });
});

test('haftada iki gün olan derste gün sayısı artar', () => {
  assert.deepEqual(hak({ hours: 4, longestDay: 2 }), { total: 56, missable: 16, days: 8 });
});

test('günler eşit değilse en uzun güne göre sayılır, sınır aşılmaz', () => {
  assert.deepEqual(hak({ hours: 5, longestDay: 3 }), { total: 70, missable: 21, days: 7 });
});

test('devam zorunluluğu yoksa bütün günler, %100 ise hiçbir gün kaçırılabilir', () => {
  assert.equal(hak({ attendance: 0 }).days, 14);
  assert.equal(hak({ attendance: 100 }).days, 0);
});

test('küsurat hatası bir gün eksiltmez', () => {
  // 10 × 3 × 0,3 = 9 tam değer.
  assert.deepEqual(hak({ weeks: 10 }), { total: 30, missable: 9, days: 3 });
});

test('haftalık saat ve en uzun gün programdan gelir', () => {
  assert.equal(weeklyLoad([]), null);
  assert.deepEqual(weeklyLoad([saat('Salı', '09:00', '09:50')]), { hours: 1, longestDay: 1 });
  assert.deepEqual(weeklyLoad([saat('Salı', '09:00', '11:50')]), { hours: 3, longestDay: 3 });
  assert.deepEqual(weeklyLoad([saat('Salı', '09:00', '11:50'), saat('Cuma', '13:30', '15:15')]), { hours: 5, longestDay: 3 });
  // Aynı günün iki parçası tek gündür.
  assert.deepEqual(weeklyLoad([saat('Salı', '09:00', '09:50'), saat('Salı', '13:00', '14:50')]), { hours: 3, longestDay: 3 });
  // Bitişi hatalı kayıt bir saat sayılır.
  assert.deepEqual(weeklyLoad([saat('Salı', '10:00', '09:00')]), { hours: 1, longestDay: 1 });
});

test('formda yazılan sayılardan hak bulunur, programda olmayan ders haftada bir gün sayılır', () => {
  const oku = (weeks, hours, attendance, load = null) => readAbsenceRight({ weeks, hours, attendance }, load);
  assert.deepEqual(oku('14', '3', '70'), { weeks: 14, attendance: 70, total: 42, missable: 12, days: 4 });
  assert.equal(oku('14', '4', '70', { hours: 4, longestDay: 2 }).days, 8);
  // Programda 4 saat görünen ders elle 2 saate düşürülünce günler de yarıya iner.
  assert.equal(oku('14', '2', '70', { hours: 4, longestDay: 2 }).days, 8);
  for (const eksik of [['', '3', '70'], ['14', '', '70'], ['14', '3', ''], ['0', '3', '70'], ['60', '3', '70'], ['14', '0', '70'], ['14', '3', '170']]) {
    assert.equal(oku(...eksik), null, eksik.join(' '));
  }
});

const FIZIK = { hours: 3, longestDay: 3 };
const HAFTADA_IKI = { hours: 4, longestDay: 2 };
const form = (part = {}) => ({ weeks: '14', attendance: '70', ownHours: null, ownLimit: null, ...part });
const gorunen = (state, load) => {
  const { hours, limit } = readAbsenceForm(state, load);
  return [hours, limit];
};

test('formda saat ve hak seçilen dersin programından gelir, ders değişince değişir', () => {
  assert.deepEqual(gorunen(form(), null), ['', '4']);
  assert.deepEqual(gorunen(form(), HAFTADA_IKI), ['4', '8']);
  // "Fizik" yazılıp "Fizik Lab" diye sürdürülünce Fizik'in sayıları kalmaz.
  assert.deepEqual(gorunen(form(), null), ['', '4']);
});

test('formda ders seçilmeden değiştirilen yüzde, ders seçilince hesaba girer', () => {
  const state = changeAbsenceForm(form(), { attendance: '80' }, null);
  assert.deepEqual(gorunen(state, FIZIK), ['3', '2']);
});

test('formda sayı yarım yazılmışken hak yerinde durur, tamamlanınca yeniden hesaplanır', () => {
  const silinmis = changeAbsenceForm(form(), { attendance: '' }, FIZIK);
  assert.deepEqual(gorunen(silinmis, FIZIK), ['3', '4']);
  const yarim = changeAbsenceForm(form({ ownLimit: '6' }), { weeks: '' }, FIZIK);
  assert.deepEqual(gorunen(yarim, FIZIK), ['3', '6']);
  assert.deepEqual(gorunen(changeAbsenceForm(silinmis, { attendance: '80' }, FIZIK), FIZIK), ['3', '2']);
});

test('formda elle yazılan saat ve hak ders değişse de korunur', () => {
  const saat = changeAbsenceForm(form(), { ownHours: '2' }, null);
  assert.deepEqual(gorunen(saat, null), ['2', '4']);
  assert.deepEqual(gorunen(form({ ownLimit: '5' }), FIZIK), ['3', '5']);
  assert.deepEqual(gorunen(form({ ownLimit: '5' }), null), ['', '5']);
});
