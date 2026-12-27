import { Directory, File, Paths } from 'expo-file-system';

import type { Note } from '@/lib/types';

const FOLDER = 'note-images';

/** Yedek dosyasında fotoğrafın kendisi de taşınır. */
export type BackupNote = Note & { imageData?: string };

function imageFolder(): Directory {
  return new Directory(Paths.document, FOLDER);
}

function isKept(uri: string): boolean {
  return uri.startsWith(imageFolder().uri);
}

function newImageFile(extension: string): File {
  const folder = imageFolder();
  folder.create({ idempotent: true, intermediates: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return new File(folder, `${id}${extension || '.jpg'}`);
}

/**
 * Veritabanına tam adres değil "note-images/x.jpg" yazılır;
 * iOS'ta uygulama güncellenince klasörün tam yolu değişir.
 */
export function toStoredImage(uri: string): string {
  return isKept(uri) ? `${FOLDER}/${uri.split('/').pop()}` : uri;
}

export function fromStoredImage(stored: string): string {
  return stored.startsWith(`${FOLDER}/`) ? new File(Paths.document, stored).uri : stored;
}

/** Galeri seçicinin geçici dosyasını kalıcı klasöre alır; dosya yoksa boş döner. */
export function keepNoteImage(uri: string): string {
  if (!uri) return '';
  try {
    const source = new File(uri);
    if (!source.exists) return '';
    if (isKept(uri)) return uri;
    const target = newImageFile(source.extension);
    source.copySync(target);
    return target.uri;
  } catch (error) {
    // Kopyalanamazsa not yine kaydedilsin; sonraki açılışta tekrar denenir.
    console.warn('Not fotoğrafı kopyalanamadı', error);
    return uri;
  }
}

export function deleteNoteImage(uri: string): void {
  if (!uri || !isKept(uri)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('Not fotoğrafı silinemedi', error);
  }
}

/** Hiçbir nota bağlı olmayan fotoğrafları siler; yarıda kalan bir silmeden geriye kalmış olabilir. */
export function sweepNoteImages(notes: Note[]): void {
  const folder = imageFolder();
  const used = new Set(notes.map((note) => note.imageUri.split('/').pop()));
  try {
    if (!folder.exists) return;
    for (const file of folder.list()) {
      if (file instanceof File && !used.has(file.uri.split('/').pop())) deleteNoteImage(file.uri);
    }
  } catch (error) {
    console.warn('Artık not fotoğrafları silinemedi', error);
  }
}

/** Fotoğrafları yedeğe koyar. Okunamayan fotoğraf yedeği durdurmaz, `missing` ile sayılır. */
export async function attachNoteImages(notes: Note[]): Promise<{ notes: BackupNote[]; missing: number }> {
  const attached: BackupNote[] = [];
  let missing = 0;
  for (const note of notes) {
    try {
      attached.push(note.imageUri ? { ...note, imageData: await new File(note.imageUri).base64() } : note);
    } catch (error) {
      console.warn('Not fotoğrafı yedeğe konamadı', error);
      attached.push(note);
      missing++;
    }
  }
  return { notes: attached, missing };
}

export function restoreNoteImage(note: BackupNote): string {
  if (!note.imageData) return keepNoteImage(note.imageUri ?? '');
  const file = newImageFile(/\.\w+$/.exec(note.imageUri ?? '')?.[0] ?? '');
  file.create();
  file.write(note.imageData, { encoding: 'base64' });
  return file.uri;
}
