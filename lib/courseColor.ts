import { COURSE_COLORS } from '@/lib/types';

export { COURSE_COLORS };

export function normalizeCourseName(name: string): string {
  return name.trim().toLocaleLowerCase('tr');
}

export function colorForCourseName(
  name: string,
  schedule: { title: string; color?: string }[] = []
): string {
  const key = normalizeCourseName(name);
  if (!key) return COURSE_COLORS[0];
  const existing = schedule.find((item) => normalizeCourseName(item.title) === key);
  if (existing?.color) return existing.color;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return COURSE_COLORS[hash % COURSE_COLORS.length];
}

const EMOJI_POOL = ['📚', '🧮', '🎬', '⚗️', '💻', '📐', '🌍', '🎨', '🔬', '📝', '🎵', '🏛️'];

export function emojiForCourse(name: string): string {
  const key = normalizeCourseName(name);
  if (!key) return '📚';
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 17 + key.charCodeAt(i)) >>> 0;
  }
  return EMOJI_POOL[hash % EMOJI_POOL.length];
}
