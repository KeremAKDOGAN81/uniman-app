import type { CalcSettings, RepeatRule } from '@/lib/calcSettings';
import { gpaBetweenStops } from '@/lib/dayLine';
import { formatGpa, pointsFromLetter, roundTo } from '@/lib/gpa';
import type { Course, LetterGrade, Term } from '@/lib/types';

type Graded = Course & { credits: number; letter: LetterGrade };

/** Harfi ve AKTS'si olan ders; ortalamaya yalnızca bunlar girer. */
function isGraded(course: Course): course is Graded {
  return course.letter !== null && course.credits !== null && course.credits > 0;
}

/** Aynı dersin bütün alınışları bir arada, yeniden eskiye. Tek kez alınan ders kendi başına durur. */
function attempts(courses: Course[], terms: Term[]): Course[][] {
  const byId = new Map(courses.map((course) => [course.id, course]));
  // Bozuk bir yedekte dersler birbirinin tekrarı olabilir; görülen derse ikinci kez dönülmez.
  const rootOf = (course: Course): number => {
    const seen = new Set<number>();
    let current = course;
    while (!seen.has(current.id)) {
      seen.add(current.id);
      const older = current.repeatsId === null ? undefined : byId.get(current.repeatsId);
      if (!older) return current.id;
      current = older;
    }
    return Math.min(...seen);
  };

  const groups = new Map<number, Course[]>();
  for (const course of courses) {
    const root = rootOf(course);
    groups.set(root, [...(groups.get(root) ?? []), course]);
  }
  const position = new Map(terms.map((term) => [term.id, term.position]));
  const at = (course: Course) => position.get(course.termId) ?? 0;
  return [...groups.values()].map((group) => group.sort((a, b) => at(b) - at(a) || b.id - a.id));
}

type Result = { course: Course; points: number; credits: number };

const resultsOf = (group: Course[]): Result[] =>
  group.filter(isGraded).map((course) => ({ course, points: pointsFromLetter(course.letter), credits: course.credits }));

/** Yeniden eskiye sıralı notlardan sayılacak olan. Notlar eşitse yenisi seçilir. */
function pick(results: Result[], rule: RepeatRule): Result {
  if (rule === 'last') return results[0];
  return results.reduce((best, result) => (result.points > best.points ? result : best));
}

/** Birden çok notu olan dersler: genel ortalamada sayılan ve düşen notları. */
export function repeatedCourses(
  courses: Course[],
  terms: Term[],
  rule: RepeatRule
): { counted: Course; dropped: Course[] }[] {
  return attempts(courses, terms).flatMap((group) => {
    const results = resultsOf(group);
    if (results.length < 2) return [];
    const counted = pick(results, rule).course;
    return [{ counted, dropped: results.map(({ course }) => course).filter((course) => course !== counted) }];
  });
}

/**
 * Silinecek derslere bağlı tekrarların yeni bağlantıları. Kalanlar tek ders sayılmayı sürdürür:
 * bağı kopan, kendinden önceki tekrara bağlanır.
 */
export function relinkRepeats(
  courses: Course[],
  terms: Term[],
  removed: number[]
): { id: number; repeatsId: number | null }[] {
  const gone = new Set(removed);
  return attempts(courses, terms).flatMap((group) => {
    const left = group.filter((course) => !gone.has(course.id));
    return left.flatMap(({ id, repeatsId }, index) =>
      repeatsId !== null && gone.has(repeatsId) ? [{ id, repeatsId: left[index + 1]?.id ?? null }] : []
    );
  });
}

/** Her dersten sayılan notun ve önceki ortalamanın toplamı. Sayılacak not yoksa null. */
function average(groups: Result[][], { prior, repeats }: CalcSettings): { gpa: number; credits: number } | null {
  let points = prior ? prior.gpa * prior.credits : 0;
  let credits = prior ? prior.credits : 0;
  for (const group of groups) {
    const counted = pick(group, repeats);
    points += counted.points * counted.credits;
    credits += counted.credits;
  }
  return credits === 0 ? null : { gpa: points / credits, credits };
}

/** Bütün dönemlerin ortalaması. `count`, içindeki ders sayısı. Sayılacak not yoksa null. */
export function overallGpa(
  courses: Course[],
  terms: Term[],
  calc: CalcSettings
): { gpa: number; credits: number; count: number } | null {
  const groups = attempts(courses, terms).map(resultsOf).filter((group) => group.length > 0);
  const result = average(groups, calc);
  return result && { ...result, count: groups.length };
}

export type TargetPlan =
  /** Notu girilmemiş `count` dersten gereken ortalama; hepsi AA olsa da yetmiyorsa null. */
  | { kind: 'needed'; needed: number | null; best: number; count: number; missing: number }
  /** Beklenen not kalmamış. */
  | { kind: 'done'; reached: boolean }
  /** Dönemde hesaplanacak ders yok. */
  | { kind: 'empty'; missing: number };

/**
 * Hedeflenen genel ortalama için etkin dönemin notu girilmemiş derslerinden gereken ortalama.
 * `best`, hepsi AA olursa çıkacak genel ortalama; `missing`, AKTS'si yazılmadığı için sayılmayan ders.
 */
export function targetPlan(
  courses: Course[],
  terms: Term[],
  activeTermId: number,
  calc: CalcSettings
): TargetPlan | null {
  const { target, repeats } = calc;
  if (target === null) return null;
  const here = courses.filter((course) => course.termId === activeTermId);
  const waiting = here.filter((course) => course.letter === null);
  const missing = waiting.filter((course) => !course.credits).length;
  const open = new Set(waiting.filter((course) => course.credits));

  const groups = attempts(courses, terms)
    .map((group) => group.filter((course) => open.has(course) || isGraded(course)))
    .filter((group) => group.length > 0);
  /** Dersin beklenen notu. Son not sayılıyorsa daha yeni bir notu olan dersin eski dönemdeki notu beklenmez. */
  const awaited = (group: Course[]) =>
    repeats === 'best' ? group.find((course) => open.has(course)) : open.has(group[0]) ? group[0] : undefined;
  const count = groups.filter(awaited).length;
  /** Beklenen bütün notlar `points` olursa çıkacak genel ortalama. */
  const averageWith = (points: number, keepOld = false) =>
    average(
      groups.map((group) => {
        const course = awaited(group);
        const old = resultsOf(group);
        if (!course) return old;
        return [{ course, points, credits: course.credits ?? 0 }, ...(keepOld ? old : [])];
      }),
      calc
    )?.gpa ?? 0;
  // Ekranda görünen iki basamakla karşılaştırılır; 3.00 yazarken hedef tutmamış görünmesin.
  const isEnough = (gpa: number) => roundTo(gpa, 2) >= roundTo(target, 2);

  if (count === 0) {
    return missing > 0 || here.length === 0 ? { kind: 'empty', missing } : { kind: 'done', reached: isEnough(averageWith(0)) };
  }
  const plan = { kind: 'needed' as const, best: averageWith(4), count, missing };
  if (isEnough(averageWith(0, true))) return { ...plan, needed: 0 };
  if (!isEnough(plan.best)) return { ...plan, needed: null };
  // Tekrarın yüksek eski notu burada sayılmaz: o derse güvenip ötekinden düşük almak hedefi kaçırabilir.
  let low = 0;
  let high = 400;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (isEnough(averageWith(middle / 100))) high = middle;
    else low = middle + 1;
  }
  return { ...plan, needed: low / 100 };
}

/** Hedefin durumu, ekranda yazdığı gibi. */
export function targetMessage(plan: TargetPlan): string {
  if (plan.kind === 'done') {
    return plan.reached ? 'Bu dönemin notlarıyla hedefin tutuyor.' : 'Bu dönemin notları hedefe yetmedi.';
  }
  const { missing } = plan;
  if (plan.kind === 'empty') {
    return missing > 0
      ? `Bu dönemki ${missing} dersin AKTS'sini yaz, kaç ortalama gerektiğini gör.`
      : 'Bu dönemin derslerini ekle, kaç ortalama gerektiğini gör.';
  }
  const skipped = missing > 0 ? ` AKTS'si olmayan ${missing} ders hesapta yok.` : '';
  return `${neededMessage(plan)}${skipped}`;
}

/** Hedefin durumu, listede tek satıra sığacak kadar kısa. */
export function targetBrief(plan: TargetPlan, target: number): string {
  return `Hedefin ${formatGpa(target)}, ${briefState(plan)}`;
}

function briefState(plan: TargetPlan): string {
  if (plan.kind === 'done') return plan.reached ? 'tutuyor' : 'bu dönem yetmedi';
  if (plan.kind === 'empty') {
    return plan.missing > 0 ? `${plan.missing} dersin AKTS'si eksik` : 'bu dönemin derslerini ekle';
  }
  const { needed, best, count } = plan;
  if (needed === null) return `en çok ${formatGpa(best)} oluyor`;
  if (needed === 0) return 'tutuyor';
  return count === 1
    ? `kalan dersten en az ${gpaBetweenStops(needed).above}`
    : `${count} dersten ${formatGpa(needed)} gerekiyor`;
}

function neededMessage({ needed, best, count }: Extract<TargetPlan, { kind: 'needed' }>): string {
  if (needed === null) return `Kalan derslerin hepsi AA olsa da genel ortalaman en çok ${formatGpa(best)} oluyor.`;
  if (needed === 0) return 'Kalan derslerden ne alırsan al hedefin tutuyor.';
  const { above, below } = gpaBetweenStops(needed);
  if (count === 1) return `Notu girilmemiş dersten en az ${above} gerekiyor.`;
  const letters = above === below ? above : `${below} ile ${above} arası`;
  return `Notu girilmemiş ${count} dersten ${formatGpa(needed)} ortalama gerekiyor, ${letters}.`;
}
