import { Field } from '@/components/ui';
import type { UserProfile } from '@/lib/types';

// Android klavyesi ad alanlarında düzeltme yaparken ğ, ş, ı harflerini bozuyor.
const plain = {
  autoCapitalize: 'none',
  autoCorrect: false,
  spellCheck: false,
  autoComplete: 'off',
  textContentType: 'none',
} as const;

/** Tanıtımda ve ayarlarda aynı olan profil alanları. */
export function ProfileFields({ value, onChange }: { value: UserProfile; onChange: (next: UserProfile) => void }) {
  const set = (part: Partial<UserProfile>) => onChange({ ...value, ...part });
  return (
    <>
      <Field label="Ad" value={value.firstName} onChangeText={(firstName) => set({ firstName })} placeholder="Adın" {...plain} />
      <Field label="Soyad" value={value.lastName} onChangeText={(lastName) => set({ lastName })} placeholder="Soyadın" {...plain} />
      <Field
        label="Bölüm"
        value={value.department}
        onChangeText={(department) => set({ department })}
        placeholder="Okuduğun bölüm"
        autoCapitalize="words"
      />
      <Field
        label="Üniversite (isteğe bağlı)"
        value={value.university}
        onChangeText={(university) => set({ university })}
        placeholder="Üniversiten"
        autoCapitalize="words"
      />
      <Field label="Sınıf (isteğe bağlı)" value={value.year} onChangeText={(year) => set({ year })} placeholder="2. sınıf" />
    </>
  );
}
