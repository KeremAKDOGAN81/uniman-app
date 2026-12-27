# Ders ve dönem yapısı: uygulama planı

> **Bu planı uygulayan ajan için:** Görevleri sırayla yap. Zorunlu skill: superpowers:subagent-driven-development ya da superpowers:executing-plans. Adımlar `- [ ]` ile işaretlenir.

**Amaç:** Her ders tek bir kayıt olsun ve bir döneme ait olsun; yeni dönem başlatılınca eskisi arşive kaydedilsin.

**Yapı:** Kayıtlar derse numarayla (`courseId`) bağlanır. Kurallar telefon modülü kullanmayan saf dosyalarda, okuma ve yazma `lib/database.ts` içinde, akış `store/useAppStore.ts` içinde durur. Ekranların gösterdiği program satırı (`ScheduleItem`) ders adını kayıttan alır; böylece gün çizgisi bileşenleri değişmez.

**Araçlar:** Expo SDK 57, expo-sqlite, zustand, expo-notifications, Node'un kendi test aracı. Yeni paket yok.

**Tasarım:** [ders-ve-donem-yapisi.md](ders-ve-donem-yapisi.md). Plan ile çelişirse tasarım geçerlidir.

## Her görevde geçerli kurallar

- Kod yazmadan önce Expo'nun 57 sürümü belgelerine bakılır: https://docs.expo.dev/versions/v57.0.0/
- Ekranlar [tasarim-dili.md](tasarim-dili.md) kurallarına uyar: tek dolu düğme, formlar `Sheet` içinde, emoji ve büyük harfli etiket yok, renk kodu yazılmaz.
- Arayüz metinleri Türkçe. Bu planda tırnak içindeki metinler aynen kullanılır.
- Ders adı karşılaştırması her yerde `normalizeCourseName` (`lib/courseName.ts`) ile yapılır (Türkçe küçük harf, baştaki ve sondaki boşluk atılır).
- Hesaplanan değer (puan, kullanılan devamsızlık, finalden gereken) saklanmaz.
- Bütün testler: `npm test`. Tek dosya: `node --no-warnings --import ./tests/helpers/register.mjs --test tests/<dosya>`
- Görev 2–8 arasında `npx tsc --noEmit` henüz uyarlanmamış dosyalarda hata verir; Görev 9 sonunda sıfır olmalı. Görev 2–5 arasında `npm test` yalnızca o görevde adı geçen dosyalar için yeşil olmak zorundadır; Görev 6 sonunda hepsi yeşil olur.

## Gözden kaçabilecek durumlar

Her biri yanında yazan görevde testle sabitlenir.

1. Kaydet'e hızlıca iki kez basmak aynı dersi iki kez açmamalı (Görev 4).
2. Etkin dönem ayarı eksik ya da bozuksa uygulama en yeni dönemle açılmalı (Görev 4).
3. Bildirim izni kapalıyken dönem değiştirmek yarıda kalmamalı (Görev 5).
4. Arşivden dönem silinince ileri tarihli sınav bildirimi ve not fotoğrafı geride kalmamalı (Görev 5).
5. Olmayan bir derse bağlı kayıt içeren yedek hiçbir veriyi değiştirmemeli (Görev 6).

## Dosyalar

| Dosya | Görevi | Görev |
| --- | --- | --- |
| `lib/terms.ts` (yeni) | Dönem adı: sıra, öneri, sonraki dönem | 1 |
| `lib/types.ts` | Yeni kayıt türleri | 2 |
| `lib/termScope.ts` (yeni) | Hangi dönemde ne görünür; ders içeriğinin sayımı | 2 |
| `lib/courseName.ts` (yeni) | Ders adı karşılaştırması; `lib/courseColor.ts` yerine | 2 |
| `lib/gpa.ts`, `lib/finalGrade.ts`, `lib/attendance.ts` | Notsuz ders, final sonucu, hak durumu | 2 |
| `lib/schema.ts` (yeni) | Tablolar ve sürüm geçişi | 3 |
| `lib/database.ts` | Baştan yazılır: tablo eşlemesi, okuma, yazma, ayarlar | 3 |
| `store/useAppStore.ts` | Baştan yazılır | 4, 5, 6 |
| `lib/backup.ts` | Sürüm 2 | 6 |
| `lib/courseChoice.ts` (yeni), `components/forms/*` | Ders seçme ve formlar | 7 |
| `app/(tabs)/*`, `app/course.tsx`, `components/*Pane.tsx`, `hooks/useTermData.ts` (yeni) | Ekranlar | 8 |
| `app/terms.tsx`, `components/forms/TermSheet.tsx` (yeni), `app/settings.tsx` | Dönemler ve arşiv | 9 |
| **Silinir:** `lib/courseColor.ts`, `lib/courseCatalog.ts`, `lib/offerCourseRename.ts`, `lib/semester.ts`, `hooks/useCourseNames.ts`, `components/forms/GradeSheet.tsx` | | 2, 7, 8 |

---

### Görev 0: Hazırlık

- [ ] **Adım 1:** Yeni tasarım işinin `main`'e commit edildiğini doğrula. `git status -s` boş olmalı. Değilse dur ve Kerem'e sor; bu plan o işin üstüne kurulur.
- [ ] **Adım 2:** `git switch -c ders-donem-yapisi`
- [ ] **Adım 3:** `npm test` ve `npx tsc --noEmit` hatasız olmalı.

---

### Görev 1: Dönem adları

**Dosyalar:** Yeni `lib/terms.ts`, `tests/donem-adi.test.mjs`. Değişir: `lib/dates.ts`.

**Sağladığı:**

```ts
// lib/terms.ts
/** Yıl * 10 + mevsim (yıllık 0, güz 1, bahar 2, yaz 3). Yıl ya da mevsim yoksa null. */
export function termPosition(name: string): number | null
/** Eylül–ocak güz, şubat–haziran bahar, temmuz–ağustos yaz. */
export function suggestTermName(now: Date): string
/** Güzden bahara; bahar ve yazdan sonraki güze; yıllıktan sonraki yıllığa. Anlaşılmazsa suggestTermName(now). */
export function nextTermName(name: string, now: Date): string

// lib/dates.ts
/** "8.2.2027" → "2027-02-08"; ayraç nokta, eğik çizgi ya da tire. Takvimde yoksa null. */
export function parseTurkishDay(value: string): string | null
/** "2027-02-08" → "08.02.2027" */
export function formatTurkishDay(value: string): string
```

- [ ] **Adım 1: Testi yaz** (`tests/donem-adi.test.mjs`)

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatTurkishDay, parseTurkishDay } from '@/lib/dates';
import { nextTermName, suggestTermName, termPosition } from '@/lib/terms';

test('dönemler adındaki yıl ve mevsime göre sıralanır', () => {
  assert.equal(termPosition('2026-2027 Güz'), 20261);
  assert.equal(termPosition('BAHAR 2026-2027'), 20262);
  assert.equal(termPosition('2026-2027 yaz okulu'), 20263);
  assert.equal(termPosition('2026-2027 Yıllık'), 20260);
  // Tek yıl yazılırsa bahar ve yaz, o yıl biten öğretim yılındadır.
  assert.equal(termPosition('2027 Bahar'), 20262);
  assert.equal(termPosition('2026 Güz'), 20261);
  assert.equal(termPosition('Hazırlık'), null);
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
  assert.equal(formatTurkishDay('2027-02-08'), '08.02.2027');
});
```

- [ ] **Adım 2:** Çalıştır. Beklenen: `@/lib/terms` bulunamadığı için hata.
- [ ] **Adım 3:** İki dosyadaki fonksiyonları yaz.
- [ ] **Adım 4:** Çalıştır. Beklenen: 4 test geçer.
- [ ] **Adım 5:** `git add lib/terms.ts lib/dates.ts tests/donem-adi.test.mjs && git commit -m "Dönem adlarını sırala ve öner"`

---

### Görev 2: Kayıt türleri ve kurallar

**Dosyalar:** Yeni `lib/termScope.ts`, `lib/courseName.ts`, `tests/donem-kurallari.test.mjs`. Değişir: `lib/types.ts`, `lib/gpa.ts`, `lib/finalGrade.ts`, `lib/attendance.ts`. Silinir: `lib/courseColor.ts`, `tests/agno.test.mjs`.

**Sağladığı:**

```ts
// lib/types.ts — eski Course, ExamTarget, ScheduleItem, Reminder, AttendanceItem, Note yerine.
// COURSE_COLORS ve CourseColor kalkar.
export type Term = { id: number; name: string; position: number; startsOn: string | null; endsOn: string | null };
export type Course = {
  id: number; termId: number; name: string;
  credits: number | null; letter: LetterGrade | null; score100: number | null;
  absenceLimit: number | null; repeatsId: number | null;
};
export type ClassSlot = {
  id: number; courseId: number; weekday: Weekday; startTime: string; endTime: string;
  room: string; remindHours: RemindHours; notificationId: string | null;
};
/** Ekranda görünen program satırı: adı dersten gelir. */
export type ScheduleItem = ClassSlot & { title: string };
export type Absence = { id: number; courseId: number; missedOn: string | null };
export type FinalPlan = {
  courseId: number; passing: number; midtermScore: number; midtermWeight: number; extras: ExamExtra[];
};
export type Reminder = {
  id: number; courseId: number | null; title: string; kind: ReminderKind; dueAt: string;
  leadHours: ReminderLeadHours; done: boolean; notificationId: string | null;
};
export type Note = {
  id: number; courseId: number | null; title: string; body: string;
  createdAt: string; pinned: boolean; imageUri: string;
};
export type AppData = {
  terms: Term[]; courses: Course[]; slots: ClassSlot[]; absences: Absence[];
  finalPlans: FinalPlan[]; reminders: Reminder[]; notes: Note[];
};

// lib/gpa.ts — notu ya da AKTS'si olmayan ders sayılmaz; sayılacak ders yoksa null
export function computeGpa4(courses: Pick<Course, 'credits' | 'letter'>[]): number | null
export function computeGpa100(courses: Pick<Course, 'credits' | 'letter' | 'score100'>[]): number | null

// lib/courseName.ts — courseColor.ts içindeki fonksiyon, davranışı aynı
export function normalizeCourseName(name: string): string

// lib/finalGrade.ts — calculateRequiredFinal üzerine; finale yüzde kalmıyorsa null
export function planResult(plan: FinalPlan): { yearPoints: number; requiredFinal: number; finalWeight: number } | null

// lib/attendance.ts — parseMissedDates Görev 6'ya kadar durur, eski lib/backup.ts onu içe aktarıyor
export function absenceStatus(limit: number | null, used: number): string

// lib/termScope.ts
export function scheduleOf(slots: ClassSlot[], courses: Course[], termId: number): ScheduleItem[]
export function visibleReminders(reminders: Reminder[], courses: Course[], activeTermId: number, now: Date): Reminder[]
export function visibleNotes(notes: Note[], courses: Course[], activeTermId: number, query: string): Note[]
/** Ders adı; ders arşivdeyse "Fizik, 2025-2026 Güz"; ders yoksa "". */
export function courseLabel(courseId: number | null, courses: Course[], terms: Term[], activeTermId: number): string
/** Aynı adı taşıyan, daha eski dönemdeki en yeni ders. */
export function earlierCourse(course: Course, courses: Course[], terms: Term[]): Course | null
/** "2 program saati, 1 not ve 1 sınav"; hiçbir şey yoksa "". */
export function describeContents(courseIds: number[], data: AppData): string
```

- [ ] **Adım 1: Testi yaz** (`tests/donem-kurallari.test.mjs`)

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { absenceStatus } from '@/lib/attendance';
import { planResult } from '@/lib/finalGrade';
import { computeGpa100, computeGpa4 } from '@/lib/gpa';
import {
  courseLabel, describeContents, earlierCourse, scheduleOf, visibleNotes, visibleReminders,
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
  id, courseId, title: `is-${id}`, kind: 'sinav', dueAt: new Date(`${day}T10:00:00`).toISOString(), leadHours: 0, done, notificationId: null,
});
const not = (id, courseId, title, body = '') => ({ id, courseId, title, body, createdAt: '', pinned: false, imageUri: '' });
const ids = (rows) => rows.map((row) => row.id);

test('programda yalnızca o dönemin dersleri kendi adıyla görünür', () => {
  const slot = (id, courseId) => ({ id, courseId, weekday: 'Pazartesi', startTime: '09:00', endTime: '10:00', room: '', remindHours: 0, notificationId: null });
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
});

test('notsuz ya da AKTS’siz ders ortalamaya girmez', () => {
  const rows = [ders(1, GUZ, 'A', { credits: 5, letter: 'AA' }), ders(2, GUZ, 'B', { credits: 5 }), ders(3, GUZ, 'C', { letter: 'FF' })];
  assert.equal(computeGpa4(rows), 4);
  assert.equal(computeGpa4([rows[1]]), null);
  assert.equal(computeGpa100([rows[1]]), null);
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
```

- [ ] **Adım 2:** Çalıştır. Beklenen: `@/lib/termScope` bulunamadığı için hata.
- [ ] **Adım 3:** Türleri ve fonksiyonları yaz. `visibleReminders` kuralı: tamamlanmamış ve zamanı gelmemiş her kayıt; kalanlardan yalnızca derssizler ve etkin dönemdekiler. `visibleNotes` kuralı: arama boşsa etkin dönem ve derssizler, doluysa bütün dönemlerde başlık, metin ve ders adı; sıralama çağırana aittir. `planResult.yearPoints` bir ondalığa yuvarlanır.
- [ ] **Adım 4:** Çalıştır. Beklenen: `donem-kurallari`, `donem-adi`, `final` ve `gun-cizgisi` testleri geçer.
- [ ] **Adım 5:** Commit: `"Dönem kurallarını ve yeni kayıt türlerini ekle"`

---

### Görev 3: Tablolar

**Dosyalar:** Yeni `lib/schema.ts`, `tests/tablolar.test.mjs`. Baştan yazılır: `lib/database.ts`.

**Kullandığı:** Görev 2'deki türler; `fromStoredImage`, `toStoredImage` (`lib/noteImages.ts`).

**Sağladığı:**

```ts
// lib/schema.ts
export const SCHEMA_VERSION = 1;
export async function migrate(database: SQLiteDatabase): Promise<void>

// lib/database.ts
export async function initDb(): Promise<void>
export async function withTransaction(task: () => Promise<void>): Promise<void>
export async function readData(): Promise<AppData>
/** Yeni satırın numarasını döndürür; `id` verilirse onu kullanır. */
export async function insertRow<K extends keyof AppData>(table: K, row: NewRow<K>): Promise<number>
export async function updateRow<K extends keyof AppData>(table: K, key: number, patch: Partial<AppData[K][number]>): Promise<void>
export async function deleteRow(table: keyof AppData, key: number): Promise<void>
/** Yedi tabloyu boşaltır; ayarlara dokunmaz. */
export async function clearData(): Promise<void>
// NewRow<K>: `id` alanı isteğe bağlı olan satır. finalPlans'ta anahtar courseId'dir.
// Kalan ayar fonksiyonları adıyla ve davranışıyla aynı kalır; getActiveSemester ve setActiveSemester yerine:
export async function getActiveTermId(): Promise<number | null>   // 'active_term_id'
export async function setActiveTermId(id: number): Promise<void>
```

- [ ] **Adım 1: Testi yaz** (`tests/tablolar.test.mjs`)

```js
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { deleteRow, getSetting, initDb, insertRow, readData, updateRow } from '@/lib/database';
import { rawExec, resetDatabase } from './helpers/expo-sqlite.mjs';

beforeEach(resetDatabase);

test('eski deneme sürümünün tabloları kalkar, ayarlar kalır', async () => {
  rawExec(`CREATE TABLE courses (id INTEGER PRIMARY KEY, name TEXT, semester TEXT);
           INSERT INTO courses VALUES (1, 'Eski', '2025-2026 Güz');
           CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
           INSERT INTO settings VALUES ('theme', 'dark'), ('active_semester', '2025-2026 Güz');`);
  await initDb();
  await initDb();
  assert.deepEqual((await readData()).courses, []);
  assert.equal(await getSetting('theme'), 'dark');
  assert.equal(await getSetting('active_semester'), null);
});

test('yazılan kayıt aynen okunur', async () => {
  await initDb();
  const termId = await insertRow('terms', { name: '2026-2027 Güz', position: 20261, startsOn: null, endsOn: null });
  const course = { termId, name: 'Fizik', credits: 5, letter: null, score100: null, absenceLimit: 4, repeatsId: null };
  const courseId = await insertRow('courses', course);
  const slot = { courseId, weekday: 'Pazar', startTime: '09:00', endTime: '10:00', room: 'B-1', remindHours: 2, notificationId: null };
  const slotId = await insertRow('slots', slot);
  const plan = { courseId, passing: 60, midtermScore: 70, midtermWeight: 40, extras: [{ score: 80, weight: 10 }] };
  await insertRow('finalPlans', plan);
  await updateRow('courses', courseId, { letter: 'AA' });

  const data = await readData();
  assert.deepEqual(data.courses, [{ id: courseId, ...course, letter: 'AA' }]);
  assert.deepEqual(data.slots, [{ id: slotId, ...slot }]);
  assert.deepEqual(data.finalPlans, [plan]);
});

test('ders silinince ona bağlı her şey silinir', async () => {
  await initDb();
  const termId = await insertRow('terms', { name: 'x', position: 1, startsOn: null, endsOn: null });
  const courseId = await insertRow('courses', { termId, name: 'Fizik', credits: null, letter: null, score100: null, absenceLimit: null, repeatsId: null });
  await insertRow('absences', { courseId, missedOn: null });
  await insertRow('notes', { courseId, title: 'a', body: '', createdAt: 'x', pinned: false, imageUri: '' });
  await insertRow('notes', { courseId: null, title: 'derssiz', body: '', createdAt: 'x', pinned: true, imageUri: '' });
  await deleteRow('courses', courseId);
  const data = await readData();
  assert.deepEqual(data.absences, []);
  assert.deepEqual(data.notes.map((note) => [note.title, note.pinned]), [['derssiz', true]]);
  await assert.rejects(insertRow('absences', { courseId, missedOn: null }), /FOREIGN KEY/);
});
```

- [ ] **Adım 2:** Çalıştır. Beklenen: `insertRow` dışa aktarılmadığı için hata.
- [ ] **Adım 3:** `lib/schema.ts` yaz. Sıra: `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON` (ikisi de işlem dışında), sonra `PRAGMA user_version` oku. 0 ise tek işlemde: `courses, schedule, reminders, exam_targets, attendance, notes` tablolarını `DROP TABLE IF EXISTS`, `settings` tablosunu `CREATE TABLE IF NOT EXISTS`, tasarımdaki SQL, `active_semester` ayarını sil, `PRAGMA user_version = 1`.
- [ ] **Adım 4:** `lib/database.ts` yaz. Bütün okuma ve yazma tek bir eşlemeden üretilir:

| Anahtar | Tablo | Sıralama | Adı farklı sütunlar | Çevrilen değerler |
| --- | --- | --- | --- | --- |
| `terms` | `terms` | `position DESC, id DESC` | `starts_on`, `ends_on` | |
| `courses` | `courses` | `id DESC` | `term_id`, `absence_limit`, `repeats_id` | Tanınmayan `letter` → `null` |
| `slots` | `class_slots` | `start_time, id` | `course_id`, `start_time`, `end_time`, `remind_hours`, `notification_id` | `weekday`: ad ↔ 1–7 |
| `absences` | `absences` | `missed_on IS NULL, missed_on DESC, id DESC` | `course_id`, `missed_on` | |
| `finalPlans` | `final_plans` | `course_id DESC` | `course_id`, `midterm_score`, `midterm_weight`, `extras_json` | `extras`: dizi ↔ JSON |
| `reminders` | `tasks` | `due_at, id` | `course_id`, `due_at`, `lead_hours`, `notification_id` | `done`: true/false ↔ 1/0 |
| `notes` | `notes` | `pinned DESC, id DESC` | `course_id`, `created_at`, `image_uri` | `pinned` ↔ 1/0; `imageUri` ↔ `toStoredImage`/`fromStoredImage` |

- [ ] **Adım 5:** Çalıştır. Beklenen: 3 test geçer.
- [ ] **Adım 6:** Commit: `"Dönem ve derse bağlı tabloları kur"`

---

### Görev 4: Dönemler ve dersler (store)

**Dosyalar:** Baştan yazılır: `store/useAppStore.ts`. Değişir: `tests/helpers/app.mjs`. Silinir: `tests/ders-adi.test.mjs`. Yeni: `tests/donem-gecisi.test.mjs`.

**Kullandığı:** Görev 1–3.

**Sağladığı:** `AppState = AppData & { activeTermId: number, … }`. Tema, profil, tanıtım, sabah özeti ve harf eşiği alanları ile işlevleri bugünkü gibi kalır. `activeSemester` ve `setActiveSemester` kalkar.

```ts
type TermInput = { name: string; startsOn: string | null; endsOn: string | null };

/** Etkin dönemde bu adda ders varsa onu, yoksa yeni açtığını döndürür. */
ensureCourse(name: string): Promise<Course>
addCourse(termId: number, name: string): Promise<Course | 'duplicate'>     // arşive ders eklemek için
updateCourse(id: number, patch: Partial<Omit<Course, 'id' | 'termId'>>): Promise<'ok' | 'duplicate'>
removeCourse(id: number): Promise<void>
startTerm(input: TermInput): Promise<'ok' | 'duplicate'>                   // ekler ve etkin yapar
addPastTerm(input: TermInput): Promise<'ok' | 'duplicate'>                 // yalnızca ekler
updateTerm(id: number, input: TermInput): Promise<'ok' | 'duplicate'>
activateTerm(id: number): Promise<void>
removeTerm(id: number): Promise<void>                                      // etkin dönemde bir şey yapmaz
```

Her yazmadan sonra durum `set(await readData())` ile yenilenir; elle birleştirme yapılmaz.

- [ ] **Adım 1:** `tests/helpers/app.mjs` içindeki `addClass` şuna dönüşür (Görev 5'te çalışır hale gelir):

```js
export async function addClass(weekday, name, startTime, endTime, extra = {}) {
  const course = await app().ensureCourse(name);
  return app().addScheduleItem({ courseId: course.id, weekday, startTime, endTime, room: '', remindHours: 0, ...extra });
}
```

- [ ] **Adım 2: Testi yaz** (`tests/donem-gecisi.test.mjs`)

```js
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { app, newPhone, restart, setNow } from './helpers/app.mjs';
import { rawExec } from './helpers/expo-sqlite.mjs';

const donem = (name) => ({ name, startsOn: null, endsOn: null });
const etkin = () => app().terms.find((term) => term.id === app().activeTermId).name;
const dersler = () => app().courses.map((course) => [app().terms.find((term) => term.id === course.termId).name, course.name]);

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('ilk açılışta içinde bulunulan dönem hazır gelir', async () => {
  assert.deepEqual(app().terms.map((term) => [term.name, term.position]), [['2026-2027 Güz', 20261]]);
  await restart();
  assert.equal(app().terms.length, 1);
});

test('aynı ad aynı derse gider, iki kez basmak ikinci ders açmaz', async () => {
  const [first, second] = await Promise.all([app().ensureCourse('Fizik'), app().ensureCourse(' FİZİK ')]);
  assert.equal(first.id, second.id);
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik']);
});

test('yeni dönem başlayınca eskisi arşivde durur, aynı adlı dersler karışmaz', async () => {
  const guzFizik = await app().ensureCourse('Fizik');
  await app().updateCourse(guzFizik.id, { letter: 'FF', credits: 5 });
  assert.equal(await app().startTerm(donem('2026-2027 Bahar')), 'ok');
  const baharFizik = await app().ensureCourse('Fizik');
  await restart();

  assert.equal(etkin(), '2026-2027 Bahar');
  assert.notEqual(guzFizik.id, baharFizik.id);
  assert.deepEqual(dersler(), [['2026-2027 Bahar', 'Fizik'], ['2026-2027 Güz', 'Fizik']]);
  assert.equal(app().courses.find((course) => course.id === guzFizik.id).letter, 'FF');

  await app().activateTerm(guzFizik.termId);
  assert.equal(etkin(), '2026-2027 Güz');
  assert.equal(app().courses.length, 2);
});

test('dönemde aynı ad ikinci kez kullanılamaz', async () => {
  await app().ensureCourse('Fizik');
  const kimya = await app().ensureCourse('Kimya');
  assert.equal(await app().updateCourse(kimya.id, { name: 'fizik' }), 'duplicate');
  assert.equal(await app().updateCourse(kimya.id, { name: 'KİMYA' }), 'ok');
  assert.equal(await app().addCourse(app().activeTermId, 'Fizik'), 'duplicate');
  assert.equal(await app().startTerm(donem('2026-2027 güz')), 'duplicate');
  assert.deepEqual(app().courses.map((course) => course.name), ['KİMYA', 'Fizik']);
  assert.equal(app().terms.length, 1);
});

test('yılı yazmayan geçmiş dönem en eskiye konur, etkin dönemi değiştirmez', async () => {
  assert.equal(await app().addPastTerm(donem('2025-2026 Bahar')), 'ok');
  assert.equal(await app().addPastTerm(donem('Hazırlık')), 'ok');
  assert.deepEqual(app().terms.map((term) => term.name), ['2026-2027 Güz', '2025-2026 Bahar', 'Hazırlık']);
  assert.equal(etkin(), '2026-2027 Güz');
});

test('etkin dönem silinmez, arşivdeki dersleriyle silinir', async () => {
  const guz = app().activeTermId;
  await app().ensureCourse('Fizik');
  await app().startTerm(donem('2026-2027 Bahar'));
  await app().removeTerm(app().activeTermId);
  assert.equal(app().terms.length, 2);
  await app().removeTerm(guz);
  assert.deepEqual([app().terms.length, app().courses.length], [1, 0]);
});

test('etkin dönem ayarı bozuksa en yeni dönemle açılır', async () => {
  await app().addPastTerm(donem('2025-2026 Güz'));
  for (const sql of ["UPDATE settings SET value = '999' WHERE key = 'active_term_id'", "DELETE FROM settings WHERE key = 'active_term_id'"]) {
    rawExec(sql);
    await restart();
    assert.equal(etkin(), '2026-2027 Güz');
  }
});
```

- [ ] **Adım 3:** Çalıştır. Beklenen: `ensureCourse` tanımsız.
- [ ] **Adım 4:** Uygula. Kararlar:
  - `hydrate` bugünkü `hydrating` korumasını korur. Hiç dönem yoksa `suggestTermName(new Date())` ile bir tane açar.
  - `ensureCourse` ve `addCourse` modül düzeyindeki tek bir promise zincirinde sıraya girer; iki hızlı basış böyle ayıklanır.
  - Yeni dönemin sırası `termPosition(name)`. `null` ise `startTerm` en büyüğün 1 fazlasını, `addPastTerm` 0 kullanır (Hazırlık sonradan eklenen yıllardan da eski kalır), `updateTerm` eskisini korur.
  - `startTerm` ekleme ve `active_term_id` yazmayı tek işlemde yapar.
- [ ] **Adım 5:** Çalıştır. Beklenen: 7 test ve `acilis` testi geçer.
- [ ] **Adım 6:** Commit: `"Dönem başlat, eskisini arşive kaydet"`

---

### Görev 5: Derse bağlı kayıtlar ve bildirimler (store)

**Dosyalar:** Değişir: `store/useAppStore.ts`, `tests/helpers/expo-notifications.mjs`, `tests/sabah-ozeti.test.mjs`, `tests/not-fotografi.test.mjs`. Yeni: `tests/ders-kayitlari.test.mjs`.

**Sağladığı:**

```ts
type SlotInput = Omit<ClassSlot, 'id' | 'notificationId'>;
addScheduleItem(input: SlotInput): Promise<{ notified: boolean }>
updateScheduleItem(id: number, input: SlotInput): Promise<{ notified: boolean }>
removeScheduleItem(id: number): Promise<void>
setClassReminder(id: number, hours: RemindHours): Promise<{ notified: boolean }>
addAbsence(courseId: number, missedOn: string | null): Promise<'ok' | 'duplicate'>
removeAbsence(id: number): Promise<void>
saveFinalPlan(plan: FinalPlan): Promise<void>          // dersin eski hesabının yerine geçer
removeFinalPlan(courseId: number): Promise<void>
type ReminderInput = { courseId: number | null; title: string; kind: ReminderKind; dueAt: Date; leadHours: ReminderLeadHours };
addReminder(input: ReminderInput): Promise<{ notified: boolean }>
updateReminder(id: number, input: ReminderInput): Promise<{ notified: boolean }>
// toggleReminder, removeReminder, removeNote, toggleNotePinned aynı kalır
type NoteInput = { courseId: number | null; title: string; body: string; imageUri: string };
addNote(input: NoteInput): Promise<void>
updateNote(id: number, input: NoteInput): Promise<void>
```

- [ ] **Adım 1:** `tests/helpers/expo-notifications.mjs` içine `export function setPermission(status)` ekle; `getPermissionsAsync` ve `requestPermissionsAsync` bu değeri döndürsün. Başlangıç değeri `'granted'`; `newPhone()` her seferinde buna döndürür.
- [ ] **Adım 2: Testi yaz** (`tests/ders-kayitlari.test.mjs`)

```js
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, newPhone, restart, setNow } from './helpers/app.mjs';
import { File, Paths } from './helpers/expo-file-system.mjs';
import { deliveredAt, scheduled, setPermission } from './helpers/expo-notifications.mjs';

const BAHAR = { name: '2026-2027 Bahar', startsOn: null, endsOn: null };
const haftalik = () => [...scheduled.values()].filter(({ trigger }) => trigger.type === 'weekly').map(({ content }) => content.body);
let fizik;

// 20 Ocak 2027 Çarşamba
beforeEach(async () => {
  setNow('2027-01-20T10:00:00');
  await newPhone();
  await addClass('Pazartesi', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  fizik = app().courses[0];
  await app().addReminder({ courseId: fizik.id, title: 'Fizik bütünleme', kind: 'sinav', dueAt: new Date('2027-02-03T10:00:00'), leadHours: 24 });
});

test('bahar başlayınca güzün dersleri susar, bütünleme hatırlatması kalır', async () => {
  await app().startTerm(BAHAR);
  assert.deepEqual(haftalik(), []);
  assert.equal(deliveredAt('2027-02-02T10:00:00')[0].title, 'Sınav yarın');
  assert.equal(deliveredAt('2027-02-03T10:00:00').length, 1);
  assert.equal(deliveredAt('2027-01-25T07:30:00')[0].title, 'Bugün ders yok');

  await app().activateTerm(fizik.termId);
  assert.deepEqual(haftalik(), ['Fizik saat 09:00']);
  assert.match(deliveredAt('2027-01-25T07:30:00')[0].body, /İlk ders: Fizik/);
});

test('arşivdeki derse eklenen saat bildirim kurmaz, uyarı da çıkarmaz', async () => {
  await app().startTerm(BAHAR);
  const result = await app().addScheduleItem({ courseId: fizik.id, weekday: 'Salı', startTime: '09:00', endTime: '10:00', room: '', remindHours: 1 });
  assert.deepEqual(result, { notified: true });
  assert.deepEqual(haftalik(), []);
});

test('bildirim izni kapalıyken de dönem değişir', async () => {
  setPermission('denied');
  await app().startTerm(BAHAR);
  await app().activateTerm(fizik.termId);
  await restart();
  assert.equal(app().activeTermId, fizik.termId);
  assert.equal(app().slots[0].remindHours, 1);
  assert.equal(app().slots[0].notificationId, null);
});

test('ders adı değişince kurulu bildirim yeni adla gelir', async () => {
  await app().updateCourse(fizik.id, { name: 'Fizik I' });
  assert.deepEqual(haftalik(), ['Fizik I saat 09:00']);
  assert.ok(scheduled.has(app().slots[0].notificationId));
});

test('hak dolsa da devamsızlık yazılır, aynı gün iki kez yazılmaz', async () => {
  await app().updateCourse(fizik.id, { absenceLimit: 1 });
  assert.equal(await app().addAbsence(fizik.id, '2027-01-18'), 'ok');
  assert.equal(await app().addAbsence(fizik.id, '2027-01-18'), 'duplicate');
  assert.equal(await app().addAbsence(fizik.id, null), 'ok');
  assert.equal(await app().addAbsence(fizik.id, null), 'ok');
  assert.deepEqual(app().absences.map((item) => item.missedOn), ['2027-01-18', null, null]);
});

test('bir dersin tek final hesabı olur', async () => {
  const plan = { courseId: fizik.id, passing: 60, midtermScore: 40, midtermWeight: 40, extras: [] };
  await app().saveFinalPlan(plan);
  await app().saveFinalPlan({ ...plan, midtermScore: 70 });
  assert.deepEqual(app().finalPlans.map((item) => item.midtermScore), [70]);
});

for (const [name, remove] of [
  ['ders', () => app().removeCourse(fizik.id)],
  ['arşivdeki dönem', async () => {
    await app().startTerm(BAHAR);
    await app().removeTerm(fizik.termId);
  }],
]) {
  test(`${name} silinince bildirimi ve not fotoğrafı geride kalmaz`, async () => {
    const photo = new File(Paths.cache, 'tahta.jpg');
    photo.write('tahta');
    await app().addNote({ courseId: fizik.id, title: 'Tahta', body: '', imageUri: photo.uri });
    const { imageUri } = app().notes[0];
    await remove();
    assert.deepEqual([app().slots, app().reminders, app().notes], [[], [], []]);
    assert.deepEqual(haftalik(), []);
    assert.deepEqual(deliveredAt('2027-02-03T10:00:00'), []);
    assert.equal(new File(imageUri).exists, false);
  });
}
```

- [ ] **Adım 3:** Çalıştır. Beklenen: `addScheduleItem` tanımsız.
- [ ] **Adım 4:** Uygula. Kararlar:
  - Ders bildirimleri tek bir özel fonksiyondan geçer: `rescheduleClasses(slots: ClassSlot[]): Promise<void>`. Her saatin eski bildirimini iptal eder; dersi etkin dönemdeyse ve `remindHours > 0` ise yenisini kurar; sonucu `notification_id` olarak yazar. Dönem değişince eski ve yeni dönemin saatleriyle, ders adı değişince o dersin saatleriyle, saat eklenince ya da düzenlenince o saatle çağrılır.
  - `notified`: hatırlatma istenmediyse ya da ders arşivdeyse `true`, yoksa bildirim kurulabildiyse `true`.
  - Dönem değişiminde önce veri yazılır, sonra bildirimler kurulur; bildirim hatası `console.warn` olur, dönem değişimini geri almaz.
  - `removeCourse` ve `removeTerm`, silmeden önce ilgili `notificationId` değerlerini ve not fotoğraflarını toplar; veri silindikten sonra iptal eder ve siler.
  - Program, hatırlatma, ders ya da etkin dönem değişince `refreshMorningSummary` çağrılır; `scheduleOf(slots, courses, activeTermId)` ve bütün `reminders` ile.
- [ ] **Adım 5:** Eski testleri uyarla: `not-fotografi` içindeki `courseName: 'Fizik'` yerine `courseId: null`; ham `INSERT` cümlesi `notes (title, body, created_at, image_uri)` olur. `sabah-ozeti` içindeki `addReminder` çağrısına `courseId: null, leadHours: 0` eklenir. `not-fotografi` içindeki yedek testleri Görev 6'ya kadar kırmızı kalabilir.
- [ ] **Adım 6:** Çalıştır. Beklenen: `ders-kayitlari` (8 test), `sabah-ozeti` ve `donem-gecisi` geçer.
- [ ] **Adım 7:** Commit: `"Program, not, sınav ve devamsızlığı derse bağla"`

---

### Görev 6: Yedek sürüm 2

**Dosyalar:** Baştan yazılır: `lib/backup.ts`, `tests/yedek.test.mjs`. Değişir: `store/useAppStore.ts`, `components/BackupRows.tsx`, `lib/attendance.ts` (`parseMissedDates` kalkar), `tests/helpers/app.mjs`.

**Sağladığı:**

```ts
// lib/backup.ts
export const BACKUP_VERSION = 2;
/** İletisi kullanıcıya olduğu gibi gösterilir. */
export class BackupError extends Error {}
export type BackupData = Omit<AppData, 'notes'> & {
  notes: BackupNote[]; activeTermId: number; theme: ThemeName; profile: UserProfile | null;
  morningSummaryEnabled: boolean; letterScale: LetterScaleId;
};
/** Fazla alanları olan durum nesnesi de verilebilir; dosyaya yalnızca BackupData alanları yazılır. */
export function stringifyBackup(data: BackupData): string
export function parseBackup(raw: string): BackupData
// store: importBackup(raw: string): Promise<void>  — adı aynı kalır
```

Dosyada `slots[].weekday` 1–7'dir. `notificationId` değerleri yazılmaz.

- [ ] **Adım 1:** `tests/helpers/app.mjs`: `exportBackup = (notes = app().notes) => stringifyBackup({ ...app(), notes })`
- [ ] **Adım 2: Testi yaz** (`tests/yedek.test.mjs`)

```js
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { addClass, app, exportBackup, newPhone, restart, setNow } from './helpers/app.mjs';
import { deliveredAt, scheduled } from './helpers/expo-notifications.mjs';

const KEYS = ['terms', 'courses', 'slots', 'absences', 'finalPlans', 'reminders', 'notes', 'activeTermId'];
/** Bildirim numaraları telefona özgüdür, karşılaştırılmaz. */
const veri = () => JSON.parse(JSON.stringify(KEYS.map((key) => app()[key]), (key, value) => (key === 'notificationId' ? undefined : value)));

async function doluTelefon() {
  await addClass('Pazar', 'Fizik', '09:00', '10:00', { remindHours: 1 });
  const guz = app().courses[0];
  await app().updateCourse(guz.id, { credits: 5, letter: 'FF', absenceLimit: 4 });
  await app().addAbsence(guz.id, '2026-09-28');
  await app().addAbsence(guz.id, null);
  await app().saveFinalPlan({ courseId: guz.id, passing: 60, midtermScore: 40, midtermWeight: 30, extras: [{ score: 80, weight: 10 }] });
  await app().addNote({ courseId: guz.id, title: 'Özet', body: 'x', imageUri: '' });
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: '2027-02-08', endsOn: null });
  await addClass('Pazartesi', 'Fizik', '11:00', '12:00', { remindHours: 1 });
  await app().updateCourse(app().courses[0].id, { repeatsId: guz.id });
  await app().addReminder({ courseId: null, title: 'Burs', kind: 'odev', dueAt: new Date('2026-11-01T10:00:00'), leadHours: 0 });
}

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('yedek boş telefona aynen döner, bildirimler yeniden kurulur', async () => {
  await doluTelefon();
  const before = veri();
  const backup = exportBackup();
  assert.deepEqual(JSON.parse(backup).slots.map((slot) => slot.weekday).sort(), [1, 7]);

  await newPhone();
  await addClass('Salı', 'Silinecek', '09:00', '10:00', { remindHours: 1 });
  await app().importBackup(backup);
  await restart();

  assert.deepEqual(veri(), before);
  const weekly = [...scheduled.values()].filter(({ trigger }) => trigger.type === 'weekly').map(({ content }) => content.body);
  assert.deepEqual(weekly, ['Fizik saat 11:00']);
  assert.equal(deliveredAt('2026-11-01T10:00:00').length, 1);
});

for (const [name, spoil, message] of [
  ['olmayan derse bağlı not', (data) => { data.notes[0].courseId = 999; }, /./],
  ['başlığı eksik not', (data) => { delete data.notes[0].title; }, /./],
  ['geçersiz gün', (data) => { data.slots[0].weekday = 9; }, /./],
  ['olmayan etkin dönem', (data) => { data.activeTermId = 999; }, /./],
  ['eski sürüm', (data) => { data.version = 1; }, /^Bu dosya UniMan yedeği değil ya da eski bir deneme sürümünden\.$/],
  ['yeni sürüm', (data) => { data.version = 3; }, /^Bu yedek UniMan'ın daha yeni bir sürümünden\. Önce uygulamayı güncelle\.$/],
]) {
  test(`${name} içeren yedek telefondaki veriyi değiştirmez`, async () => {
    await doluTelefon();
    const backup = JSON.parse(exportBackup());
    spoil(backup);
    await newPhone();
    await addClass('Salı', 'Bugünkü', '09:00', '10:00', { remindHours: 1 });
    const before = veri();

    await assert.rejects(app().importBackup(JSON.stringify(backup)), { message });

    assert.deepEqual(veri(), before);
    await restart();
    assert.deepEqual(veri(), before);
    assert.ok(scheduled.has(app().slots[0].notificationId), 'ders hatırlatması kurulu kalmalı');
  });
}
```

- [ ] **Adım 3:** Çalıştır. Beklenen: `BACKUP_VERSION` 1 olduğu için hatalar.
- [ ] **Adım 4:** Uygula. Geri yükleme bugünkü sırayı korur: önce fotoğraflar, sonra tek işlemde `clearData` ve eklemeler, sonra bildirimler; hata olursa yeni fotoğraflar silinir. İşlemin ilk cümlesi `PRAGMA defer_foreign_keys = ON` olur, çünkü `repeatsId` henüz eklenmemiş bir derse bakabilir; denetim `COMMIT` sırasında yapılır. Satırlar kendi numaralarıyla eklenir. `BackupError` yalnızca iki sürüm iletisi içindir; diğer hatalar olduğu gibi fırlatılır.
- [ ] **Adım 5:** `BackupRows.tsx`: `stringifyBackup({ ...state, notes })` kullanır. Hata `BackupError` ise uyarının metni `error.message` olur, değilse bugünkü metin kalır.
- [ ] **Adım 6:** `npm test`. Beklenen: bütün dosyalar geçer.
- [ ] **Adım 7:** Commit: `"Yedeği yeni yapıya geçir"`

---

### Görev 7: Formlar

**Dosyalar:** Yeni `lib/courseChoice.ts`, `components/forms/CourseSheet.tsx`, `tests/ders-secimi.test.mjs`. Değişir: `components/forms/{CourseField,ClassSheet,NoteSheet,ReminderSheet,FinalSheet,AttendanceSheet,AbsenceSheet}.tsx`, `lib/recordAbsence.ts`. Silinir: `components/forms/GradeSheet.tsx`, `lib/offerCourseRename.ts`, `lib/courseCatalog.ts`, `hooks/useCourseNames.ts`.

**Sağladığı:**

```ts
// lib/courseChoice.ts
export type CourseChoice = { courseId: number | null; name: string };
/** Seçili ders, ya da yazılan adla etkin dönemdeki ders. Boşsa null. `repeats`: bağlanması önerilecek eski ders. */
export async function resolveCourse(choice: CourseChoice): Promise<{ courseId: number | null; repeats: Course | null }>
/** "Bu dersi tekrar mı alıyorsun?" sorusunu sorar; evet denirse repeatsId yazar. `repeats` null ise bir şey yapmaz. */
export function offerRepeat(courseId: number | null, repeats: Course | null): void

// Form taslakları
export type ClassDraft = { weekday: Weekday; item?: ScheduleItem };
export type NoteDraft = { courseId?: number; item?: Note };
export type ReminderDraft = { courseId?: number; item?: Reminder };
export type FinalDraft = { courseId?: number };            // dersin hesabı varsa onu düzenler
export type AttendanceDraft = { courseId?: number };
export type CourseDraft = { item?: Course; termId?: number; letter?: LetterGrade };
// AbsenceSheet: SheetHandle<number> (courseId)

// components/forms/CourseField.tsx
CourseField(props: {
  label?: string; value: CourseChoice; onChange: (next: CourseChoice) => void;
  termId: number; allowNew?: boolean; optional?: boolean;
})

// lib/recordAbsence.ts
export async function recordAbsence(courseId: number, date: string | null): Promise<boolean>
```

- [ ] **Adım 1: Testi yaz** (`tests/ders-secimi.test.mjs`; `tests/helpers/react-native.mjs` içine `export const Alert = { alert() {} };` ekle)

```js
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { resolveCourse } from '@/lib/courseChoice';
import { app, newPhone, setNow } from './helpers/app.mjs';

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('yazılan ad dersi bulur ya da açar, boş ad ders açmaz', async () => {
  const { courseId } = await resolveCourse({ courseId: null, name: ' Fizik ' });
  assert.deepEqual(await resolveCourse({ courseId: null, name: 'fizik' }), { courseId, repeats: null });
  assert.deepEqual(await resolveCourse({ courseId: null, name: '  ' }), { courseId: null, repeats: null });
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik']);
});

test('tekrar yalnızca yeni açılan derste sorulur', async () => {
  const guz = await app().ensureCourse('Fizik');
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: null, endsOn: null });
  const first = await resolveCourse({ courseId: null, name: 'Fizik' });
  assert.equal(first.repeats?.id, guz.id);
  assert.equal((await resolveCourse({ courseId: null, name: 'Fizik' })).repeats, null);
});
```

- [ ] **Adım 2:** Çalıştır, hata ver; `lib/courseChoice.ts` yaz, geçir. `offerRepeat` uyarısı: başlık "Bu dersi tekrar mı alıyorsun?", metin "{ad}, {dönem} döneminde de var. Bağlarsan ikisi aynı dersin tekrarı sayılır.", düğmeler "Hayır" ve "Evet, tekrar".
- [ ] **Adım 3: `CourseField`.** Seçenekler `termId` dönemindeki dersler, ada göre sıralı. `allowNew` (varsayılan `true`) kapalıysa yazı alanı görünmez, yalnızca seçim olur. `optional` ise ilk seçenek "Ders seçilmedi". Yazı yazınca `courseId` boşalır.
- [ ] **Adım 4: `CourseSheet`** (`GradeSheet` yerine; ders eklemenin ve düzenlemenin tek yeri). Başlık "Ders ekle" ya da "Dersi düzenle". Alanlar: "Ders", "Harf notu" (ilk seçenek "Not yok"), "AKTS", "100'lük (isteğe bağlı)". 100'lük yazılınca harf bugünkü gibi hesaplanır. Harf seçili ve AKTS boşsa bugünkü "AKTS eksik" uyarısı; harf yoksa AKTS boş bırakılabilir. `'duplicate'` dönünce: "Bu adda bir ders var", "{dönem} döneminde {ad} zaten kayıtlı."
- [ ] **Adım 5: Diğer formlar.** Yeni kayıtta `CourseField` serbest, düzenlemede `allowNew={false}` ve `termId` kaydın dersinin dönemi. Ayrıntılar:

| Form | Ders alanı | Değişen davranış |
| --- | --- | --- |
| `ClassSheet` | Zorunlu | `offerCourseLinks` kalkar, yerine `offerRepeat`. Çakışma denetimi dersin kendi dönemindeki saatlerle yapılır |
| `NoteSheet` | İsteğe bağlı | "Ders boş" uyarısı kalkar |
| `ReminderSheet` | İsteğe bağlı | Ders boşsa başlık artık ders sayılmaz |
| `FinalSheet` | Yeni hesapta zorunlu; dersin hesabı varsa ders değişmez | `saveFinalPlan`; `onSaved(courseId)` |
| `AttendanceSheet` | `courseId` verilmişse yalnızca başlıkta | `updateCourse(id, { absenceLimit })`. "Önce fazla olanları sil" uyarısı kalkar |
| `AbsenceSheet` | Yok, `courseId` ile açılır | Hak dolu olsa da yazar |

- [ ] **Adım 6: `recordAbsence`.** `'duplicate'` ise bugünkü "Zaten kayıtlı" uyarısı ve `false`. Yazılınca bildirim metni: "{gün} yazıldı. {absenceStatus(...)}", örneğin "18 Ocak yazıldı. Hakkın doldu" (hak girilmediyse yalnızca "{gün} yazıldı"). "Hakkın doldu" uyarı penceresi kalkar. Kendiliğinden 4 hak veren davranış kalkar.
- [ ] **Adım 7:** `npm test` geçer. `npx tsc --noEmit | grep -E "components/forms|lib/"` yalnızca `lib/semester.ts`, `lib/weeklyReport.ts`, `lib/homeInsights.ts`, `lib/copy.ts` satırlarını gösterebilir (Görev 8).
- [ ] **Adım 8:** Commit: `"Formlarda dersi numarasıyla seç"`

---

### Görev 8: Ekranlar

**Dosyalar:** Yeni `hooks/useTermData.ts`. Değişir: `app/(tabs)/{index,schedule,notes,calculator,track}.tsx`, `app/course.tsx`, `app/weekly-report.tsx`, `components/{GradesPane,AttendancePane,FinalPane,RemindersPane,NoteRow}.tsx`, `lib/{weeklyReport,homeInsights,copy}.ts`. Silinir: `lib/semester.ts`.

**Sağladığı:**

```ts
// hooks/useTermData.ts — sonuçları useMemo ile sabitler
export function useSchedule(): ScheduleItem[]       // etkin dönem
export function useTermCourses(termId?: number): Course[]   // verilmezse etkin dönem
export function useActiveTerm(): Term
```

Ders sayfasının adresi `/course?id=<courseId>` olur. Sekmelere gönderilen `ders` parametresi ad yerine numaradır.

- [ ] **Adım 1: Ana sayfa ve Program.** `schedule` yerine `useSchedule()`. Ana sayfada yaklaşanlar bütün dönemlerden gelir (bugünkü süzgeç aynı). Ders düğmesi: bugün yazılmışsa "Yazıldı. {absenceStatus}", hak girilmemişse "Yazıldı", yoksa "Devamsızlık ekle". Programda "Sil" yalnızca o saati siler; soru "Bu ders saati silinsin mi?" olur.
- [ ] **Adım 2: Notlar.** Liste `visibleNotes(...)`, sıralama bugünkü gibi (önce sabitlenenler, sonra yeniden eskiye). Ders süzgeci etkin dönemde notu olan dersleri gösterir, arama doluyken gizlenir. `NoteRow`, `showCourse` yerine `course?: string` alır; değeri `courseLabel(...)`.
- [ ] **Adım 3: `GradesPane`.** Notu olan dersler bugünkü cetvelde. Notu olmayanlar cetvelin altında "Notu girilmedi" başlığıyla, soluk. Satır açılınca harfler, "Düzenle", "Dersi aç" ve notu varsa "Notu sil" (`letter` ve `score100` boşalır, ders kalır). AKTS'si olmayan derste harfe dokununca `CourseSheet` o harfle açılır. Hiç not yoksa rakam ve işaret yerine "Harf notlarını girince dönem ortalaman burada görünür." Dönemin adı dokunulabilir, `/terms` açar. Dönemde ders yoksa boş ekran: "Bu dönemde ders yok", düğme "Ders ekle".
- [ ] **Adım 4: `FinalPane`.** Etkin dönemin hesapları; değerler `planResult`'tan. `null` dönen hesap sona konur, ayrıntısı "Finale yüzde kalmıyor". Seçim `courseId` ile.
- [ ] **Adım 5: `AttendancePane`.** Hakkı girilen dersler bugünkü gibi; sağdaki yazı `absenceStatus`, dolunca ve aşılınca `c.danger`. Hakkı girilmeyenler altta "Takip edilmiyor" başlığıyla soluk; varsa "{n} devamsızlık" yazar, dokununca `AttendanceSheet` açılır. "Sil" yerine "Takibi bırak": `absenceLimit` boşalır, yazılan günler silinmez. "Devamsızlık ekle" hak dolunca da açık kalır.
- [ ] **Adım 6: `RemindersPane`.** Liste `visibleReminders(...)` üzerinden süzülür.
- [ ] **Adım 7: Ders sayfası.** Ders bulunamazsa bugünkü boş ekran. Arşivdeki derste adın altında dönemi yazar, program saatine dokunulmaz. Bağlı eski ders varsa "{dönem} dersinin tekrarı" satırı. Eklenecek düğmeler: "Dersi düzenle" (`CourseSheet`) ve "Dersi sil". Silme sorusu: başlık "Ders silinsin mi?", metin `describeContents` doluysa "{ad} ile birlikte {içerik} de silinecek. Geri alınamaz.", boşsa "{ad}". Silinince geri dönülür.
- [ ] **Adım 8: Haftalık rapor.** `buildWeeklyReport`, `activeSemester` yerine `termName`, etkin dönemin dersleri ve `useSchedule()` alır; devamsızlık uyarısı `absences` sayısı ve `absenceLimit` ile. `lib/copy.ts` içinden yalnızca kullanılan `weeklySummaryLine` kalır.
- [ ] **Adım 9:** `npm test` geçer. `npx tsc --noEmit` yalnızca `app/settings.tsx` ve henüz olmayan `/terms` adresi için hata verebilir. `grep -rn "courseCatalog\|courseColor\|lib/semester\|activeSemester" app components hooks lib store` yalnızca `app/settings.tsx` göstermeli.
- [ ] **Adım 10:** Commit: `"Ekranları etkin döneme bağla"`

---

### Görev 9: Dönemler ve arşiv ekranı

**Dosyalar:** Yeni `app/terms.tsx`, `components/forms/TermSheet.tsx`. Değişir: `app/settings.tsx`, `app/_layout.tsx`.

**Sağladığı:** `TermSheet({ sheet }: { sheet: SheetHandle<TermDraft> })`, `type TermDraft = { mode: 'start' | 'past' | 'edit'; item?: Term }`.

- [ ] **Adım 1: `app/terms.tsx`.** `Page` ve `PageHeader title="Dönemler"`. `LineBoard`: üstte etkin dönem, işaret onda; altında "Arşiv" başlığı ve diğer dönemler, yeniden eskiye. Ayrıntı satırı: "Ortalama 3.12, 7 ders, 30 AKTS"; ortalama yoksa "7 ders"; tarih varsa altına "08.02.2027 – 28.05.2027". Arşiv boşsa: "Yeni dönem başlatınca eskisi buraya kaydedilir."
- [ ] **Adım 2: Açılan satır.** Dönemin dersleri harf notuyla; dokununca ders sayfası. Etkin dönemde "Düzenle". Arşivde "Etkin yap", "Ders ekle" (`CourseSheet`, `termId` ile), "Düzenle", "Sil". "Etkin yap" sorusu: "{ad} etkin olsun mu?", "Ana sayfa ve program bu dönemi gösterir, {şu anki dönem} arşive kaydedilir." Silme sorusu: "Dönem silinsin mi?", "{ad} ile birlikte {n} ders ve {içerik} silinecek. Geri alınamaz."; ders yoksa yalnızca "{ad}".
- [ ] **Adım 3: Sayfanın altı.** Dolu düğme "Yeni dönem başlat", altında sade "Geçmiş dönem ekle".
- [ ] **Adım 4: `TermSheet`.** Alanlar "Dönemin adı", "Başlangıç (isteğe bağlı)", "Bitiş (isteğe bağlı)"; tarih örneği "08.02.2027". `start` kipinde ad `nextTermName(etkin, now)` ile dolu gelir ve altında şu özet durur: "{etkin} arşive kaydedilir: {n} ders, {n} not. Ders bildirimleri kapanır.", yaklaşan sınav ya da ödev varsa "Yaklaşan {n} sınav ve ödevin hatırlatması kalır." Düğme "Dönemi başlat", bitince "{eski ad} arşive kaydedildi" bildirimi. Uyarılar: ad boşsa "Dönemin adı boş"; tarih okunamazsa "Tarih anlaşılmadı", "Günü 08.02.2027 biçiminde yaz."; bitiş başlangıçtan önceyse "Tarihler uyuşmuyor"; `'duplicate'` ise "Bu adda bir dönem var".
- [ ] **Adım 5: Ayarlar.** "Dönem" satırı `/terms` açar, ayrıntısı etkin dönemin adı. `SemesterForm` ve sayfası silinir. `app/_layout.tsx` içine `terms` için `course` ile aynı `Stack.Screen` ayarı eklenir.
- [ ] **Adım 6:** `npx tsc --noEmit` ve `npm test` hatasız.
- [ ] **Adım 7:** Commit: `"Dönemler ve arşiv ekranını ekle"`

---

### Görev 10: Emülatörde deneme ve belgeler

- [ ] **Adım 1:** Emülatörde eski verinin üstüne kur ve aç. Uygulama hata vermeden boş bir dönemle açılmalı, profil durmalı. Sonra eski sürümden kalan bildirimler için `adb shell pm clear com.uniman.app` ile temizle.
- [ ] **Adım 2:** Baştan sona dene ve her satırı ekran görüntüsüyle doğrula:
  1. İki ders, bir not, bir sınav ve bir devamsızlık ekle; ders AGNO ve Devamsızlık'ta soluk görünür.
  2. Ders sayfasından adını değiştir; Program, Notlar ve AGNO yeni adı gösterir.
  3. Yeni dönem başlat; Ana sayfa ve Program boş, sınav hâlâ görünür, eski dönem arşivdedir.
  4. Aynı adda ders ekle; tekrar sorusu gelir.
  5. Arşivdeki derse harf notu gir; arşivdeki ortalama değişir.
  6. Eski dönemi etkin yap; program geri gelir.
  7. Yedek al, uygulamayı temizle, yedeği yükle; her şey aynı.
  8. Koyu temada ve "hareketi azalt" açıkken Dönemler ekranı düzgün görünür.
- [ ] **Adım 3:** `README.md` ve `README.en.md`: "Ortak ders adları", "Ayarlar", "Yedek" ve AGNO satırları yeni davranışa göre yazılır; dönemler ve arşiv eklenir. `docs/yol-haritasi.md` içinde biten maddeler işaretlenir. `docs/ders-ve-donem-yapisi.md` durumu "uygulandı" olur.
- [ ] **Adım 4:** Commit: `"Dönem ve arşivi belgelere ekle"`. `main` ile birleştirme ve GitHub'a gönderme Kerem'in onayıyla yapılır.
