import assert from 'node:assert/strict';
import { test } from 'node:test';

import { absenceStatus } from '@/lib/attendance';
import { planResult } from '@/lib/finalGrade';
import { computeGpa100, computeGpa4, scaleLimits } from '@/lib/gpa';
import {
  courseLabel, describeContents, describeTerm, earlierCourse, scheduleOf, termSummary, visibleNotes, visibleReminders,
} from '@/lib/termScope';

const GUZ = 1;
const BAHAR = 2;
const terms = [
  { id: BAHAR, name: '2026-2027 Bahar', position: 20262, startsOn: null, endsOn: null },
  { id: GUZ, name: '2026-2027 Güz', position: 20261, startsOn: null, endsOn: null },
];
const ders = (id, termId, name, extra = {}) => ({
  id, termId, name, credits: null, letter: null, score100: null, absenceLimit: null, repeatsId: null, ...extra,
});
const courses = [ders(1, GUZ, 'Fizik'), ders(2, BAHAR, 'FİZİK'), ders(3, BAHAR, 'Kimya')];
const now = new Date('2027-02-10T12:00:00');
const is = (id, courseId, day, done = false) => ({
  id, courseId, title: `is-${id}`, kind: 'sinav', dueAt: new Date(`${day}T10:00:00`).toISOString(), leadHours: 0, done,
});
const not = (id, courseId, title, body = '') => ({ id, courseId, title, body, createdAt: '', pinned: false, imageUri: '' });
const ids = (rows) => rows.map((row) => row.id);

test('programda yalnızca o dönemin dersleri kendi adıyla görünür', () => {
  const slot = (id, courseId) => ({ id, courseId, weekday: 'Pazartesi', startTime: '09:00', endTime: '10:00', room: '', remindMinutes: 0 });
  assert.deepEqual(scheduleOf([slot(1, 1), slot(2, 2)], courses, BAHAR).map((item) => [item.id, item.title]), [[2, 'FİZİK']]);
});

test('yaklaşan sınav arşivden de görünür, geçmişi görünmez', () => {
  const all = [is(1, 1, '2027-02-20'), is(2, 1, '2027-01-10'), is(3, 1, '2027-02-20', true), is(4, 3, '2027-01-10'), is(5, null, '2027-01-10')];
  assert.deepEqual(ids(visibleReminders(all, courses, BAHAR, now)), [1, 4, 5]);
});

test('notlar etkin dönemden, arama bütün dönemlerden gelir', () => {
  const all = [not(1, 1, 'Özet'), not(2, 3, 'Deney'), not(3, null, 'Alışveriş'), not(4, 1, 'x', 'İstatistik')];
  assert.deepEqual(ids(visibleNotes(all, courses, BAHAR, '')), [2, 3]);
  assert.deepEqual(ids(visibleNotes(all, courses, BAHAR, 'istatistik')), [4]);
  // Ders adıyla da aranır.
  assert.deepEqual(ids(visibleNotes(all, courses, BAHAR, 'fizik')), [1, 4]);
});

test('aramada büyük I ile küçük i aynı harftir', () => {
  const notes = [not(1, null, 'REST API'), not(2, null, 'Işık'), not(3, null, 'İşlem')];
  assert.deepEqual(ids(visibleNotes(notes, courses, BAHAR, 'api')), [1]);
  assert.deepEqual(ids(visibleNotes(notes, courses, BAHAR, 'ışık')), [2]);
  assert.deepEqual(ids(visibleNotes(notes, courses, BAHAR, 'işlem')), [3]);
});

test('arşivdeki dersin adında dönemi de yazar', () => {
  assert.equal(courseLabel(1, courses, terms, BAHAR), 'Fizik, 2026-2027 Güz');
  assert.equal(courseLabel(3, courses, terms, BAHAR), 'Kimya');
  assert.equal(courseLabel(null, courses, terms, BAHAR), '');
});

test('tekrar alınan ders yalnızca daha eski dönemde aranır', () => {
  assert.equal(earlierCourse(courses[1], courses, terms)?.id, 1);
  assert.equal(earlierCourse(courses[0], courses, terms), null);
  assert.equal(earlierCourse(courses[2], courses, terms), null);
});

test('silinecekler sayılarıyla yazılır', () => {
  const data = {
    terms, courses, notes: [not(1, 1, 'a')], absences: [], finalPlans: [],
    slots: [{ id: 1, courseId: 1 }, { id: 2, courseId: 1 }, { id: 3, courseId: 3 }],
    reminders: [is(1, 1, '2027-02-20'), { ...is(2, 1, '2027-02-20'), kind: 'odev' }],
  };
  assert.equal(describeContents([1], data), '2 program saati, 1 not, 1 sınav ve 1 ödev');
  assert.equal(describeContents([3], data), '1 program saati');
  assert.equal(describeContents([2], data), '');
  const full = { ...data, absences: [{ id: 1, courseId: 2, missedOn: null }], finalPlans: [{ courseId: 2 }] };
  assert.equal(describeContents([2], full), '1 devamsızlık ve 1 final hesabı');
  // Harf notu ders kaydının içinde durur ama o da silinir.
  const graded = { ...data, courses: courses.map((course) => ({ ...course, letter: course.id === 1 ? null : 'AA' })) };
  assert.equal(describeContents([2], graded), '1 harf notu');
  assert.equal(describeContents([2, 3], graded), '1 program saati ve 2 harf notu');
});

test('dönem silinirken ders sayısı içindekilerle tek cümlede yazılır', () => {
  const data = {
    terms, courses, notes: [not(1, 3, 'a')], absences: [], finalPlans: [], reminders: [],
    slots: [{ id: 1, courseId: 2 }, { id: 2, courseId: 3 }],
  };
  assert.equal(describeTerm(BAHAR, data), '2 ders, 2 program saati ve 1 not');
  assert.equal(describeTerm(GUZ, data), '1 ders');
  assert.equal(describeTerm(GUZ, { ...data, notes: [not(1, 1, 'a')] }), '1 ders ve 1 not');
  assert.equal(describeTerm(GUZ, { ...data, courses: [] }), '');
});

test('dönemin özeti: not yoksa ortalama yazılmaz', () => {
  const rows = [ders(1, GUZ, 'A', { credits: 5, letter: 'AA' }), ders(2, GUZ, 'B', { credits: 5, letter: 'CC' }), ders(3, GUZ, 'C', { credits: 4 })];
  assert.equal(termSummary(rows), 'Ortalama 3.00, 3 ders, 14 AKTS');
  assert.equal(termSummary([rows[2]]), '1 ders, 4 AKTS');
  assert.equal(termSummary([ders(4, GUZ, 'D')]), '1 ders');
  assert.equal(termSummary([]), 'Ders yok');
});

test('notsuz ya da AKTS’siz ders ortalamaya girmez', () => {
  const rows = [ders(1, GUZ, 'A', { credits: 5, letter: 'AA' }), ders(2, GUZ, 'B', { credits: 5 }), ders(3, GUZ, 'C', { letter: 'FF' })];
  assert.equal(computeGpa4(rows), 4);
  assert.equal(computeGpa4([rows[1]]), null);
  assert.equal(computeGpa100([rows[1]], scaleLimits('yok', null)), null);
});

test('final sonucu kayıttan hesaplanır', () => {
  const plan = { courseId: 1, passing: 50, midtermScore: 36, midtermWeight: 30, extras: [] };
  assert.deepEqual(planResult(plan), { yearPoints: 10.8, requiredFinal: 56, finalWeight: 70 });
  assert.equal(planResult({ ...plan, extras: [{ score: 80, weight: 70 }] }), null);
});

test('kalan hak yazıyla söylenir', () => {
  assert.equal(absenceStatus(null, 0), 'Hak girilmedi');
  assert.equal(absenceStatus(4, 1), '3 hak kaldı');
  assert.equal(absenceStatus(4, 4), 'Hakkın doldu');
  assert.equal(absenceStatus(4, 6), 'Hakkını 2 aştın');
});
