# Development notes

[Türkçe](gelistirme.md)

**Package:** `com.uniman.app` · **Version:** 1.2.0

## Run locally

Requires JDK 17, Android SDK, and a device or emulator.

**First install / after adding native modules:**

```bash
npm install
npx expo run:android
```

**Daily JS development** (dev client already on device/emulator):

```bash
npm start
```

Reload: Metro terminal `r`, or emulator **Ctrl+M → Reload**.

**Tests:**

```bash
npm test
npx tsc --noEmit
```

In a fresh clone, `tsc` may report errors for styles such as `transitionProperty`. Run `npx expo customize tsconfig.json` first: it creates the missing `expo-env.d.ts`. `npm start` creates it too.

## Sideload APK (Android)

```bash
npx eas-cli build --platform android --profile preview
```

Download the APK from the Expo build page, install on the phone (allow unknown sources).

## Screens

| Tab | What it does |
|-----|----------------|
| **Home** | Greeting, current/next class, today’s timetable rows. On days without classes, the next exam and the time left. |
| **Schedule** | Day / week view (Mon–Sun), room, class reminders, share week as text. A course can be added to several days at once, and two classes may share the same hour. |
| **Calc** | **Final:** required score from midterm + weighted activities. **Average:** all courses of the active term and the term GPA (4.00 / 100), with the overall GPA and your target below; ungraded courses don't count. |
| **Notes** | Notes of the active term: course picker, markdown preview, optional photo (stored at up to 2000 pixels on the long side; long screenshots and PNGs are kept as they are), pin. Search covers every term. If the app closes before saving, the form reopens where you left off. |
| **Track** | Exam/homework reminders (with optional early alert) and attendance limits, worked out from weeks, weekly hours and the attendance rule, or typed by hand. |

### Extra routes

| Screen | What it does |
|--------|----------------|
| **First launch** | Short intro, then profile. The app unlocks after the profile is saved. |
| **Course page** | Everything about one course, with its actions: note, absence, reminder, letter grade, final target, edit, delete. Rename the course here and the new name shows everywhere. |
| **Terms** | Active term and archive: start a new term, add a past one, reactivate an archived one, edit, delete. Opens from Settings and from the term name in Calc. |
| **Overall average** | GPA across all terms, your average from before the app, your target, and which grade counts for a repeated course. Opens from Calc. |
| **Holidays** | Turkish public holidays for the next year plus the ones you add. No class reminders on holidays or outside the term dates. Opens from Settings. |
| **Settings** | Profile, terms, holidays, letter scale (YÖK-typical, strict, lenient or your own limits), theme, notifications, morning summary, backup. |

## Courses and terms

Each course is a single record that belongs to a term. Class times, notes, absences, exams, homework and the final target link to that record; nothing is matched by name. When you add something, pick a course from the list or type a name, and it is created if the active term doesn't have it.

There is always exactly one active term; the rest are in the archive. Archived courses send no weekly class reminders, but upcoming exams and homework still do. Rules and tables are in [ders-ve-donem-yapisi.md](ders-ve-donem-yapisi.md) (Turkish).

## Architecture

```
Expo Router screens
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (local only)
```

Key modules: `lib/schema.ts` (tables and migrations), `lib/termScope.ts` (which record shows in which term), `lib/terms.ts`, `lib/gpa.ts`, `lib/overallGpa.ts` (overall GPA and target), `lib/calendar.ts` (holidays and class days), `lib/attendance.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notificationPlan.ts` (which notification fires when), `lib/notifications.ts` (syncs the phone to that plan), `components/CapsuleTabBar.tsx`.

## Backup

A backup file (`.uniman`) holds all terms and courses, holidays, schedule, reminders, notes with their photos, final targets, attendance, profile, theme, morning summary and calculation settings. On Android it is saved to a folder you pick, either when you ask or every 3 months while the app is open; the last three automatic backups are kept, and the ones you take yourself are never deleted. You can also share the file, which is the only way on iPhone.

Restoring replaces on-device data after confirmation; a damaged or incomplete file changes nothing. App data is excluded from the phone's cloud backup (Google on Android, iCloud on iPhone), so move the backup file yourself when changing phones. The file format is version 4. Version 3 and 2 files still open: both store class reminders in hours, and version 2 has no holidays or calculation settings; backups from trial builds up to 1.2.0 can't be imported.

Before an update changes the tables, the database is copied to `uniman-onceki.db` on the phone (`lib/schema.ts`). Only the latest copy is kept, without photos; it is deleted at the first start after 30 days. The app does not restore it by itself; if an update damages records, the next version can recover them from there.

## Docs

Expo SDK reference: [docs.expo.dev v58](https://docs.expo.dev/versions/v58.0.0/)
