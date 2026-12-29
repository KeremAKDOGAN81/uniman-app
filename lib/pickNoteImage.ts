import { ask } from '@/lib/ask';

/** Tahtadaki yazı bu boyda da okunur; telefonun 12 megapiksellik fotoğrafı yerine bu saklanır. */
const LONGEST_SIDE = 2000;
/** Bundan uzun ekran görüntüsünde kısa kenar okunmayacak kadar daralır. */
const LONGEST_RATIO = 2.5;

type Picked = { uri: string; width: number; height: number; mimeType?: string };

/** PNG saydam olabilir; JPEG'e çevrilince saydam yeri kararır. */
function isShrinkable({ width, height, mimeType }: Picked): boolean {
  return mimeType !== 'image/png' && Math.max(width, height) <= LONGEST_RATIO * Math.min(width, height);
}

/** Küçültülemezse fotoğraf olduğu gibi kalır. */
async function shrink(photo: Picked): Promise<string> {
  const { uri } = photo;
  if (!isShrinkable(photo)) return uri;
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
    const photo = result.assets?.[0];
    return photo ? await shrink(photo) : null;
  } catch {
    ask('Fotoğraf açılamadı', 'Başka bir fotoğraf dene.');
    return null;
  }
}
