import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addedMessage,
  clashMessage,
  clashingClasses,
  moveStart,
  nextClassTime,
  nextFreeDay,
  overlapEachOther,
} from '@/lib/classForm';

let id = 0;
const ders = (weekday, title, startTime, endTime) => ({ id: ++id, weekday, title, startTime, endTime, room: '' });
const saat = (weekday, startTime, endTime) => ({ weekday, startTime, endTime });

test('ilk ders 09:00’da başlar, 50 dakika sürer', () => {
  assert.deepEqual(nextClassTime([], 'Salı'), { startTime: '09:00', endTime: '09:50' });
});

test('yeni ders o günün son dersinden 10 dakika sonra başlar, son girilen ders kadar sürer', () => {
  const program = [
    ders('Salı', 'Fizik', '13:00', '15:50'),
    ders('Salı', 'Kimya', '09:00', '09:50'),
    ders('Çarşamba', 'Matematik', '10:00', '11:50'),
  ];
  assert.deepEqual(nextClassTime(program, 'Salı'), { startTime: '16:00', endTime: '17:50' });
  assert.deepEqual(nextClassTime(program, 'Cuma'), { startTime: '09:00', endTime: '10:50' });
});

test('güne sığmayan ders gün başına önerilir, bitişi hatalı ders süreyi bozmaz', () => {
  assert.deepEqual(nextClassTime([ders('Salı', 'A', '21:00', '22:50')], 'Salı'), { startTime: '09:00', endTime: '10:50' });
  assert.deepEqual(nextClassTime([ders('Salı', 'A', '10:00', '09:00')], 'Salı'), { startTime: '11:00', endTime: '11:50' });
  assert.deepEqual(nextClassTime([ders('Salı', 'A', '08:00', '23:55')], 'Cuma'), { startTime: '09:00', endTime: '23:55' });
});

test('başlangıç kayınca süre değişmez, gece yarısı aşılmaz', () => {
  const time = { startTime: '09:00', endTime: '10:50' };
  assert.deepEqual(moveStart(time, '13:00'), { startTime: '13:00', endTime: '14:50' });
  assert.deepEqual(moveStart(time, '23:00'), { startTime: '23:00', endTime: '23:55' });
  // Bitiş henüz başlangıçtan önceyse olduğu gibi kalır.
  assert.deepEqual(moveStart({ startTime: '11:00', endTime: '10:50' }, '10:00'), { startTime: '10:00', endTime: '10:50' });
});

test('eklenen ders bir sonraki formda söylenir', () => {
  assert.equal(addedMessage('Fizik', [saat('Salı', '09:00', '10:50')]), 'Fizik eklendi: Salı 09:00–10:50');
  assert.equal(addedMessage('Fizik', [saat('Salı', '09:00', '10:50'), saat('Cuma', '09:00', '10:50')]), 'Fizik eklendi: 2 ders saati');
});

test('başka gün önce sıradaki hafta içi, sonra hafta sonu önerilir', () => {
  assert.equal(nextFreeDay(['Pazartesi']), 'Salı');
  assert.equal(nextFreeDay(['Perşembe', 'Cuma']), 'Pazartesi');
  assert.equal(nextFreeDay(['Cumartesi']), 'Pazartesi');
  assert.equal(nextFreeDay(['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma']), 'Cumartesi');
  assert.equal(nextFreeDay(['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Pazar', 'Cumartesi']), null);
});

test('çakışan derslerin hepsi söylenir', () => {
  const program = [
    ders('Salı', 'Kimya', '11:00', '11:50'),
    ders('Salı', 'Fizik', '09:00', '10:50'),
    ders('Salı', 'Tarih', '12:00', '12:50'),
    ders('Çarşamba', 'Fizik', '09:00', '10:50'),
  ];
  const ikisi = clashingClasses([saat('Salı', '10:00', '12:00')], program);
  assert.deepEqual(ikisi.map((item) => item.title), ['Fizik', 'Kimya']);
  assert.equal(clashMessage(ikisi), 'Salı 09:00–10:50 arasında Fizik, Salı 11:00–11:50 arasında Kimya var.');
  const ikiGun = clashingClasses([saat('Çarşamba', '10:00', '11:00'), saat('Salı', '12:30', '13:00')], program);
  assert.deepEqual(ikiGun.map((item) => `${item.weekday} ${item.title}`), ['Salı Tarih', 'Çarşamba Fizik']);
});

test('bitişik dersler ve düzenlenen dersin kendisi çakışma sayılmaz', () => {
  const fizik = ders('Salı', 'Fizik', '09:00', '10:00');
  assert.deepEqual(clashingClasses([saat('Salı', '10:00', '11:00')], [fizik]), []);
  assert.deepEqual(clashingClasses([saat('Salı', '09:30', '11:00')], [fizik], fizik.id), []);
});

test('formda aynı saate iki kez yazılan gün bulunur', () => {
  assert.equal(overlapEachOther([saat('Salı', '09:00', '10:00'), saat('Salı', '09:30', '11:00')]), true);
  assert.equal(overlapEachOther([saat('Salı', '09:00', '10:00'), saat('Salı', '10:00', '11:00'), saat('Cuma', '09:00', '10:00')]), false);
});
