import { calendarDays, minutesFromClock, minutesOfDay, toDateInput, todayWeekday } from '@/lib/dates';
import type { Holiday, ScheduleItem, Term } from '@/lib/types';

/** Derslerin yapıldığı günler: dönemin tarihleri ve kullanıcının tatilleri. Resmî tatiller her zaman içindedir. */
export type Calendar = Pick<Term, 'startsOn' | 'endsOn'> & { holidays: Holiday[] };

export function calendarOf(terms: Term[], termId: number, holidays: Holiday[]): Calendar {
  const term = terms.find((item) => item.id === termId);
  return { startsOn: term?.startsOn ?? null, endsOn: term?.endsOn ?? null, holidays };
}

export type OfficialHoliday = Omit<Holiday, 'id'> & {
  /** Yalnızca öğleden sonrası tatil olan önceki gün. */
  eve?: string;
};

/** 2429 sayılı Kanun'daki sabit günler. */
const FIXED: { day: string; name: string; eve?: string }[] = [
  { day: '01-01', name: 'Yılbaşı' },
  { day: '04-23', name: 'Ulusal Egemenlik ve Çocuk Bayramı' },
  { day: '05-01', name: 'Emek ve Dayanışma Günü' },
  { day: '05-19', name: 'Gençlik ve Spor Bayramı' },
  { day: '07-15', name: 'Demokrasi ve Millî Birlik Günü' },
  { day: '08-30', name: 'Zafer Bayramı' },
  { day: '10-29', name: 'Cumhuriyet Bayramı', eve: '10-28' },
];

/** Diyanet takvimindeki günler (28 Aralık 2026'da bakıldı). Yeni yıllar açıklandıkça eklenir. */
const RELIGIOUS: OfficialHoliday[] = [
  { name: 'Ramazan Bayramı', eve: '2027-03-08', startsOn: '2027-03-09', endsOn: '2027-03-11' },
  { name: 'Kurban Bayramı', eve: '2027-05-15', startsOn: '2027-05-16', endsOn: '2027-05-19' },
  { name: 'Ramazan Bayramı', eve: '2028-02-25', startsOn: '2028-02-26', endsOn: '2028-02-28' },
  { name: 'Kurban Bayramı', eve: '2028-05-04', startsOn: '2028-05-05', endsOn: '2028-05-08' },
  { name: 'Ramazan Bayramı', eve: '2029-02-13', startsOn: '2029-02-14', endsOn: '2029-02-16' },
  { name: 'Kurban Bayramı', eve: '2029-04-23', startsOn: '2029-04-24', endsOn: '2029-04-27' },
];

/** Bayram arifesinde ve 28 Ekim'de tatil bu saatte başlar. */
const EVE_STARTS = 13 * 60;

const byStart = (a: { startsOn: string }, b: { startsOn: string }) => a.startsOn.localeCompare(b.startsOn);

export function officialHolidays(year: number): OfficialHoliday[] {
  return [
    ...FIXED.map(({ day, name, eve }) => ({
      name,
      startsOn: `${year}-${day}`,
      endsOn: `${year}-${day}`,
      ...(eve ? { eve: `${year}-${eve}` } : {}),
    })),
    ...RELIGIOUS.filter((item) => item.startsOn.startsWith(String(year))),
  ].sort(byStart);
}

/** Verilen aralığa düşen resmî tatiller ve kullanıcının bütün tatilleri, tarih sırasıyla. */
export function holidayList(own: Holiday[], from: string, to: string): (Holiday | OfficialHoliday)[] {
  const official: OfficialHoliday[] = [];
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    official.push(...officialHolidays(year).filter((item) => item.endsOn >= from && item.startsOn <= to));
  }
  return [...own, ...official].sort(byStart);
}

const noon = (day: string) => new Date(`${day}T12:00:00`);

const dayAndMonth = (day: string) => noon(day).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

/** Tek günlük tatilde haftanın günü, uzun tatilde ilk ve son gün. */
export function holidayDetail(item: Holiday | OfficialHoliday): string {
  const { startsOn, endsOn } = item;
  const days =
    startsOn === endsOn
      ? noon(startsOn).toLocaleDateString('tr-TR', { weekday: 'long' })
      : `${dayAndMonth(startsOn)} – ${dayAndMonth(endsOn)}, ${calendarDays(noon(startsOn), noon(endsOn)) + 1} gün`;
  return 'eve' in item ? `${days}\nÖnceki gün 13.00'ten sonra da tatil` : days;
}

/** İleriye bakılırken en uzun tatil ve dönem arası da aşılır. */
export const LOOK_AHEAD_DAYS = 200;

export type DayNote = {
  /** `half`: yalnızca öğleden sonra tatil. Diğerlerinde o gün hiç ders yok. */
  kind: 'before' | 'after' | 'holiday' | 'half';
  title: string;
  detail: string;
};

/** O gün derslerin neden yapılmadığı; dersler olağan yapılıyorsa null. */
export function dayNote(date: Date, { startsOn, endsOn, holidays }: Calendar): DayNote | null {
  const day = toDateInput(date);
  if (startsOn && day < startsOn) {
    return { kind: 'before', title: 'Dönem başlamadı', detail: `İlk ders günü ${dayAndMonth(startsOn)}` };
  }
  if (endsOn && day > endsOn) {
    return { kind: 'after', title: 'Dönem bitti', detail: `Son ders günü ${dayAndMonth(endsOn)}` };
  }
  const official = officialHolidays(date.getFullYear());
  const full = [...holidays, ...official].find((item) => item.startsOn <= day && day <= item.endsOn);
  if (full) return { kind: 'holiday', title: 'Tatil', detail: full.name };
  const half = official.find((item) => item.eve === day);
  return half ? { kind: 'half', title: "13.00'ten sonra tatil", detail: half.name } : null;
}

/** O gün yapılacak dersler: haftanın gününe uyan, tatile ve dönem dışına düşmeyenler. */
export function classesOn(date: Date, schedule: ScheduleItem[], calendar: Calendar): ScheduleItem[] {
  const weekday = todayWeekday(date);
  const items = schedule.filter((item) => item.weekday === weekday);
  if (items.length === 0) return items;
  const note = dayNote(date, calendar);
  if (!note) return items;
  return note.kind === 'half' ? items.filter((item) => (minutesFromClock(item.startTime) ?? 0) < EVE_STARTS) : [];
}

/** Şu an programda işaretlenir mi? Tatilde ve dönem dışında hayır; yarım günde yapılan son ders bitene kadar. */
export function isClassTime(now: Date, schedule: ScheduleItem[], calendar: Calendar): boolean {
  if (!dayNote(now, calendar)) return true;
  return classesOn(now, schedule, calendar).some((item) => (minutesFromClock(item.endTime) ?? 0) > minutesOfDay(now));
}

/** Verilen günden başlayarak ders yapılabilecek ilk `count` gün; tatiller ve dönem dışı atlanır. */
export function classDays(from: Date, calendar: Calendar, count: number): Date[] {
  const days: Date[] = [];
  for (let offset = 0; offset < LOOK_AHEAD_DAYS && days.length < count; offset++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    const note = dayNote(day, calendar);
    if (!note || note.kind === 'half') days.push(day);
  }
  return days;
}
