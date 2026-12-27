import { File, FileMode } from 'expo-file-system';

/** Baytları dosyanın sonuna ekler; yer kalmadıysa hata verir. */
export function appendBytes(file: File, bytes: Uint8Array): void {
  // `write` burada güvenilir değil: yer bitince Android eksik yazıyor, iPhone uygulamayı kapatıyor.
  const handle = file.open(FileMode.Append);
  try {
    handle.writeBytesSync(bytes);
  } finally {
    handle.close();
  }
}
