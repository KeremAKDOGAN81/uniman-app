import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatTurkishDay, parseTurkishDay, typeTurkishDay } from '@/lib/dates';
import { nextTermName, suggestTermName, termDatesFit, termPosition } from '@/lib/terms';

test('dönemler adındaki yıl ve mevsime göre sıralanır', () => {
  assert.equal(termPosition('2026-2027 Güz'), 20261);
  assert.equal(termPosition('BAHAR 2026-2027'), 20262);
  assert.equal(termPosition('2026-2027 yaz okulu'), 20263);
  assert.equal(termPosition('2026-2027 Yıllık'), 20260);
  // Tek yıl yazılırsa bahar ve yaz, o yıl biten öğretim yılındadır.
  assert.equal(termPosition('2027 Bahar'), 20262);
  assert.equal(termPosition('2026 Güz'), 20261);
  assert.equal(termPosition('Hazırlık'), null);
  // İkinci yılın kısa yazılışı da öğretim yılıdır.
  assert.equal(termPosition('2026-27 Bahar'), 20262);
  assert.equal(termPosition('2026/27 Yaz'), 20263);
  assert.equal(termPosition('2026 – 2027 Bahar'), 20262);
  assert.equal(termPosition('2027 Bahar 1. grup'), 20262);
});

test('dönemin bitişi başlangıcından önce olamaz, eksik tarih sorun değildir', () => {
  assert.equal(termDatesFit({ startsOn: '2027-02-08', endsOn: '2027-05-28' }), true);
  assert.equal(termDatesFit({ startsOn: '2027-06-10', endsOn: '2027-05-28' }), false);
  assert.equal(termDatesFit({ startsOn: '2027-06-10', endsOn: null }), true);
  assert.equal(termDatesFit({ startsOn: null, endsOn: '2027-05-28' }), true);
});

test('açılışta içinde bulunulan dönem önerilir', () => {
  const at = (day) => suggestTermName(new Date(`${day}T12:00:00`));
  assert.equal(at('2026-09-01'), '2026-2027 Güz');
  assert.equal(at('2027-01-31'), '2026-2027 Güz');
  assert.equal(at('2027-02-01'), '2026-2027 Bahar');
  assert.equal(at('2027-06-30'), '2026-2027 Bahar');
  assert.equal(at('2027-08-31'), '2026-2027 Yaz');
});

test('yeni dönem için sıradaki ad önerilir', () => {
  const next = (name) => nextTermName(name, new Date('2027-02-10T12:00:00'));
  assert.equal(next('2026-2027 Güz'), '2026-2027 Bahar');
  assert.equal(next('2026-2027 Bahar'), '2027-2028 Güz');
  assert.equal(next('2026-2027 Yaz'), '2027-2028 Güz');
  assert.equal(next('2026-2027 Yıllık'), '2027-2028 Yıllık');
  assert.equal(next('Hazırlık'), '2026-2027 Bahar');
});

test('tarih gün, ay, yıl sırasıyla yazılır', () => {
  assert.equal(parseTurkishDay('8.2.2027'), '2027-02-08');
  assert.equal(parseTurkishDay(' 08/02/2027 '), '2027-02-08');
  assert.equal(parseTurkishDay('31.02.2027'), null);
  assert.equal(parseTurkishDay('2027'), null);
  // Yanlış yazılan yıl; kaydedilirse yedeği sonradan yüklenemez.
  assert.equal(parseTurkishDay('16.11.0226'), null);
  assert.equal(formatTurkishDay('2027-02-08'), '08.02.2027');
});

test('tarih yazılırken noktaları kendiliğinden gelir', () => {
  const typed = (keys) => [...keys].reduce((text, key) => typeTurkishDay(text + key), '');
  assert.equal(typed('08022027'), '08.02.2027');
  assert.equal(typed('8.2.2027'), '08.02.2027');
  assert.equal(typed('0802202799'), '08.02.2027');
  // Silerken nokta takılıp kalmaz.
  assert.equal(typeTurkishDay('08.'), '08');
  assert.equal(typeTurkishDay(''), '');
});
