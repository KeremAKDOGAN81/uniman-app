![UniMan: your timetable, grades and absences in one app. Next to it, the home and average screens.](docs/gorseller/tanitim-en.png)

# UniMan

[Türkçe](README.md)

UniMan is a study assistant for university students in Turkey. Open it and today's classes run along a single line: the class you are in, how long is left, and what comes next. It also works out your average, the score you need on the final, and how many absences you have left.

It works offline. There is no account, and your records stay on your phone. The app is in Turkish.

> Not in the stores yet. Google Play comes first, the iPhone version later.

## Screens

<p align="center">
  <img src="docs/magaza/gorseller/play-ekran-2-final.png" width="32%" alt="Final target: at least 68 is needed on the final to pass Probability">
  <img src="docs/magaza/gorseller/play-ekran-3-ortalama.png" width="32%" alt="Term average 3.39, overall average 2.94, and what is needed to reach 3.00">
  <img src="docs/magaza/gorseller/play-ekran-4-hafta.png" width="32%" alt="Weekly timetable with classes, rooms and free time between them">
</p>
<p align="center">
  <img src="docs/magaza/gorseller/play-ekran-5-sinav.png" width="32%" alt="Upcoming exams and homework with the days left">
  <img src="docs/magaza/gorseller/play-ekran-6-devamsizlik.png" width="32%" alt="Absences left in each course">
  <img src="docs/magaza/gorseller/play-ekran-7-not.png" width="32%" alt="A Data Structures note with a photo of the blackboard">
</p>

## What it does

### Timetable

- Shows one day or the whole week, weekends included.
- Reminds you 10, 15 or 30 minutes, or 1, 2 or 3 hours before a class. It can also list the day's classes, exams and homework in a notification at 07:30.
- Sends no class reminders on Turkish public holidays or outside the term dates. You can add your school's own holidays.
- Shares your week with a friend as text.

### Averages and finals

- Enter your midterm and homework grades to see the lowest final score you need.
- Shows your term average and overall average (GPA) separately.
- Set a target GPA to see the average you need from the courses without a grade yet.
- Letter grade limits can be changed to match your school.
- Link a course you are retaking to the earlier one, and only one of the two counts in your GPA.

### Exams, homework and absences

- Reminds you 1 hour or 1 day before an exam or a deadline.
- During exam week, on days without classes, the home screen shows your next exam in large type with the time left.
- Works out your absence limit for a course and shows how many you have left.

### Notes and terms

- Link a note to its course and add a photo of the blackboard.
- An unfinished note is kept even if the app closes, so you can carry on where you left off.
- Starting a new term moves the old one to the archive. Its courses, notes and average stay there, and note search covers the archive too.

## Your records stay with you

There is no server, no ads and no usage tracking. You take your own backup and move it to a new phone yourself. On Android the app can also save a backup every 3 months to a folder you pick. Details are in the [privacy policy](PRIVACY.md) (Turkish).

UniMan is an independent app. It is not connected to any university or student information system. The averages it calculates are for information; your official grades are the ones in your school's system.

For problems or ideas, write on [GitHub Issues](https://github.com/KeremAKDOGAN81/uniman-app/issues).

## Development

Written with React Native (Expo SDK 58), TypeScript and SQLite.

| Document | What's inside |
| --- | --- |
| [Development notes](docs/gelistirme.en.md) | Setup, screens, code structure, backup file format |
| [Design language](docs/tasarim-dili.md) (Turkish) | Rules of the day line interface |
| [Courses and terms](docs/ders-ve-donem-yapisi.md) (Turkish) | How records link to each other |
| [Calculation rules](docs/hesap-kurallari.md) (Turkish) | Averages, finals, holidays and absences |
| [Roadmap](docs/yol-haritasi.md) (Turkish) | What is done and what comes next |

## License

All rights reserved. The code is public for viewing only; you may not copy, modify or publish it without permission. Details: [LICENSE](LICENSE)
