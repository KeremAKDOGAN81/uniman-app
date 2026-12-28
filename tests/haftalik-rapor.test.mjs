import './helpers/app.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildWeeklyReport } from '@/lib/weeklyReport';

const now = new Date('2027-02-10T12:00:00');
const ders = (id, name, extra = {}) => ({
  id, termId: 1, name, credits: null, letter: null, score100: null, absenceLimit: null, repeatsId: null, ...extra,
});
const gun = (id, courseId) => ({ id, courseId, missedOn: null });
const sinav = (id, day) => ({
  id, courseId: null, title: `Sınav ${id}`, kind: 'sinav', dueAt: new Date(`${day}T10:00:00`).toISOString(), leadHours: 0, done: false,
});
const report = (part = {}) =>
  buildWeeklyReport({ schedule: [], reminders: [], courses: [], absences: [], notes: [], overallGpa: null, termName: '2026-2027 Bahar', now, ...part });
const lines = (result, title) => result.sections.find((section) => section.title === title).lines;

test('rapor etkin dönemin adını, dönem ortalamasını ve genel ortalamayı yazar', () => {
  const result = report({ overallGpa: 2.9, courses: [ders(1, 'Fizik', { credits: 6, letter: 'BA' }), ders(2, 'Kimya', { credits: 4 })] });
  assert.ok(lines(result, 'Akademik').includes('Dönem ortalaması: 3.50'));
  assert.ok(lines(result, 'Akademik').includes('Genel ortalama: 2.90'));
  assert.match(result.headline, /dönem ortalaması 3\.50/);
  assert.ok(lines(result, 'Akademik').includes('Aktif dönem: 2026-2027 Bahar'));
});

test('hiçbir dersin notu yoksa ortalama uydurulmaz', () => {
  const result = report({ courses: [ders(1, 'Fizik', { credits: 6 })] });
  assert.ok(lines(result, 'Akademik').includes('Dönem ortalaması hesaplanmadı'));
  assert.equal(lines(result, 'Akademik').some((line) => line.startsWith('Genel ortalama')), false);
  assert.equal(result.headline.includes('ortalama'), false);
});

test('devamsızlık uyarısı yazılan günlerle hakkı karşılaştırır, hakkı girilmeyeni saymaz', () => {
  const courses = [ders(1, 'Fizik', { absenceLimit: 4 }), ders(2, 'Kimya', { absenceLimit: 4 }), ders(3, 'Tarih')];
  const absences = [gun(1, 1), gun(2, 1), gun(3, 1), gun(4, 2), gun(5, 3), gun(6, 3)];
  const result = report({ courses, absences });
  assert.ok(lines(result, 'Akademik').includes('1 derste devamsızlık uyarısı'));
  assert.match(result.headline, /1 ders devamsızlık limitinde/);
});

test('yaklaşan sınav raporun yazıldığı zamana göre seçilir', () => {
  const result = report({ reminders: [sinav(1, '2027-02-12'), sinav(2, '2027-02-01')] });
  assert.ok(lines(result, 'Hatırlatmalar').includes('1 yaklaşan sınav'));
  assert.match(result.headline, /7 gün içinde 1 sınav/);
});
