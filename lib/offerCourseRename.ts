import { ask } from '@/lib/ask';
import { countCourseRecords } from '@/lib/courseCatalog';
import { normalizeCourseName } from '@/lib/courseColor';
import { useAppStore } from '@/store/useAppStore';

/** Bir kayıtta ders adı değişince, eski adı taşıyan diğer kayıtları da değiştirmeyi önerir. */
export function offerCourseRename(from: string, to: string): void {
  if (normalizeCourseName(from) === normalizeCourseName(to)) return;
  const state = useAppStore.getState();
  const others = countCourseRecords(from, state);
  if (others === 0) return;
  ask(
    'Ders adı her yerde değişsin mi?',
    `“${from}” adıyla ${others} kayıt daha var (program, AGNO, devamsızlık, not…). Değiştirmezsen bunlar ayrı bir ders olarak kalır.`,
    [
      { text: 'Yalnızca bu kayıt', style: 'cancel' },
      { text: 'Her yerde değiştir', onPress: () => void state.renameCourseEverywhere(from, to) },
    ]
  );
}
