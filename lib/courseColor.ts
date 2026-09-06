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

export function progressToneForColor(color: string): string {
  const tones: Record<string, string> = {
    '#0F3D68': '#0F766E',
    '#1D4ED8': '#0369A1',
    '#0F766E': '#15803D',
    '#C2410C': '#B45309',
    '#DC2626': '#C2410C',
    '#0369A1': '#1D4ED8',
    '#15803D': '#0F766E',
    '#B45309': '#C2410C',
  };
  return tones[color] ?? '#0F766E';
}

export const eduCardShadow = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.04,
  shadowRadius: 8,
  elevation: 1,
} as const;

export const cardRadius = 16;
