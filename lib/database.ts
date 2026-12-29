import * as SQLite from 'expo-sqlite';

import { readCalc, type CalcSettings } from '@/lib/calcSettings';
import { isLetterGrade, isLetterScaleId, type LetterScaleId } from '@/lib/gpa';
import { fromStoredImage, toStoredImage } from '@/lib/noteImages';
import { migrate } from '@/lib/schema';
import {
  isThemeChoice,
  WEEKDAYS,
  type AppData,
  type BackupPlan,
  type ExamExtra,
  type ThemeChoice,
  type UnsavedNote,
  type UserProfile,
  type Weekday,
} from '@/lib/types';

type Value = string | number | null;

/** Bir alanın sütunu ve gerekiyorsa yazarken ve okurken çevrilişi. */
type Field = {
  column: string;
  write?: (value: any) => Value;
  read?: (value: any) => unknown;
};
type Table<Row> = {
  name: string;
  key: keyof Row & string;
  order: string;
  fields: { [K in keyof Row]-?: Field };
};

const flag = (column: string): Field => ({ column, write: (value) => (value ? 1 : 0), read: Boolean });

const TABLES: { [K in keyof AppData]: Table<AppData[K][number]> } = {
  terms: {
    name: 'terms',
    key: 'id',
    order: 'position DESC, id DESC',
    fields: {
      id: { column: 'id' },
      name: { column: 'name' },
      position: { column: 'position' },
      startsOn: { column: 'starts_on' },
      endsOn: { column: 'ends_on' },
    },
  },
  holidays: {
    name: 'holidays',
    key: 'id',
    order: 'starts_on, id',
    fields: {
      id: { column: 'id' },
      name: { column: 'name' },
      startsOn: { column: 'starts_on' },
      endsOn: { column: 'ends_on' },
    },
  },
  courses: {
    name: 'courses',
    key: 'id',
    order: 'id DESC',
    fields: {
      id: { column: 'id' },
      termId: { column: 'term_id' },
      name: { column: 'name' },
      credits: { column: 'credits' },
      letter: { column: 'letter', read: (value) => (value && isLetterGrade(value) ? value : null) },
      score100: { column: 'score100' },
      absenceLimit: { column: 'absence_limit' },
      repeatsId: { column: 'repeats_id' },
    },
  },
  slots: {
    name: 'class_slots',
    key: 'id',
    order: 'start_time, id',
    fields: {
      id: { column: 'id' },
      courseId: { column: 'course_id' },
      weekday: {
        column: 'weekday',
        // Tanınmayan gün 0 olur, tablo kabul etmez.
        write: (value: Weekday) => WEEKDAYS.indexOf(value) + 1,
        read: (value: number) => WEEKDAYS[value - 1],
      },
      startTime: { column: 'start_time' },
      endTime: { column: 'end_time' },
      room: { column: 'room' },
      remindMinutes: { column: 'remind_minutes' },
    },
  },
  absences: {
    name: 'absences',
    key: 'id',
    order: 'missed_on IS NULL, missed_on DESC, id DESC',
    fields: {
      id: { column: 'id' },
      courseId: { column: 'course_id' },
      missedOn: { column: 'missed_on' },
    },
  },
  finalPlans: {
    name: 'final_plans',
    key: 'courseId',
    order: 'course_id DESC',
    fields: {
      courseId: { column: 'course_id' },
      passing: { column: 'passing' },
      midtermScore: { column: 'midterm_score' },
      midtermWeight: { column: 'midterm_weight' },
      extras: {
        column: 'extras_json',
        write: (value: ExamExtra[]) => JSON.stringify(value),
        read: (value: string) => JSON.parse(value) as ExamExtra[],
      },
    },
  },
  reminders: {
    name: 'tasks',
    key: 'id',
    order: 'due_at, id',
    fields: {
      id: { column: 'id' },
      courseId: { column: 'course_id' },
      title: { column: 'title' },
      kind: { column: 'kind' },
      dueAt: { column: 'due_at' },
      leadHours: { column: 'lead_hours' },
      done: flag('done'),
    },
  },
  notes: {
    name: 'notes',
    key: 'id',
    order: 'pinned DESC, id DESC',
    fields: {
      id: { column: 'id' },
      courseId: { column: 'course_id' },
      title: { column: 'title' },
      body: { column: 'body' },
      createdAt: { column: 'created_at' },
      pinned: flag('pinned'),
      imageUri: { column: 'image_uri', write: toStoredImage, read: fromStoredImage },
    },
  },
};

type Row<K extends keyof AppData> = AppData[K][number];
export type NewRow<K extends keyof AppData> = Omit<Row<K>, 'id'> & { id?: number };

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  db ??= SQLite.openDatabaseSync('uniman.db');
  return db;
}

export async function initDb(): Promise<void> {
  await migrate(getDb());
}

/** Biri başarısız olursa içindeki hiçbir değişiklik kalmaz. */
export async function withTransaction(task: () => Promise<void>): Promise<void> {
  await getDb().withTransactionAsync(task);
}

async function readTable<K extends keyof AppData>(table: K): Promise<AppData[K]> {
  const { name, order } = TABLES[table];
  const fields = Object.entries<Field>(TABLES[table].fields);
  const rows = await getDb().getAllAsync<Record<string, Value>>(`SELECT * FROM ${name} ORDER BY ${order}`);
  return rows.map((row) =>
    Object.fromEntries(
      fields.map(([field, { column, read }]) => [field, read ? read(row[column]) : row[column]])
    )
  ) as unknown as AppData[K];
}

export async function readData(): Promise<AppData> {
  const [terms, holidays, courses, slots, absences, finalPlans, reminders, notes] = await Promise.all([
    readTable('terms'),
    readTable('holidays'),
    readTable('courses'),
    readTable('slots'),
    readTable('absences'),
    readTable('finalPlans'),
    readTable('reminders'),
    readTable('notes'),
  ]);
  return { terms, holidays, courses, slots, absences, finalPlans, reminders, notes };
}

/** Verilen alanların sütunları ve yazılacak değerleri; tabloda karşılığı olmayan alan atlanır. */
function toColumns(table: keyof AppData, row: object): { columns: string[]; values: Value[] } {
  const fields = Object.entries<Field>(TABLES[table].fields).filter(([field]) => field in row);
  return {
    columns: fields.map(([, { column }]) => column),
    values: fields.map(([field, { write }]) => {
      const value = (row as Record<string, unknown>)[field];
      return write ? write(value) : ((value ?? null) as Value);
    }),
  };
}

/** Yeni satırın numarasını döndürür; `id` verilirse onu kullanır. */
export async function insertRow<K extends keyof AppData>(table: K, row: NewRow<K>): Promise<number> {
  const { columns, values } = toColumns(table, row);
  const result = await getDb().runAsync(
    `INSERT INTO ${TABLES[table].name} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    ...values
  );
  return result.lastInsertRowId;
}

/** `key`: kaydın numarası; final hesabında dersin numarası. */
export async function updateRow<K extends keyof AppData>(
  table: K,
  key: number,
  patch: Partial<Row<K>>
): Promise<void> {
  const { columns, values } = toColumns(table, patch);
  if (columns.length === 0) return;
  await getDb().runAsync(
    `UPDATE ${TABLES[table].name} SET ${columns.map((column) => `${column} = ?`).join(', ')} WHERE ${keyColumn(table)} = ?`,
    ...values,
    key
  );
}

export async function deleteRow(table: keyof AppData, key: number): Promise<void> {
  await getDb().runAsync(`DELETE FROM ${TABLES[table].name} WHERE ${keyColumn(table)} = ?`, key);
}

function keyColumn(table: keyof AppData): string {
  const { key, fields } = TABLES[table] as Table<Record<string, unknown>>;
  return fields[key].column;
}

/**
 * Bütün kayıtların yerine verilenleri, kendi numaralarıyla yazar; ayarlara dokunmaz.
 * `withTransaction` içinde çağrılır: olmayan bir derse bağlı kayıt varsa işlem en sonda geri alınır.
 */
export async function replaceData(data: AppData): Promise<void> {
  // Tekrar alınan ders, henüz eklenmemiş eski derse bağlı olabilir; bağlantılar en sonda denetlenir.
  await getDb().execAsync('PRAGMA defer_foreign_keys = ON');
  const tables = Object.keys(TABLES) as (keyof AppData)[];
  for (const table of tables) await getDb().execAsync(`DELETE FROM ${TABLES[table].name}`);
  for (const table of tables) {
    for (const row of data[table]) await insertRow(table, row);
  }
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await getDb().getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await getDb().runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export async function getActiveTermId(): Promise<number | null> {
  const id = Number(await getSetting('active_term_id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function setActiveTermId(id: number): Promise<void> {
  await setSetting('active_term_id', String(id));
}

export async function getMorningSummaryEnabled(): Promise<boolean> {
  return (await getSetting('morning_summary')) !== '0';
}

export async function setMorningSummaryEnabled(enabled: boolean): Promise<void> {
  await setSetting('morning_summary', enabled ? '1' : '0');
}

/** Tam saat izni soruldu mu; telefona özgüdür, yedeğe girmez. `short`: bir saatten kısa hatırlatmada. */
export async function getExactTimeAsked(short: boolean): Promise<boolean> {
  return (await getSetting(short ? 'exact_time_asked_short' : 'exact_time_asked')) === '1';
}

export async function setExactTimeAsked(short: boolean): Promise<void> {
  if (short) await setSetting('exact_time_asked_short', '1');
  await setSetting('exact_time_asked', '1');
}

export async function getLetterScale(): Promise<LetterScaleId> {
  const value = await getSetting('letter_scale');
  return value && isLetterScaleId(value) ? value : 'yok';
}

export async function setLetterScale(value: LetterScaleId): Promise<void> {
  await setSetting('letter_scale', value);
}

export async function getCalc(): Promise<CalcSettings> {
  const raw = await getSetting('calc');
  return readCalc(raw ? JSON.parse(raw) : null);
}

export async function setCalc(calc: CalcSettings): Promise<void> {
  await setSetting('calc', JSON.stringify(calc));
}

export async function getThemeSetting(): Promise<ThemeChoice> {
  const value = await getSetting('theme');
  return isThemeChoice(value) ? value : 'system';
}

export async function getOnboardingDone(): Promise<boolean> {
  return (await getSetting('onboarding_done')) === '1';
}

export async function setOnboardingDone(done: boolean): Promise<void> {
  await setSetting('onboarding_done', done ? '1' : '0');
}

export async function getIntroDone(): Promise<boolean> {
  return (await getSetting('intro_done')) === '1';
}

export async function setIntroDone(done: boolean): Promise<void> {
  await setSetting('intro_done', done ? '1' : '0');
}

/** Okunamazsa boş döner; yarım not yüzünden öteki kayıtlar açılmaz kalmasın. */
export async function getUnsavedNotes(): Promise<UnsavedNote[]> {
  const raw = await getSetting('unsaved_notes');
  try {
    const notes = JSON.parse(raw ?? '[]') as UnsavedNote[];
    return notes.map((note) => ({ ...note, imageUri: fromStoredImage(note.imageUri) }));
  } catch (error) {
    console.warn('Yarım kalan notlar okunamadı', error);
    return [];
  }
}

export async function setUnsavedNotes(notes: UnsavedNote[]): Promise<void> {
  const stored = notes.map((note) => ({ ...note, imageUri: toStoredImage(note.imageUri) }));
  await setSetting('unsaved_notes', JSON.stringify(stored));
}

export async function getBackupPlan(): Promise<BackupPlan | null> {
  const raw = await getSetting('backup_plan');
  return raw ? (JSON.parse(raw) as BackupPlan) : null;
}

export async function setBackupPlan(plan: BackupPlan): Promise<void> {
  await setSetting('backup_plan', JSON.stringify(plan));
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const raw = await getSetting('profile');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      firstName: typeof parsed.firstName === 'string' ? parsed.firstName : '',
      lastName: typeof parsed.lastName === 'string' ? parsed.lastName : '',
      department: typeof parsed.department === 'string' ? parsed.department : '',
      university: typeof parsed.university === 'string' ? parsed.university : '',
      year: typeof parsed.year === 'string' ? parsed.year : '',
    };
  } catch {
    return null;
  }
}

export async function setUserProfile(profile: UserProfile): Promise<void> {
  await setSetting('profile', JSON.stringify(profile));
}
