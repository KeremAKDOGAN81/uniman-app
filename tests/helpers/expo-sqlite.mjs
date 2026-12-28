import { DatabaseSync } from 'node:sqlite';

// Telefonda bağ denetimi kapalı başlar, Node'da açık; açan satır kaybolursa testler fark etsin.
const open = () => new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });

let connection = open();
export function resetDatabase() {
  connection = open();
}
export function rawExec(sql) {
  connection.exec(sql);
}

export const rawAll = (sql) => connection.prepare(sql).all();

const bind = (params) => params.map((value) => (value === undefined ? null : value));

const database = {
  async execAsync(sql) {
    connection.exec(sql);
  },
  async getAllAsync(sql, ...params) {
    return connection.prepare(sql).all(...bind(params));
  },
  async getFirstAsync(sql, ...params) {
    return connection.prepare(sql).get(...bind(params)) ?? null;
  },
  async runAsync(sql, ...params) {
    const result = connection.prepare(sql).run(...bind(params));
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
