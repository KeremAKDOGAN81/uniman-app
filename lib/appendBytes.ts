import { File, FileMode } from 'expo-file-system';

/** Baytları dosyanın sonuna ekler; yer kalmadıysa hata verir. */
export function appendBytes(file: File, bytes: Uint8Array): void {
  // Android'de seçilen klasördeki dosya için `open` güvenilir değil, bellek temizlenirken kapanabiliyor.
  // Diğer dosyalarda da `write` güvenilir değil: yer bitince Android eksik yazıyor, iPhone uygulamayı kapatıyor.
  if (file.uri.startsWith('content:')) {
    file.write(bytes, { append: true });
    return;
  }
  const handle = file.open(FileMode.Append);
  try {
    handle.writeBytes(bytes);
  } finally {
    handle.close();
  }
}
