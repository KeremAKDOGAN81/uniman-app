import { File, FileMode } from 'expo-file-system';

import { appendBytes } from '@/lib/appendBytes';
import { BackupError, stringifyBackup } from '@/lib/backup';
import { createQueue } from '@/lib/taskQueue';
import { useAppStore } from '@/store/useAppStore';

/*
 * Yedek dosyasının ilk satırı kayıtların JSON'udur. Ardından fotoğraflı her not için, JSON'daki sırayla,
 * bir satırda fotoğrafın bayt sayısı (okunamadıysa 0), peşinden baytları gelir.
 * Fotoğraflar tek tek yazılıp okunur; hepsi birden telefonun belleğine sığmıyor.
 */

const NEWLINE = 10;
const CHUNK = 64 * 1024;

/** Geri yükleme eski fotoğrafları siler; o sırada yazılan yedek onları okuyamazdı. İkisi birbirini bekler. */
const inTurn = createQueue();

/** Telefondaki kayıtları dosyaya yazar. Okunamayan fotoğraf yedeği durdurmaz; kaç tane olduğu döner. */
export function writeBackupFile(file: File): Promise<number> {
  return inTurn(async () => {
    const data = useAppStore.getState();
    let missing = 0;
    file.writeSync(`${stringifyBackup(data, { withPhotos: true })}\n`);
    for (const { imageUri } of data.notes) {
      if (!imageUri) continue;
      let photo = new Uint8Array();
      try {
        photo = await new File(imageUri).bytes();
      } catch (error) {
        console.warn('Not fotoğrafı yedeğe konamadı', error);
        missing++;
      }
      appendBytes(file, new TextEncoder().encode(`${photo.length}\n`));
      if (photo.length > 0) appendBytes(file, photo);
    }
    return missing;
  });
}

/** Yazı olarak paylaşılan yedeği yükler; hata verirse telefondaki kayıtlar olduğu gibi kalır. */
export function importBackupText(raw: string): Promise<void> {
  return inTurn(() => useAppStore.getState().importBackup(raw));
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
      const chunk = handle.readBytesSync(CHUNK);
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
    const photo = handle.readBytesSync(Number(size) || 0);
    if (!/^\d+$/.test(size) || photo.length < Number(size)) {
      throw new BackupError(
        'Dosyanın sonu eksik, yarım kopyalanmış olabilir. Mevcut verilerin olduğu gibi duruyor. Dosyayı yeniden gönder ya da başka bir yedek seç.'
      );
    }
    return photo.length > 0 ? photo : null;
  };

  return () =>
    inTurn(async () => {
      try {
        await useAppStore.getState().importBackup(readLine(), nextPhoto);
      } finally {
        handle.close();
      }
    });
}
