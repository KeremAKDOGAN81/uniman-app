# UniMan

[Türkçe](README.md)

Offline-first student assistant for schedule, GPA, final targets, notes, and reminders. Built with **React Native (Expo SDK 58)**. All data stays on the device in **SQLite** — no account, no backend.

**Package:** `com.uniman.app` · **Version:** 1.2.0

## Highlights

- **Day line UI** — the day runs along one line, and a marker on it shows the current time. White background, one green accent, Hanken Grotesk, dark theme. The rules are in [docs/tasarim-dili.md](docs/tasarim-dili.md) (Turkish).
- **Bottom tab bar** — Home, Schedule, Calc, Notes, Track (`InkTabBar`).
- **Home focused on today** — greeting + live/next class hero + **Today’s classes** list.
- **Course page** — one place for a course's class times, notes, exams, absences and letter grade. Rename it here and the new name shows everywhere.
- **Terms and archive** — starting a new term saves the old one to the archive as it is. You can open, edit or reactivate an archived term.
- **Class & exam reminders** — 1–3 h before class; exams/homework can alert 1 h or 1 day early.
- **Weekend schedule** — Saturday and Sunday supported.
- **Letter-grade presets** — YÖK-typical / strict / lenient thresholds in Settings.
- **Onboarding** — short intro, then profile. App unlocks after profile is saved.
- **Automatic backup** — pick a folder once and a backup is saved to the phone every 3 months (Android). You can also take one whenever you like.
- **Privacy** — data never leaves the phone unless you share a backup yourself.

## Screens

| Tab | What it does |
|-----|----------------|
| **Home** | Greeting, current/next class, today’s timetable rows. |
| **Schedule** | Day / week view (Mon–Sun), room, class reminders, share week as text. |
| **Calc** | **Final:** required score from midterm + weighted activities. **Average:** all courses of the active term and the term GPA (4.00 / 100), with the overall GPA and your target below; ungraded courses don't count. |
| **Notes** | Notes of the active term: course picker, markdown preview, optional photo, pin. Search covers every term. |
| **Track** | Exam/homework reminders (with optional early alert) and attendance limits, worked out from weeks, weekly hours and the attendance rule, or typed by hand. |

### Extra routes

| Screen | What it does |
|--------|----------------|
| **Course page** | Everything about one course, with its actions: note, absence, reminder, letter grade, final target, edit, delete. |
| **Terms** | Active term and archive: start a new term, add a past one, edit, delete. Opens from Settings and from the term name in Calc. |
| **Overall average** | GPA across all terms, your average from before the app, your target, and which grade counts for a repeated course. Opens from Calc. |
| **Holidays** | Turkish public holidays for the next year plus the ones you add. No class reminders on holidays or outside the term dates. Opens from Settings. |
| **Settings** | Profile, terms, holidays, letter scale (three presets or your own limits), theme, notifications, morning summary, backup. |
| **Weekly report** | Optional summary screen (not linked from Home). |

## Courses and terms

Each course is a single record that belongs to a term. Class times, notes, absences, exams, homework and the final target link to that record; nothing is matched by name. When you add something, pick a course from the list or type a name, and it is created if the active term doesn't have it.

There is always exactly one active term; the rest are in the archive. Archived courses send no weekly class reminders, but upcoming exams and homework still do. Rules and tables are in [docs/ders-ve-donem-yapisi.md](docs/ders-ve-donem-yapisi.md) (Turkish).

## Architecture

```
Expo Router screens
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (local only)
```

Key modules: `lib/schema.ts` (tables and migrations), `lib/termScope.ts` (which record shows in which term), `lib/terms.ts`, `lib/gpa.ts`, `lib/overallGpa.ts` (overall GPA and target), `lib/calendar.ts` (holidays and class days), `lib/attendance.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notificationPlan.ts` (which notification fires when), `lib/notifications.ts` (syncs the phone to that plan), `components/InkTabBar.tsx`.

## Backup

A backup file (`.uniman`) holds all terms and courses, holidays, schedule, reminders, notes with their photos, final targets, attendance, profile, theme, morning summary and calculation settings. On Android it is saved to a folder you pick, either when you ask or every 3 months while the app is open; the last three automatic backups are kept, and the ones you take yourself are never deleted. You can also share the file, which is the only way on iPhone.

Restoring replaces on-device data after confirmation; a damaged or incomplete file changes nothing. App data is excluded from the phone's cloud backup (Google on Android, iCloud on iPhone), so move the backup file yourself when changing phones. The file format is version 3. Version 2 files still open, without holidays and calculation settings; backups from trial builds up to 1.2.0 can't be imported.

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

## Sideload APK (Android)

```bash
npx eas-cli build --platform android --profile preview
```

Download the APK from the Expo build page, install on the phone (allow unknown sources).

## Privacy

Public policy (Google Play): [PRIVACY.md](PRIVACY.md)

## License

All rights reserved. The code is public for viewing only; you may not copy, modify or publish it without permission. Details: [LICENSE](LICENSE)

## Docs

Expo SDK reference: [docs.expo.dev v58](https://docs.expo.dev/versions/v58.0.0/)
