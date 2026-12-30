import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

// Telefonda bağ denetimi kapalı başlar, Node'da açık; açan satır kaybolursa testler fark etsin.
const open = () => new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });

let connection = open();
export function resetDatabase() {
  connection = open();
  for (const name of copyNames()) rmSync(copyPath(name));
  openCopies.clear();
  full = false;
  down = false;
}
export function rawExec(sql) {
  connection.exec(sql);
}

export const rawAll = (sql) => connection.prepare(sql).all();

/** Koşula uyan kayıt yazılamaz; dönen işlev engeli kaldırır. */
export function blockWrite(when, table, condition = '1') {
  rawExec(`CREATE TRIGGER engel BEFORE ${when} ON ${table} WHEN ${condition} BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END;`);
  return () => rawExec('DROP TRIGGER engel');
}

let down = false;
/** Kayıtlar okunamaz ve yazılamaz; `false` ile düzelir. */
export function setDatabaseDown(value) {
  down = value;
}
const live = () => {
  if (down) throw new Error('database or disk is full');
  return connection;
};

const bind = (params) => params.map((value) => (value === undefined ? null : value));

const database = {
  async execAsync(sql) {
    live().exec(sql);
  },
  async getAllAsync(sql, ...params) {
    return live().prepare(sql).all(...bind(params));
  },
  async getFirstAsync(sql, ...params) {
    return live().prepare(sql).get(...bind(params)) ?? null;
  },
  async runAsync(sql, ...params) {
    const result = live().prepare(sql).run(...bind(params));
    return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
  },
  // expo-sqlite 57 SQLiteDatabase.js ile aynı akış
  async withTransactionAsync(task) {
    try {
      await this.execAsync('BEGIN');
      await task();
      await this.execAsync('COMMIT');
    } catch (error) {
      await this.execAsync('ROLLBACK');
      throw error;
    }
  },
};
export const openDatabaseSync = () => database;

/** Uygulamanın ana dosyasının yanında açtığı veritabanları burada gerçek dosyalardır. */
const folder = mkdtempSync(join(tmpdir(), 'uniman-veritabani-'));
process.on('exit', () => rmSync(folder, { recursive: true }));
const copyPath = (name) => join(folder, name);
/** Telefondaki gibi, başında "file://" olmayan yol. */
export const defaultDatabaseDirectory = pathToFileURL(folder).pathname;
/** Kapatılmamış olanlar. */
export const openCopies = new Set();
let full = false;
/** Telefonda yer kalmadı. */
export function fillStorage() {
  full = true;
}
export async function openDatabaseAsync(name) {
  writeFileSync(copyPath(name), '', { flag: 'a' });
  openCopies.add(name);
  return { name, closeAsync: async () => void openCopies.delete(name) };
}
export async function backupDatabaseAsync({ sourceDatabase, destDatabase }) {
  if (sourceDatabase !== database || !openCopies.has(destDatabase.name)) throw new Error('Veritabanı açık değil');
  if (full) throw new Error('Yer kalmadı');
  await backup(connection, copyPath(destDatabase.name));
}
export async function deleteDatabaseAsync(name) {
  if (openCopies.has(name)) throw new Error('Veritabanı açık');
  if (busy) throw new Error('Veritabanı silinemedi');
  rmSync(copyPath(name));
}
let busy = false;
/** Dosya silinemez; `false` ile düzelir. */
export function setCopiesBusy(value) {
  busy = value;
}
export const copyNames = () => readdirSync(folder);
export function rawAllInCopy(name, sql) {
  const copy = new DatabaseSync(copyPath(name), { readOnly: true });
  try {
    return copy.prepare(sql).all();
  } finally {
    copy.close();
  }
}
