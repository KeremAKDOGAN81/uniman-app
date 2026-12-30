import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { classesOn, dayNote, holidayDetail, holidayList, isClassTime, officialHolidays } from '@/lib/calendar';
import { nextClassDay } from '@/lib/dayLine';
import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduled, scheduledBodies } from './helpers/expo-notifications.mjs';

let id = 0;
const ders = (weekday, title, startTime, endTime) => ({ id: ++id, courseId: id, weekday, title, startTime, endTime, room: '', remindMinutes: 0 });
const gun = (day) => new Date(`${day}T12:00:00`);
const takvim = (part = {}) => ({ startsOn: null, endsOn: null, holidays: [], ...part });
const adlar = (day, schedule, calendar = takvim()) => classesOn(gun(day), schedule, calendar).map((item) => item.title);

// 29 Ekim 2026 Perşembe
const hafta = [
  ders('Perşembe', 'Fizik', '09:00', '10:50'),
  ders('Çarşamba', 'Kimya', '09:00', '10:50'),
  ders('Çarşamba', 'Denklemler', '12:00', '13:50'),
  ders('Çarşamba', 'Tarih', '13:00', '14:50'),
];

test('resmî tatilde ders yok, öncesindeki yarım günde öğleden sonraki dersler yok', () => {
  assert.deepEqual(adlar('2026-10-29', hafta), []);
  assert.deepEqual(adlar('2026-10-28', hafta), ['Kimya', 'Denklemler']);
  assert.deepEqual(adlar('2026-10-22', hafta), ['Fizik']);
});

test('yarım günde son yapılan ders bitince, tatilde hiç, şu an programda işaretlenmez', () => {
  const an = (time, day = '2026-10-28') => isClassTime(new Date(`${day}T${time}:00`), hafta, takvim());
  assert.deepEqual([an('08:00'), an('12:30'), an('13:30')], [true, true, true]);
  // 13.00'te başlayan ders yapılmıyor, 12.00'de başlayan 13.50'de bitti.
  assert.deepEqual([an('13:50'), an('14:30')], [false, false]);
  assert.equal(an('09:30', '2026-10-29'), false);
  assert.equal(an('20:00', '2026-10-21'), true);
});

test('sabit tarihli resmî tatiller her yıl, bayramlar kendi gününde gelir', () => {
  const gunler = (year) => officialHolidays(year).map((item) => [item.startsOn, item.endsOn, item.name]);
  assert.deepEqual(gunler(2027), [
    ['2027-01-01', '2027-01-01', 'Yılbaşı'],
    ['2027-03-09', '2027-03-11', 'Ramazan Bayramı'],
    ['2027-04-23', '2027-04-23', 'Ulusal Egemenlik ve Çocuk Bayramı'],
    ['2027-05-01', '2027-05-01', 'Emek ve Dayanışma Günü'],
    ['2027-05-16', '2027-05-19', 'Kurban Bayramı'],
    ['2027-05-19', '2027-05-19', 'Gençlik ve Spor Bayramı'],
    ['2027-07-15', '2027-07-15', 'Demokrasi ve Millî Birlik Günü'],
    ['2027-08-30', '2027-08-30', 'Zafer Bayramı'],
    ['2027-10-29', '2027-10-29', 'Cumhuriyet Bayramı'],
  ]);
  assert.equal(gunler(2028).find(([, , name]) => name === 'Ramazan Bayramı')[0], '2028-02-26');
  assert.equal(gunler(2029).find(([, , name]) => name === 'Kurban Bayramı')[1], '2029-04-27');
  // Bayram günü henüz bilinmeyen yılda yalnızca sabit tarihliler var.
  assert.equal(officialHolidays(2031).length, 7);
});

test('kendi tatilinin ilk ve son gününde de ders yok, yarım günü tam güne çevirir', () => {
  const calendar = takvim({ holidays: [{ id: 1, name: 'Ara tatil', startsOn: '2026-11-18', endsOn: '2026-11-19' }, { id: 2, name: 'Köprü', startsOn: '2026-10-28', endsOn: '2026-10-28' }] });
  assert.deepEqual(adlar('2026-11-18', hafta, calendar), []);
  assert.deepEqual(adlar('2026-11-19', hafta, calendar), []);
  assert.deepEqual(adlar('2026-11-26', hafta, calendar), ['Fizik']);
  assert.deepEqual(adlar('2026-10-28', hafta, calendar), []);
});

test('ilk ders gününden önce ve son ders gününden sonra ders yok', () => {
  const calendar = takvim({ startsOn: '2026-10-01', endsOn: '2026-12-31' });
  assert.deepEqual(adlar('2026-09-24', hafta, calendar), []);
  assert.deepEqual(adlar('2026-10-01', hafta, calendar), ['Fizik']);
  assert.deepEqual(adlar('2026-12-31', hafta, calendar), ['Fizik']);
  assert.deepEqual(adlar('2027-01-07', hafta, calendar), []);
});

test('dersin neden olmadığı yazıyla söylenir', () => {
  const calendar = takvim({ startsOn: '2026-09-21', endsOn: '2027-01-08', holidays: [{ id: 1, name: 'Kar tatili', startsOn: '2026-12-15', endsOn: '2026-12-16' }] });
  assert.deepEqual(dayNote(gun('2026-09-20'), calendar), { kind: 'before', title: 'Dönem başlamadı', detail: 'İlk ders günü 21 Eylül' });
  assert.deepEqual(dayNote(gun('2027-01-09'), calendar), { kind: 'after', title: 'Dönem bitti', detail: 'Son ders günü 8 Ocak' });
  assert.deepEqual(dayNote(gun('2026-12-16'), calendar), { kind: 'holiday', title: 'Tatil', detail: 'Kar tatili' });
  assert.deepEqual(dayNote(gun('2026-10-28'), calendar), { kind: 'half', title: "13.00'ten sonra tatil", detail: 'Cumhuriyet Bayramı' });
  assert.equal(dayNote(gun('2026-10-27'), calendar), null);
});

test('sıradaki dersli gün tatili ve dönem arasını atlar', () => {
  assert.equal(nextClassDay([hafta[0]], gun('2026-10-26'), takvim()).date.getDate(), 5);
  const bahar = nextClassDay([hafta[0]], gun('2027-01-10'), takvim({ startsOn: '2027-02-08' }));
  assert.deepEqual([bahar.date.getMonth(), bahar.date.getDate(), bahar.label], [1, 11, 'Perşembe']);
  assert.equal(nextClassDay(hafta, gun('2027-01-10'), takvim({ endsOn: '2027-01-08' })), null);
});

test('tatil listesi iki tarih arasını, kendi tatillerinle birlikte sırayla verir', () => {
  const own = [{ id: 7, name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' }, { id: 8, name: 'Eski', startsOn: '2026-01-05', endsOn: '2026-01-06' }];
  assert.deepEqual(
    holidayList(own, '2026-10-01', '2027-01-31').map((item) => [item.id ?? null, item.name]),
    [[8, 'Eski'], [null, 'Cumhuriyet Bayramı'], [7, 'Ara tatil'], [null, 'Yılbaşı']]
  );
});

test('tatilin günleri ve yarım günü yazıyla söylenir', () => {
  const [yilbasi, ramazan] = officialHolidays(2027);
  assert.equal(holidayDetail(yilbasi), 'Cuma');
  assert.equal(holidayDetail(ramazan), "9 Mart – 11 Mart, 3 gün\nÖnceki gün 13.00'ten sonra da tatil");
  assert.equal(holidayDetail({ id: 1, name: 'x', startsOn: '2027-03-22', endsOn: '2027-04-04' }), '22 Mart – 4 Nisan, 14 gün');
});

const dersSaatleri = () => scheduledBodies(/sonra ders$/).length;
const ozetler = () => [...scheduled.values()].filter(({ content }) => /ders|tatil/i.test(content.title) && !/sonra ders$/.test(content.title)).length;

// 26 Ekim 2026 Pazartesi
beforeEach(async () => {
  setNow('2026-10-26T06:00:00');
  await newPhone();
});

test('tatil gününde ders bildirimi ve sabah özeti gelmez', async () => {
  await addClass('Perşembe', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  assert.deepEqual(deliveredAt('2026-10-29T08:00:00'), []);
  assert.deepEqual(deliveredAt('2026-10-29T07:30:00'), []);
  assert.equal(deliveredAt('2026-11-05T08:00:00').length, 1);
  assert.equal(deliveredAt('2026-11-05T07:30:00').length, 1);
});

test('yarım günde yalnızca sabahki ders haber verir, özet onu sayar', async () => {
  await addClass('Çarşamba', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await addClass('Çarşamba', 'Tarih', '14:00', '15:00', { remindMinutes: 60 });
  assert.equal(deliveredAt('2026-10-28T08:00:00').length, 1);
  assert.equal(deliveredAt('2026-10-28T13:00:00').length, 0);
  assert.match(deliveredAt('2026-10-28T07:30:00')[0].body, /^Bugün 1 dersin var/);
});

test('yarım günde bütün dersler öğleden sonraysa özet de gelmez', async () => {
  await addClass('Çarşamba', 'Tarih', '14:00', '15:00', { remindMinutes: 60 });
  assert.equal(deliveredAt('2026-10-28T07:30:00').length, 0);
  assert.match(deliveredAt('2026-11-04T07:30:00')[0].body, /^Bugün 1 dersin var/);
});

test('uzun tatilde uygulama hiç açılmasa da dönüşte bildirimler gelir', async () => {
  // 19 Mart 2027 Cuma
  setNow('2027-03-19T18:00:00');
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await app().addHoliday({ name: 'Ara tatil', startsOn: '2027-03-20', endsOn: '2027-04-04' });
  assert.equal(deliveredAt('2027-03-22T07:30:00').length, 0);
  assert.equal(deliveredAt('2027-04-05T07:30:00').length, 1);
  assert.equal(deliveredAt('2027-04-05T08:00:00').length, 1);
  // Tatil günleri 28 günün içinden yemez.
  assert.equal(deliveredAt('2027-04-26T08:00:00').length, 1);
});

test('tatil eklenince o günün bildirimi kalkar, silinince geri gelir', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 1);
  await app().addHoliday({ name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' });
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 0);

  await restart();
  const [tatil] = app().holidays;
  assert.deepEqual(tatil, { id: tatil.id, name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' });
  await app().updateHoliday(tatil.id, { name: 'Ara tatil', startsOn: '2026-11-17', endsOn: '2026-11-20' });
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 1);
  await app().updateHoliday(tatil.id, { name: 'Ara tatil', startsOn: '2026-11-16', endsOn: '2026-11-20' });
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 0);
  await app().removeHoliday(tatil.id);
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 1);
  assert.deepEqual(app().holidays, []);
});

test('dönem tarihi değişince dışarıda kalan derslerin bildirimi kalkar', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  const { id: termId, name } = app().terms[0];
  await app().updateTerm(termId, { name, startsOn: '2026-11-02', endsOn: '2026-11-09' });
  assert.equal(deliveredAt('2026-10-26T08:00:00').length, 0);
  assert.equal(deliveredAt('2026-11-02T08:00:00').length, 1);
  assert.equal(deliveredAt('2026-11-09T08:00:00').length, 1);
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 0);
  assert.equal(deliveredAt('2026-11-10T07:30:00').length, 0);
});

test('arşivdeki dönem yeni tarihleriyle etkinleşince bildirimler o tarihlere göre kurulur', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  const guz = app().activeTermId;
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: null, endsOn: null });
  assert.equal(dersSaatleri(), 0);
  await app().activateTerm(guz, { startsOn: '2026-11-02', endsOn: '2026-11-09' });
  assert.equal(deliveredAt('2026-10-26T08:00:00').length, 0);
  assert.equal(deliveredAt('2026-11-02T08:00:00').length, 1);
  assert.equal(deliveredAt('2026-11-16T08:00:00').length, 0);
});

test('biten dönemde derslerin bildirimi ve özeti kalkar, sınavınki kalır', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await app().addReminder({ courseId: null, title: 'Final', kind: 'sinav', dueAt: new Date('2026-11-16T10:00:00'), leadHours: 0 });
  await app().updateTerm(app().activeTermId, { name: app().terms[0].name, startsOn: null, endsOn: '2026-10-25' });
  assert.deepEqual([dersSaatleri(), ozetler()], [0, 0]);
  assert.deepEqual(deliveredAt('2026-11-16T07:30:00').map(({ title }) => title), ['Günaydın — 1 sınav']);
  assert.equal(deliveredAt('2026-11-16T10:00:00').length, 1);
});

test('aylar sonra başlayacak dönemin ilk haftaları şimdiden kurulur', async () => {
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
  await app().updateTerm(app().activeTermId, { name: app().terms[0].name, startsOn: '2027-02-08', endsOn: null });
  assert.equal(deliveredAt('2027-02-08T08:00:00').length, 1);
  assert.equal(deliveredAt('2027-02-08T07:30:00').length, 1);
  assert.equal(dersSaatleri(), 4);
  assert.equal(deliveredAt('2026-10-26T07:30:00').length, 0);
});
