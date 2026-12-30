import { File } from 'expo-file-system';
import {
  backupDatabaseAsync,
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import { withoutTimeZone } from '@/lib/dates';

/** Tablolar değişince bir artar; `migrate` içine o sürümün adımı eklenir. */
export const SCHEMA_VERSION = 5;

/** Yayından önceki deneme sürümünün tabloları. Korunacak veri olmadığı için taşınmaz. */
const TRIAL_TABLES = ['courses', 'schedule', 'reminders', 'exam_targets', 'attendance', 'notes'];

const VERSION_1 = `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  DELETE FROM settings WHERE key = 'active_semester';

  CREATE TABLE terms (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    starts_on TEXT,
    ends_on TEXT
  );
  CREATE TABLE courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    credits REAL,
    letter TEXT,
    score100 REAL,
    absence_limit INTEGER,
    repeats_id INTEGER REFERENCES courses(id) ON DELETE SET NULL
  );
  CREATE TABLE class_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    room TEXT NOT NULL DEFAULT '',
    remind_hours INTEGER NOT NULL DEFAULT 0,
    notification_id TEXT
  );
  CREATE TABLE absences (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    missed_on TEXT,
    UNIQUE (course_id, missed_on)
  );
  CREATE TABLE final_plans (
    course_id INTEGER PRIMARY KEY NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    passing REAL NOT NULL,
    midterm_score REAL NOT NULL,
    midterm_weight REAL NOT NULL,
    extras_json TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    kind TEXT NOT NULL,
    due_at TEXT NOT NULL,
    lead_hours INTEGER NOT NULL DEFAULT 0,
    done INTEGER NOT NULL DEFAULT 0,
    notification_id TEXT
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    image_uri TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX courses_term ON courses(term_id);
  CREATE INDEX class_slots_course ON class_slots(course_id);
  CREATE INDEX absences_course ON absences(course_id);
  CREATE INDEX tasks_course ON tasks(course_id);
  CREATE INDEX notes_course ON notes(course_id);
`;

/** Bildirimler kayıtlardan hesaplanıyor, telefondaki numaralarını saklamak gerekmiyor. */
const VERSION_2 = `
  ALTER TABLE class_slots DROP COLUMN notification_id;
  ALTER TABLE tasks DROP COLUMN notification_id;
`;

const VERSION_3 = `
  CREATE TABLE holidays (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    name TEXT NOT NULL,
    starts_on TEXT NOT NULL,
    ends_on TEXT NOT NULL
  );
`;

/** Sürüm 4. Sınav ve ödevin zamanı UTC anıydı, ülke değişince saati kayıyordu. */
async function dropDueTimeZones(database: SQLiteDatabase): Promise<void> {
  const tasks = await database.getAllAsync<{ id: number; due_at: string }>('SELECT id, due_at FROM tasks');
  for (const { id, due_at } of tasks) {
    await database.runAsync('UPDATE tasks SET due_at = ? WHERE id = ?', withoutTimeZone(due_at), id);
  }
}

/** Ders hatırlatması saatle yazılıyordu; bir saatten kısa süre seçilemiyordu. */
const VERSION_5 = `
  ALTER TABLE class_slots RENAME COLUMN remind_hours TO remind_minutes;
  UPDATE class_slots SET remind_minutes = remind_minutes * 60;
`;

/** Son güncellemeden önceki kayıtlar. Güncelleme bir kaydı bozarsa sonraki sürüm buradan geri alabilir. */
const PREVIOUS_DATABASE = 'uniman-onceki.db';
/** Kopyanın alındığı an; ayarlarda durur, yedeğe girmez. */
const PREVIOUS_AT = 'previous_database_at';
const KEEP_PREVIOUS = 30 * 24 * 60 * 60 * 1000;

/**
 * Tablolar güncellenmeden önceki hali ayrı dosyaya kopyalar; eski kopyanın yerine geçer.
 * Dosya kopyalanmaz: WAL kipinde son yazılanlar henüz ana dosyada olmayabilir.
 */
async function keepPrevious(database: SQLiteDatabase): Promise<void> {
  try {
    const copy = await openDatabaseAsync(PREVIOUS_DATABASE);
    try {
      await backupDatabaseAsync({ sourceDatabase: database, destDatabase: copy });
    } finally {
      await copy.closeAsync();
    }
    await database.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', PREVIOUS_AT, String(Date.now()));
  } catch (error) {
    // Güncelleme yarıda kalırsa kendini geri alıyor; kopya yok diye uygulama açılmaz kalmamalı.
    console.warn('Güncellemeden önceki kopya alınamadı', error);
  }
}

/** Süresi dolan kopyayı siler; silinemezse sonraki açılışta yeniden denenir. */
async function dropPrevious(database: SQLiteDatabase): Promise<void> {
  const row = await database.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', PREVIOUS_AT);
  if (!row || Date.now() - Number(row.value) < KEEP_PREVIOUS) return;
  try {
    await deleteDatabaseAsync(PREVIOUS_DATABASE).catch((error) => {
      // Dosya yoksa önceki açılış silmiş, alttaki satıra gelemeden kapanmıştır.
      if (new File(`file://${defaultDatabaseDirectory}`, PREVIOUS_DATABASE).exists) throw error;
    });
    await database.runAsync('DELETE FROM settings WHERE key = ?', PREVIOUS_AT);
  } catch (error) {
    console.warn('Güncellemeden önceki kopya silinemedi', error);
  }
}

export async function migrate(database: SQLiteDatabase): Promise<void> {
  // İkisi de işlem (transaction) içinde etkisizdir, bu yüzden en başta çalışır.
  await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) {
    await dropPrevious(database);
    return;
  }
  if (version > 0) await keepPrevious(database);

  await database.withTransactionAsync(async () => {
    if (version < 1) {
      for (const table of TRIAL_TABLES) {
        await database.execAsync(`DROP TABLE IF EXISTS ${table}`);
      }
      await database.execAsync(VERSION_1);
    }
    if (version < 2) await database.execAsync(VERSION_2);
    if (version < 3) await database.execAsync(VERSION_3);
    if (version < 4) await dropDueTimeZones(database);
    if (version < 5) await database.execAsync(VERSION_5);
    await database.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
