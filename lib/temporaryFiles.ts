import { Directory, File, Paths } from 'expo-file-system';

import type { Note } from '@/lib/types';

const DAY = 24 * 60 * 60 * 1000;
/** expo-image-picker ve expo-document-picker kopyalarını geçici klasörde bu adlarla tutar. */
const PICKER_FOLDERS = ['ImagePicker', 'DocumentPicker'];

function filesIn(folder: Directory): File[] {
  return folder.exists ? folder.list().filter((entry) => entry instanceof File) : [];
}

/** Yeni dosyayı, paylaşılan yedeği alan uygulama hâlâ okuyor olabilir. */
function isOld({ lastModified }: File): boolean {
  return lastModified !== null && Date.now() - lastModified > DAY;
}

/** Yedek paylaşırken, yedek seçerken ve fotoğraf eklerken geride kalan geçici kopyaları siler. */
export function sweepTemporaryFiles(notes: Note[]): void {
  // Fotoğrafı kopyalanamayan not hâlâ geçici dosyayı gösterir; sonraki açılışta yeniden denenir.
  const used = new Set(notes.map((note) => note.imageUri.split('/').pop()));
  try {
    const copies = [
      ...filesIn(Paths.cache).filter((file) => file.extension === '.uniman'),
      ...PICKER_FOLDERS.flatMap((name) => filesIn(new Directory(Paths.cache, name))),
    ];
    for (const file of copies) {
      if (isOld(file) && !used.has(file.uri.split('/').pop())) file.delete();
    }
  } catch (error) {
    console.warn('Geçici dosyalar silinemedi', error);
  }
}
