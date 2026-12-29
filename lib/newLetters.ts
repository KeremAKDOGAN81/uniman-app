import { ask } from '@/lib/ask';
import { letterFromScore, scaleLimits } from '@/lib/gpa';
import { useToast } from '@/lib/toast';
import { useAppStore } from '@/store/useAppStore';

const MOST_NAMES = 4;

/**
 * Harf notu sınırları değişince çağrılır: 100'lük notu yazılmış derslerin harfi değişecekse sorar.
 * `exceptId`: o sırada formu açık olan ders; onun harfi formda değişir.
 */
export function offerNewLetters(exceptId?: number): void {
  const { courses, letterScale, calc, setLetters } = useAppStore.getState();
  const limits = scaleLimits(letterScale, calc.ownScale);
  const byName = [...courses].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const changes = byName.flatMap(({ id, name, letter, score100 }) => {
    if (letter === null || score100 === null || id === exceptId) return [];
    const next = letterFromScore(score100, limits);
    return next === letter ? [] : [{ id, letter: next, text: `${name} ${letter} yerine ${next}` }];
  });
  if (changes.length === 0) return;

  const names = changes.slice(0, MOST_NAMES).map((change) => change.text).join(', ');
  const rest = changes.length - MOST_NAMES;
  ask(
    `${changes.length} dersin harfi yeni sınırlara göre değişsin mi?`,
    rest > 0 ? `${names} ve ${rest} ders daha değişir.` : `${names} olur.`,
    [
      { text: 'Kalsın', style: 'cancel' },
      {
        text: 'Değiştir',
        onPress: () => void setLetters(changes).then(() => useToast.getState().show('Harfler güncellendi')),
      },
    ]
  );
}
