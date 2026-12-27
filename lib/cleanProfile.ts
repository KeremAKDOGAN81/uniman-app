import { ask } from '@/lib/ask';
import { sanitizePersonName } from '@/lib/personName';
import { isProfileComplete } from '@/lib/profile';
import type { UserProfile } from '@/lib/types';

/** Profili kaydetmeye hazırlar; zorunlu alan eksikse söyler ve null döner. */
export function cleanProfile(draft: UserProfile): UserProfile | null {
  const profile = {
    firstName: sanitizePersonName(draft.firstName),
    lastName: sanitizePersonName(draft.lastName),
    department: draft.department.trim(),
    university: draft.university.trim(),
    year: draft.year.trim(),
  };
  if (isProfileComplete(profile)) return profile;
  ask('Eksik bilgi', 'Ad, soyad ve bölüm gerekli.');
  return null;
}
