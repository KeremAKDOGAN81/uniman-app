import { ask } from '@/lib/ask';

/** Tahtadaki yazı bu boyda da okunur; telefonun 12 megapiksellik fotoğrafı yerine bu saklanır. */
const LONGEST_SIDE = 2000;

/** Küçültülemezse fotoğraf olduğu gibi kalır. */
async function shrink(uri: string): Promise<string> {
  try {
    const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
    const context = ImageManipulator.manipulate(uri, { maxWidth: LONGEST_SIDE, maxHeight: LONGEST_SIDE });
    const image = await context.renderAsync();
    const small = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
    image.release();
    context.release();
    return small.uri;
  } catch (error) {
    console.warn('Fotoğraf küçültülemedi', error);
    return uri;
  }
}

/** Telefonun kendi seçicisi açılır; uygulama yalnızca seçilen fotoğrafı görür, bu yüzden izin istenmez. */
export async function pickNoteImage(): Promise<string | null> {
  try {
    const ImagePicker = await import('expo-image-picker');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      // Kalite küçültürken bir kez düşürülür.
      quality: 1,
    });
    const uri = result.assets?.[0]?.uri;
    return uri ? await shrink(uri) : null;
  } catch {
    ask('Fotoğraf açılamadı', 'Başka bir fotoğraf dene.');
    return null;
  }
}
