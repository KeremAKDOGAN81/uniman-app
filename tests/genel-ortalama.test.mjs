import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_CALC } from '@/lib/calcSettings';
import { formatGpa, pointsFromLetter } from '@/lib/gpa';
import { overallGpa, repeatedCourses, targetBrief, targetMessage, targetPlan } from '@/lib/overallGpa';
import { app, newPhone, setNow } from './helpers/app.mjs';

const ESKI = 1;
const GUZ = 2;
const BAHAR = 3;
const terms = [
  { id: BAHAR, name: '2026-2027 Bahar', position: 20262, startsOn: null, endsOn: null },
  { id: GUZ, name: '2026-2027 Güz', position: 20261, startsOn: null, endsOn: null },
  { id: ESKI, name: '2025-2026 Güz', position: 20251, startsOn: null, endsOn: null },
];
const ders = (id, termId, name, credits, letter, extra = {}) => ({
  id, termId, name, credits, letter, score100: null, absenceLimit: null, repeatsId: null, ...extra,
});
const ayar = (part = {}) => ({ ...DEFAULT_CALC, ...part });
const genel = (courses, part) => overallGpa(courses, terms, ayar(part));
const hedef = (courses, part) => targetPlan(courses, terms, BAHAR, ayar(part));

test('genel ortalama bütün dönemleri AKTS ağırlığıyla sayar', () => {
  const courses = [ders(1, ESKI, 'A', 10, 'CC'), ders(2, GUZ, 'B', 20, 'BB'), ders(3, BAHAR, 'C', 10, 'AA'), ders(4, BAHAR, 'D', 6, null)];
  assert.deepEqual(genel(courses), { gpa: 3, credits: 40, count: 3 });
});

test('hiç not yoksa genel ortalama da yok', () => {
  assert.equal(genel([ders(1, GUZ, 'A', 5, null), ders(2, GUZ, 'B', null, 'AA')]), null);
  assert.equal(genel([]), null);
});

test('uygulamadan önceki ortalama kendi AKTS’siyle katılır', () => {
  const prior = { gpa: 2.5, credits: 90 };
  assert.deepEqual(genel([ders(1, GUZ, 'A', 30, 'BA')], { prior }), { gpa: 2.75, credits: 120, count: 1 });
  assert.deepEqual(genel([], { prior }), { gpa: 2.5, credits: 90, count: 0 });
});

test('tekrar alınan derste seçime göre son ya da yüksek not sayılır, diğeri düşer', () => {
  const courses = [ders(1, ESKI, 'Fizik', 5, 'BB'), ders(2, BAHAR, 'Fizik', 5, 'DD', { repeatsId: 1 }), ders(3, GUZ, 'Kimya', 5, 'BB')];
  assert.deepEqual(genel(courses, { repeats: 'last' }), { gpa: 2, credits: 10, count: 2 });
  assert.deepEqual(genel(courses, { repeats: 'best' }), { gpa: 3, credits: 10, count: 2 });
});

test('yeni ders not almadan eskisi düşmez', () => {
  const eski = ders(1, ESKI, 'Fizik', 5, 'FF');
  assert.equal(genel([eski, ders(2, BAHAR, 'Fizik', 5, null, { repeatsId: 1 })]).gpa, 0);
  // AKTS'si olmayan yeni not da ortalamaya giremez, eskisini düşürmez.
  assert.equal(genel([eski, ders(2, BAHAR, 'Fizik', null, 'AA', { repeatsId: 1 })]).gpa, 0);
});

test('üç kez alınan dersin yalnızca bir notu sayılır', () => {
  const courses = [
    ders(3, BAHAR, 'Fizik', 5, 'CC', { repeatsId: 2 }),
    ders(1, ESKI, 'Fizik', 5, 'BA'),
    ders(2, GUZ, 'Fizik', 5, 'FF', { repeatsId: 1 }),
  ];
  assert.deepEqual(genel(courses, { repeats: 'last' }), { gpa: 2, credits: 5, count: 1 });
  assert.deepEqual(genel(courses, { repeats: 'best' }), { gpa: 3.5, credits: 5, count: 1 });
  const [fizik] = repeatedCourses(courses, terms, 'last');
  assert.deepEqual([fizik.counted.letter, fizik.dropped.map((course) => course.letter)], ['CC', ['FF', 'BA']]);
});

test('aynı eski dersin iki tekrarı da tek ders sayılır', () => {
  const courses = [
    ders(1, ESKI, 'Seçmeli', 5, 'FF'),
    ders(2, GUZ, 'Seçmeli', 5, 'DD', { repeatsId: 1 }),
    ders(3, BAHAR, 'Seçmeli', 5, 'BB', { repeatsId: 1 }),
  ];
  assert.deepEqual(genel(courses), { gpa: 3, credits: 5, count: 1 });
});

test('birbirine bağlanmış bozuk kayıtlar hesabı kilitlemez', () => {
  const courses = [ders(1, ESKI, 'A', 5, 'CC', { repeatsId: 2 }), ders(2, GUZ, 'A', 5, 'BB', { repeatsId: 1 }), ders(3, GUZ, 'B', 5, 'AA', { repeatsId: 99 })];
  assert.deepEqual(genel(courses), { gpa: 3.5, credits: 10, count: 2 });
});

test('hedef için bu dönemin kalan derslerinden gereken ortalama bulunur', () => {
  const courses = [ders(1, GUZ, 'A', 30, 'CB'), ders(2, BAHAR, 'B', 20, null), ders(3, BAHAR, 'C', 10, null)];
  // 3.49 ile ortalama 2.995 olur, okul da uygulama da bunu 3.00 yazar.
  assert.deepEqual(hedef(courses, { target: 3 }), { kind: 'needed', needed: 3.49, best: 3.25, count: 2, missing: 0 });
});

test('girilen notlar düşülür, yalnızca kalanlar hesaplanır', () => {
  const courses = [ders(1, BAHAR, 'A', 10, 'CC'), ders(2, BAHAR, 'B', 10, null), ders(3, BAHAR, 'C', null, null)];
  assert.deepEqual(hedef(courses, { target: 2.5 }), { kind: 'needed', needed: 2.99, best: 3, count: 1, missing: 1 });
});

test('ortalama iki basamağa, yarımda yukarı yuvarlanır', () => {
  assert.deepEqual([2.925, 2.995, 2.9949, 3, 1.005].map((value) => formatGpa(value)), ['2.93', '3.00', '2.99', '3.00', '1.01']);
  assert.equal(formatGpa(82.75, 1), '82.8');
});

test('yazılan gereken ortalama hedefi tutturur, bir eksiği tutturmaz', () => {
  // Kalan dersin yerine önceki ortalama konur; böylece harf karşılığı olmayan notlar da denenir.
  for (const target of [2, 2.29, 2.5, 2.8, 3, 3.33]) {
    for (const credits of [3, 7, 20, 90]) {
      for (const letter of ['AA', 'BB', 'CC', 'DD']) {
        const { needed } = hedef([ders(1, GUZ, 'A', credits, letter), ders(2, BAHAR, 'B', 5, null)], { target });
        const olur = (gpa) => formatGpa(genel([ders(1, GUZ, 'A', credits, letter)], { prior: { gpa, credits: 5 } }).gpa) >= formatGpa(target);
        const durum = `hedef ${target}, ${credits} AKTS ${letter}, gereken ${needed}`;
        if (needed === null) assert.ok(!olur(4), durum);
        else {
          assert.ok(olur(needed), durum);
          if (needed > 0) assert.ok(!olur(needed - 0.01), durum);
        }
      }
    }
  }
});

test('AA ile tutacak hedefe olmuyor denmez', () => {
  const prior = { gpa: 2.83, credits: 120 };
  const { needed } = hedef([ders(1, BAHAR, 'A', 20, null)], { target: 3, prior });
  assert.ok(needed > 3.5 && needed <= 4);
  assert.deepEqual(hedef([ders(1, BAHAR, 'A', 20, 'AA')], { target: 3, prior }), { kind: 'done', reached: true });
});

test('yüksek not sayılıyorsa tekrarın eski notu gerekeni düşürür', () => {
  const courses = [ders(1, GUZ, 'Fizik', 10, 'BB'), ders(2, GUZ, 'Kimya', 10, 'BB'), ders(3, BAHAR, 'Fizik', 10, null, { repeatsId: 1 })];
  assert.equal(hedef(courses, { target: 2.5, repeats: 'best' }).needed, 0);
  assert.equal(hedef(courses, { target: 3.25, repeats: 'best' }).needed, 3.49);
  assert.equal(hedef(courses, { target: 2.5, repeats: 'last' }).needed, 1.99);
});

test('yüksek not sayılırken yazılan ortalama hangi notlarla alınırsa alınsın hedef tutar', () => {
  const eskiler = [ders(1, GUZ, 'Fizik', 6, 'BB'), ders(2, GUZ, 'Kimya', 6, 'BB')];
  const bahar = (fizik, mat) => [...eskiler, ders(3, BAHAR, 'Fizik', 6, fizik, { repeatsId: 1 }), ders(4, BAHAR, 'Mat', 6, mat)];
  const harfler = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF'];
  for (const target of [2, 2.33, 2.67, 3, 3.5, 4]) {
    const { needed } = hedef(bahar(null, null), { target, repeats: 'best' });
    for (const fizik of harfler) {
      for (const mat of harfler) {
        const alinan = (pointsFromLetter(fizik) + pointsFromLetter(mat)) / 2;
        const tuttu = hedef(bahar(fizik, mat), { target, repeats: 'best' }).reached;
        const durum = `hedef ${target}, gereken ${needed}, ${fizik} ve ${mat}`;
        if (needed === null) assert.ok(!tuttu, durum);
        else if (alinan >= needed) assert.ok(tuttu, durum);
      }
    }
  }
});

test('kalan dersin daha yeni bir notu varsa beklenecek not yoktur', () => {
  // Eski dönem yeniden etkin yapılmış, dersin tekrarı sonraki dönemde notlanmış.
  const courses = [ders(1, GUZ, 'Fizik', 5, null), ders(2, BAHAR, 'Fizik', 5, 'CC', { repeatsId: 1 })];
  const plan = (target) => targetPlan(courses, terms, GUZ, ayar({ target }));
  assert.deepEqual(plan(2), { kind: 'done', reached: true });
  assert.deepEqual(plan(3), { kind: 'done', reached: false });
});

test('tekrar alınan dersin eski notu hedef hesabından düşer', () => {
  const courses = [ders(1, GUZ, 'Fizik', 10, 'FF'), ders(2, GUZ, 'Kimya', 10, 'BB'), ders(3, BAHAR, 'Fizik', 10, null, { repeatsId: 1 })];
  for (const repeats of ['last', 'best']) {
    assert.deepEqual(hedef(courses, { target: 3, repeats }), { kind: 'needed', needed: 2.99, best: 3.5, count: 1, missing: 0 }, repeats);
  }
});

test('önceki ortalama hedef hesabına da girer', () => {
  const plan = hedef([ders(1, BAHAR, 'A', 30, null)], { target: 3, prior: { gpa: 2.9, credits: 90 } });
  assert.equal(plan.needed, 3.28);
  assert.ok(Math.abs(plan.best - 3.175) < 1e-9);
});

test('bu dönemin bütün notları girildiyse hedefin tutup tutmadığı söylenir', () => {
  const courses = [ders(1, GUZ, 'A', 10, 'CC'), ders(2, BAHAR, 'B', 10, 'AA')];
  assert.deepEqual(hedef(courses, { target: 3 }), { kind: 'done', reached: true });
  assert.deepEqual(hedef(courses, { target: 3.1 }), { kind: 'done', reached: false });
});

test('hesaplanacak ders yoksa neyin eksik olduğu bilinir', () => {
  assert.deepEqual(hedef([ders(1, GUZ, 'A', 10, 'CC')], { target: 3 }), { kind: 'empty', missing: 0 });
  assert.deepEqual(hedef([ders(1, BAHAR, 'A', null, null)], { target: 3 }), { kind: 'empty', missing: 1 });
  assert.equal(hedef([ders(1, BAHAR, 'A', 5, null)], { target: null }), null);
});

test('hedefin kısa hâli hedefi ve gerekeni tek satırda söyler', () => {
  const kisa = (needed, part = {}) => targetBrief({ kind: 'needed', needed, best: 2.976, count: 3, missing: 1, ...part }, 3.3);
  assert.equal(kisa(3.45), 'Hedefin 3.30, 3 dersten 3.45 gerekiyor');
  assert.equal(kisa(3.45, { count: 1 }), 'Hedefin 3.30, kalan dersten en az BA');
  assert.equal(kisa(4), 'Hedefin 3.30, 3 dersten 4.00 gerekiyor');
  assert.equal(kisa(null), 'Hedefin 3.30, en çok 2.98 oluyor');
  assert.equal(kisa(0), 'Hedefin 3.30, tutuyor');
  assert.equal(targetBrief({ kind: 'done', reached: true }, 3.3), 'Hedefin 3.30, tutuyor');
  assert.equal(targetBrief({ kind: 'done', reached: false }, 3.3), 'Hedefin 3.30, bu dönem yetmedi');
  assert.equal(targetBrief({ kind: 'empty', missing: 2 }, 3.3), "Hedefin 3.30, 2 dersin AKTS'si eksik");
  assert.equal(targetBrief({ kind: 'empty', missing: 0 }, 3.3), 'Hedefin 3.30, bu dönemin derslerini ekle');
});

test('hedefin durumu tek cümleyle söylenir', () => {
  const kalan = (needed, part = {}) => targetMessage({ kind: 'needed', needed, best: 2.916, count: 5, missing: 0, ...part });
  assert.equal(kalan(3.21), 'Notu girilmemiş 5 dersten 3.21 ortalama gerekiyor, BB ile BA arası.');
  assert.equal(kalan(3), 'Notu girilmemiş 5 dersten 3.00 ortalama gerekiyor, BB.');
  assert.equal(kalan(3.21, { count: 1 }), 'Notu girilmemiş dersten en az BA gerekiyor.');
  assert.equal(kalan(0), 'Kalan derslerden ne alırsan al hedefin tutuyor.');
  assert.equal(kalan(null), 'Kalan derslerin hepsi AA olsa da genel ortalaman en çok 2.92 oluyor.');
  assert.equal(kalan(4), 'Notu girilmemiş 5 dersten 4.00 ortalama gerekiyor, AA.');
  assert.equal(kalan(3.21, { missing: 2 }), "Notu girilmemiş 5 dersten 3.21 ortalama gerekiyor, BB ile BA arası. AKTS'si olmayan 2 ders hesapta yok.");
  assert.equal(targetMessage({ kind: 'done', reached: true }), 'Bu dönemin notlarıyla hedefin tutuyor.');
  assert.equal(targetMessage({ kind: 'done', reached: false }), 'Bu dönemin notları hedefe yetmedi.');
  assert.equal(targetMessage({ kind: 'empty', missing: 0 }), 'Bu dönemin derslerini ekle, kaç ortalama gerektiğini gör.');
  assert.equal(targetMessage({ kind: 'empty', missing: 3 }), "Bu dönemki 3 dersin AKTS'sini yaz, kaç ortalama gerektiğini gör.");
});

/** Her dönemde bir Fizik; her biri bir öncekinin tekrarı ya da hepsi ilkinin tekrarı. */
async function ucKezFizik(baglanti) {
  setNow('2026-10-05T10:00:00');
  await newPhone();
  await app().updateTerm(app().activeTermId, { name: '2026-2027 Güz', startsOn: null, endsOn: null });
  const kayitlar = [];
  for (const [name, letter] of [['2024-2025 Güz', 'FF'], ['2025-2026 Güz', 'DD'], ['2026-2027 Güz', 'AA']]) {
    await app().addPastTerm({ name, startsOn: null, endsOn: null });
    const { id: termId } = app().terms.find((term) => term.name === name);
    const { id } = await app().addCourse(termId, 'Fizik');
    const repeatsId = kayitlar.length === 0 ? null : baglanti === 'zincir' ? kayitlar.at(-1).id : kayitlar[0].id;
    await app().updateCourse(id, { credits: 5, letter, repeatsId });
    kayitlar.push({ id, termId });
  }
  return kayitlar;
}
const ortalama = () => overallGpa(app().courses, app().terms, app().calc);
const TEK_DERS = { gpa: 4, credits: 5, count: 1 };

test('üç kez alınan dersin aradaki kaydı silinince eski not geri gelmez', async () => {
  const [, orta] = await ucKezFizik('zincir');
  assert.deepEqual(ortalama(), TEK_DERS);
  await app().removeCourse(orta.id);
  assert.deepEqual(ortalama(), TEK_DERS);
});

test('aradaki dönem silinince de tekrarlar bağlı kalır', async () => {
  const [, orta] = await ucKezFizik('zincir');
  await app().removeTerm(orta.termId);
  assert.deepEqual(ortalama(), TEK_DERS);
});

test('ortak eski ders silinince kalan iki tekrar birbirine bağlanır', async () => {
  const [eski, orta, yeni] = await ucKezFizik('ortak');
  await app().removeCourse(eski.id);
  assert.deepEqual(ortalama(), TEK_DERS);
  assert.equal(app().courses.find((course) => course.id === yeni.id).repeatsId, orta.id);
  await app().removeCourse(orta.id);
  assert.deepEqual(ortalama(), TEK_DERS);
  assert.equal(app().courses[0].repeatsId, null);
});
