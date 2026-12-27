import { ask } from '@/lib/ask';

export async function pickNoteImage(): Promise<string | null> {
  try {
    const ImagePicker = await import('expo-image-picker');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      ask('İzin gerekli', 'Fotoğraf eklemek için galeri iznini aç.');
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      return result.assets[0].uri;
    }
    return null;
  } catch {
    ask('Fotoğraf açılamadı', 'Başka bir fotoğraf dene.');
    return null;
  }
}
