# UniMan

[Türkçe](README.md)

Offline-first student assistant for schedule, GPA, final targets, notes, and reminders. Built with **React Native (Expo SDK 57)**. All data stays on the device in **SQLite** — no account, no backend.

**Package:** `com.uniman.app` · **Version:** 1.2.0

## Highlights

- **Day line UI** — the day runs along one line, and a marker on it shows the current time. White background, one green accent, Hanken Grotesk, dark theme. The rules are in [docs/tasarim-dili.md](docs/tasarim-dili.md) (Turkish).
- **Bottom tab bar** — Home, Schedule, Calc, Notes, Track (`InkTabBar`).
- **Home focused on today** — greeting + live/next class hero + **Today’s classes** list.
- **Course hub** — open a class for notes, attendance, reminders, AGNO / final shortcuts.
- **Class & exam reminders** — 1–3 h before class; exams/homework can alert 1 h or 1 day early.
- **Weekend schedule** — Saturday and Sunday supported.
- **Letter-grade presets** — YÖK-typical / strict / lenient thresholds in Settings.
- **Onboarding** — short intro, then profile. App unlocks after profile is saved.
- **Privacy** — data never leaves the phone unless you export a JSON backup.

## Screens

| Tab | What it does |
|-----|----------------|
| **Home** | Greeting, current/next class, today’s timetable rows. |
| **Schedule** | Day / week view (Mon–Sun), room, class reminders, share week as text. |
| **Calc** | **Final:** required score from midterm + weighted activities. **AGNO:** semester GPA (4.00 / 100), filtered by active semester. |
| **Notes** | Course-tagged notes, markdown preview, optional photo, pin, search. |
| **Track** | Exam/homework reminders (with optional early alert) and attendance limits. |

### Extra routes

| Screen | What it does |
|--------|----------------|
| **Course hub** | Per-course actions: note, attendance, reminder, AGNO / final when missing. |
| **Settings** | Profile, semester, letter-scale presets, theme, notifications, morning summary, backup. |
| **Weekly report** | Optional summary screen (not linked from Home). |

## Course linking

Course names are shared across schedule, AGNO, attendance, notes, and final targets via `lib/courseCatalog.ts`. Chips suggest existing names; the course hub ties everything together.

## Architecture

```
Expo Router screens
  → Zustand (useAppStore)
  → expo-sqlite (uniman.db)
  → expo-notifications (local only)
```

Key modules: `lib/gpa.ts`, `lib/finalGrade.ts`, `lib/morningSummary.ts`, `lib/notifications.ts`, `components/InkTabBar.tsx`.

## Backup

Settings → export JSON (courses, schedule, reminders, notes, exam targets, attendance, profile, theme, active semester, morning summary, letter scale). Import replaces on-device data after confirmation. Note photo URIs are device-local and may not work after import on another phone.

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

## Docs

Expo SDK reference: [docs.expo.dev v57](https://docs.expo.dev/versions/v57.0.0/)
