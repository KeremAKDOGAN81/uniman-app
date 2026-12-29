import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';

// Telefonda bağ denetimi kapalı başlar, Node'da açık; açan satır kaybolursa testler fark etsin.
const open = () => new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });

let connection = open();
export function resetDatabase() {
  connection = open();
  copies.clear();
  openCopies.clear();
  full = false;
  down = false;
}
export function rawExec(sql) {
  connection.exec(sql);
}

export const rawAll = (sql) => connection.prepare(sql).all();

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

/** Uygulamanın ana dosyasının yanında açtığı veritabanları: ad → dosya. */
const copies = new Map();
/** Kapatılmamış olanlar. */
export const openCopies = new Set();
let full = false;
/** Telefonda yer kalmadı. */
export function fillStorage() {
  full = true;
}
export async function openDatabaseAsync(name) {
  if (!copies.has(name)) copies.set(name, join(mkdtempSync(join(tmpdir(), 'uniman-kopya-')), name));
  openCopies.add(name);
  return { name, closeAsync: async () => void openCopies.delete(name) };
}
export async function backupDatabaseAsync({ sourceDatabase, destDatabase }) {
  if (sourceDatabase !== database || !openCopies.has(destDatabase.name)) throw new Error('Veritabanı açık değil');
  if (full) throw new Error('Yer kalmadı');
  await backup(connection, copies.get(destDatabase.name));
}
export async function deleteDatabaseAsync(name) {
  if (openCopies.has(name)) throw new Error('Veritabanı açık');
  if (busy || !copies.delete(name)) throw new Error('Veritabanı silinemedi');
}
let busy = false;
/** Dosya silinemez; `false` ile düzelir. */
export function setCopiesBusy(value) {
  busy = value;
}
export const copyNames = () => [...copies.keys()];
export function rawAllInCopy(name, sql) {
  const copy = new DatabaseSync(copies.get(name), { readOnly: true });
  try {
    return copy.prepare(sql).all();
  } finally {
    copy.close();
  }
}
