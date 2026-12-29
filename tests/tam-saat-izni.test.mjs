import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { answer, useAsk } from '@/lib/ask';
import { followUpDue, followUpReminder } from '@/lib/reminderFollowUp';
import { useToast } from '@/lib/toast';
import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, loseAlarms, refuse, scheduled, setExactAnswer, setExactTime, setPermission } from './helpers/expo-notifications.mjs';

const SORU = 'Bildirimler tam saatinde gelsin mi?';
const sorular = () => useAsk.getState().queue.map(({ title }) => title);
/** Ekrandaki soruyu cevaplar ve cevabın başlattığı işin bitmesini bekler. */
async function cevapla(metin) {
  const [soru] = useAsk.getState().queue;
  answer(soru.id, soru.answers.find(({ text }) => text === metin));
  await new Promise((resolve) => setImmediate(resolve));
  await app().refreshOnFocus();
}
async function hatirlatmaEkle() {
  const { notifications } = await app().addReminder({ courseId: null, title: 'Vize', kind: 'sinav', dueAt: new Date('2027-02-03T10:00:00'), leadHours: 24 });
  await followUpReminder(notifications);
}
const kurulu = () => [...scheduled.values()];

// 25 Ocak 2027 Pazartesi
beforeEach(async () => {
  setNow('2027-01-25T07:00:00');
  useAsk.setState({ queue: [] });
  setExactAnswer(false);
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindMinutes: 60 });
});

test('ilk hatırlatmada bir kez sorulur, "Şimdi değil" deyince bir daha sorulmaz', async () => {
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), [SORU]);
  await cevapla('Şimdi değil');
  await hatirlatmaEkle();
  await restart();
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), []);
  assert.equal(app().exactTime, false);
});

test('izin verilince kurulu bildirimler tam saatli olarak bir kez yeniden kurulur', async () => {
  await hatirlatmaEkle();
  const once = kurulu();
  setExactAnswer(true);
  await cevapla('İzin ver');
  assert.equal(app().exactTime, true);
  assert.equal(useToast.getState().message, 'Bildirimler tam saatinde gelecek');
  useToast.getState().hide();
  assert.equal(scheduled.size, once.length);
  assert.ok(kurulu().every((request) => !once.includes(request)));

  const sonra = kurulu();
  await app().refreshOnFocus();
  assert.ok(kurulu().every((request, index) => request === sonra[index]));
});

// Android izin kapatılınca tam saatli alarmları siler ama paketin listesinde dururlar.
test('izin telefon ayarından kapatılınca bildirimler açılışta yeniden kurulur', async () => {
  setExactTime(true);
  await restart();
  const once = kurulu();
  setExactTime(false);
  loseAlarms();
  await restart();
  assert.equal(app().exactTime, false);
  assert.equal(scheduled.size, once.length);
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
});

test('gecikmiş bildirim izin verilince silinmez', async () => {
  setNow('2027-01-25T08:20:00');
  setExactTime(true);
  await app().refreshOnFocus();
  assert.equal(deliveredAt('2027-01-25T08:00:00').length, 1);
});

test('bildirimler kapalıysa o söylenir, tam saat bildirimler açılınca sorulur', async () => {
  setPermission('denied');
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), ['Kaydedildi, bildirim gelmeyecek']);
  await cevapla('Tamam');
  setPermission('granted');
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), [SORU]);
});

test('bildirim kurulamadıysa o söylenir, tam saat sorulmaz', async () => {
  refuse(/^Vize/);
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), ['Bazı bildirimler kurulamadı']);
});

const kisaHatirlatma = async (dakika = 10) => {
  const { notifications } = await app().setClassReminder(app().slots[0].id, dakika);
  await followUpReminder(notifications, dakika);
};

test('bir saatten kısa hatırlatma ilk seçildiğinde izin bir kez daha sorulur', async () => {
  await hatirlatmaEkle();
  await cevapla('Şimdi değil');
  await kisaHatirlatma(60);
  assert.deepEqual(sorular(), []);

  await kisaHatirlatma();
  assert.deepEqual(sorular(), [SORU]);
  assert.match(useAsk.getState().queue[0].message, /10 dakikalık hatırlatma/);
  await cevapla('Şimdi değil');
  await kisaHatirlatma(30);
  await restart();
  await kisaHatirlatma();
  assert.deepEqual(sorular(), []);
});

test('ilk soru kısa hatırlatmada sorulduysa sonra hiç sorulmaz', async () => {
  await kisaHatirlatma();
  assert.deepEqual(sorular(), [SORU]);
  await cevapla('Şimdi değil');
  await hatirlatmaEkle();
  await kisaHatirlatma(15);
  assert.deepEqual(sorular(), []);
});

test('izin varken seçilen kısa hatırlatma soru hakkını harcamaz', async () => {
  setExactTime(true);
  await kisaHatirlatma();
  setExactTime(false);
  await kisaHatirlatma(15);
  assert.deepEqual(sorular(), [SORU]);
});

test('art arda eklenen derslerde ilk hatırlatmada ve kısaya ilk inişte bakılır', () => {
  const bakilanlar = (secilenler) => {
    let son = 0;
    return secilenler.filter((dakika) => {
      if (!followUpDue(son, dakika)) return false;
      son = dakika;
      return true;
    });
  };
  assert.deepEqual(bakilanlar([0, 60, 120, 10, 30, 60]), [60, 10]);
  assert.deepEqual(bakilanlar([15, 10, 60]), [15]);
  assert.deepEqual(bakilanlar([0, 0]), []);
});

test('izin zaten varsa sorulmaz', async () => {
  setExactTime(true);
  await hatirlatmaEkle();
  assert.deepEqual(sorular(), []);
});
