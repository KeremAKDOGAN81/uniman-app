import { mock } from 'node:test';

import { stringifyBackup } from '@/lib/backup';
import { useAppStore } from '@/store/useAppStore';
import { resetFiles } from './expo-file-system.mjs';
import { scheduled, setPermission } from './expo-notifications.mjs';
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
  scheduled.clear();
  setPermission('granted');
  await restart();
}

export function setNow(localTime) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: new Date(localTime) });
}

/** Etkin dönemde dersi (yoksa açarak) programa ekler. */
export async function addClass(weekday, name, startTime, endTime, extra = {}) {
  const course = await app().ensureCourse(name);
  return app().addScheduleItem({ courseId: course.id, weekday, startTime, endTime, room: '', remindHours: 0, ...extra });
}

export function exportBackup(notes = app().notes) {
  const { theme, profile, activeSemester, morningSummaryEnabled, letterScale } = app();
  const { courses, schedule, reminders, examTargets, attendance } = app();
  return stringifyBackup({
    theme, profile, activeSemester, morningSummaryEnabled, letterScale,
    courses, schedule, reminders, examTargets, attendance, notes,
  });
}
