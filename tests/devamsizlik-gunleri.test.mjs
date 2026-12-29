import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { absenceHint, daysHeld } from '@/lib/attendance';

// 15 Mart 2027 Pazartesi; 9-11 Mart Ramazan Bayramı, 8 Mart öğleden sonra tatil.
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2027-03-15T18:00:00') }));
afterEach(() => mock.timers.reset());

const saat = (weekday, startTime) => ({ id: 1, courseId: 1, weekday, startTime, endTime: '23:00', room: '', remindMinutes: 0, title: 'Fizik' });
const donem = { startsOn: '2027-02-22', endsOn: null, holidays: [] };

test('devamsızlıkta dersin yapıldığı günler gelir, yeniden eskiye', () => {
  assert.deepEqual(daysHeld([saat('Pazartesi', '09:00'), saat('Çarşamba', '10:00')], donem), [
    '2027-03-15',
    '2027-03-08',
    '2027-03-03',
    '2027-03-01',
    '2027-02-24',
    '2027-02-22',
  ]);
});

test('tatile denk gelen ders sayılmaz, programı olmayan derste gün önerilmez', () => {
  // 8 Mart arife: 13.00'ten sonraki ders yapılmadı.
  assert.deepEqual(daysHeld([saat('Pazartesi', '14:00')], donem), ['2027-03-15', '2027-03-01', '2027-02-22']);
  assert.deepEqual(daysHeld([], donem), []);
});

test('hak hesaplanamıyorsa hangi sayının eksik olduğu söylenir', () => {
  const yaz = (part) => absenceHint({ weeks: '14', hours: '3', attendance: '70', ...part });
  assert.equal(yaz({ hours: '' }), 'Haftalık ders saatini yazınca hakkın hesaplanır.');
  assert.equal(yaz({ hours: '0' }), 'Haftalık ders saatini yazınca hakkın hesaplanır.');
  assert.equal(yaz({ attendance: '' }), 'Devam yüzdesi 0 ile 100 arasında olmalı.');
  assert.equal(yaz({ attendance: '7080' }), 'Devam yüzdesi 0 ile 100 arasında olmalı.');
  assert.equal(yaz({ weeks: '60' }), 'Hafta sayısı 1 ile 52 arasında olmalı.');
  // Önce yanlış yazılan sayı söylenir, sonra boş duran.
  assert.equal(yaz({ hours: '', attendance: '170' }), 'Devam yüzdesi 0 ile 100 arasında olmalı.');
});
