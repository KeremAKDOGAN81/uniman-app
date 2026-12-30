import { mock } from 'node:test';

import { stringifyBackup } from '@/lib/backup';
import { openBackupFile, writeBackupFile } from '@/lib/backupFile';
import { chosenCourse } from '@/lib/courseChoice';
import { useAppStore } from '@/store/useAppStore';
import { File, Paths, resetFiles } from './expo-file-system.mjs';
import { resetNotifications } from './expo-notifications.mjs';
import { resetDatabase } from './expo-sqlite.mjs';

const initialState = useAppStore.getState();

export const app = () => useAppStore.getState();

/** Uygulamayı kapatıp açar: bellek sıfırlanır, telefondaki veri kalır. */
export async function restart() {
  useAppStore.setState(initialState, true);
  await app().hydrate();
}

/** Boş bir telefona yeni kurulum. */
export async function newPhone() {
  resetDatabase();
  resetFiles();
  resetNotifications();
  await restart();
}

export function setNow(localTime) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: new Date(localTime) });
}

/** Etkin dönemde dersi (yoksa açarak) programa ekler. */
export function addClass(weekday, name, startTime, endTime, extra = {}) {
  return app().addScheduleItems(name, [{ weekday, startTime, endTime, room: '', remindMinutes: 0, ...extra }]);
}

/** Etkin dönemde bu addaki ders; yoksa açılır. */
export async function openCourse(name) {
  await app().addCourse(app().activeTermId, name);
  return chosenCourse({ courseId: null, name });
}

export function exportBackup() {
  return stringifyBackup(app());
}

/** Fotoğraflı yedek dosyasının baytları ve okunamayan fotoğraf sayısı. */
export async function exportBackupFile() {
  const file = new File(Paths.cache, 'alinan-yedek');
  const missing = await writeBackupFile(file);
  return { bytes: await file.bytes(), missing };
}

/** Başka telefondan gelen yedek dosyasını seçer ve yükler. */
export async function restoreFile(bytes, beforeConfirm = () => {}) {
  const file = new File(Paths.cache, 'gelen-yedek');
  file.writeSync(bytes);
  const load = openBackupFile(file);
  beforeConfirm();
  await load();
}
