import { ask } from '@/lib/ask';

/** Telefonun kendi seçicisi açılır; uygulama yalnızca seçilen fotoğrafı görür, bu yüzden izin istenmez. */
export async function pickNoteImage(): Promise<string | null> {
  try {
    const ImagePicker = await import('expo-image-picker');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    return result.assets?.[0]?.uri ?? null;
  } catch {
    ask('Fotoğraf açılamadı', 'Başka bir fotoğraf dene.');
    return null;
  }
}
