import { File, FileMode } from 'expo-file-system';

import { BackupError, stringifyBackup, type BackupSource } from '@/lib/backup';
import { useAppStore } from '@/store/useAppStore';

/*
 * Yedek dosyasının ilk satırı kayıtların JSON'udur. Ardından fotoğraflı her not için, JSON'daki sırayla,
 * bir satırda fotoğrafın bayt sayısı (okunamadıysa 0), peşinden baytları gelir.
 * Fotoğraflar tek tek yazılıp okunur; hepsi birden telefonun belleğine sığmıyor.
 */

const NEWLINE = 10;
const CHUNK = 64 * 1024;

/** Okunamayan fotoğraf yedeği durdurmaz; kaç tane olduğu döner. */
export async function writeBackupFile(file: File, data: BackupSource): Promise<number> {
  let missing = 0;
  file.write(`${stringifyBackup(data, { withPhotos: true })}\n`);
  for (const { imageUri } of data.notes) {
    if (!imageUri) continue;
    let photo = new Uint8Array();
    try {
      photo = await new File(imageUri).bytes();
    } catch (error) {
      console.warn('Not fotoğrafı yedeğe konamadı', error);
      missing++;
    }
    file.write(`${photo.length}\n`, { append: true });
    if (photo.length > 0) file.write(photo, { append: true });
  }
  return missing;
}

/**
 * Dosyayı açar, yükleyecek işlevi döndürür; o hata verirse telefondaki kayıtlar olduğu gibi kalır.
 * Onay beklenirken Android geçici klasördeki kopyayı silebiliyor; açık dosya silinse de okunur.
 */
export function openBackupFile(file: File): () => Promise<void> {
  const handle = file.open(FileMode.ReadOnly);

  /** Satır sonuna, yoksa dosyanın sonuna kadar okur. */
  const readLine = (): string => {
    const start = handle.offset ?? 0;
    const parts: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const chunk = handle.readBytes(CHUNK);
      const end = chunk.indexOf(NEWLINE);
      const part = end < 0 ? chunk : chunk.subarray(0, end);
      parts.push(part);
      length += part.length;
      if (end >= 0) handle.offset = start + length + 1;
      if (end >= 0 || chunk.length === 0) break;
    }
    const line = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
      line.set(part, at);
      at += part.length;
    }
    return new TextDecoder().decode(line);
  };

  const nextPhoto = (): Uint8Array | null => {
    const size = readLine();
    const photo = handle.readBytes(Number(size) || 0);
    if (!/^\d+$/.test(size) || photo.length < Number(size)) {
      throw new BackupError(
        'Dosyanın sonu eksik, yarım kopyalanmış olabilir. Mevcut verilerin olduğu gibi duruyor. Dosyayı yeniden gönder ya da başka bir yedek seç.'
      );
    }
    return photo.length > 0 ? photo : null;
  };

  return async () => {
    try {
      await useAppStore.getState().importBackup(readLine(), nextPhoto);
    } finally {
      handle.close();
    }
  };
}
