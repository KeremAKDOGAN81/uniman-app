// expo-file-system'in kullanılan kısmı, geçici bir klasördeki gerçek dosyalarla.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

let root;
let freeBytes;
let picked;
let storageDown;
export function resetFiles() {
  if (root) fs.rmSync(root, { recursive: true });
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'uniman-test-'));
  for (const name of ['document', 'cache']) fs.mkdirSync(path.join(root, name));
  freeBytes = Infinity;
  picked = null;
  storageDown = false;
}
/** Disk dolunca Android'in depolama servisi de çökebiliyor; o sırada dosya silinemez. */
export function setStorageDown(down) {
  storageDown = down;
}
/** Telefonda kalan yer; dolunca yazma yarıda hata verir. */
export function setFreeBytes(bytes) {
  freeBytes = bytes;
}
/** Klasör seçme ekranında seçilecek klasör (yoksa oluşturulur); null ise vazgeçilir. */
export function setPicked(uri) {
  picked = uri;
  if (uri) fs.mkdirSync(toPath(uri), { recursive: true });
}
/** Seçilen klasörü dosya yöneticisinden silmek gibi. */
export function removeFolder(uri) {
  fs.rmSync(toPath(uri), { recursive: true });
}
/** iOS'ta uygulama güncellenince klasörün tam yolu değişir. */
export function moveContainer() {
  const next = `${root}-tasindi`;
  fs.renameSync(root, next);
  root = next;
}
export function clearCache() {
  fs.rmSync(path.join(root, 'cache'), { recursive: true });
  fs.mkdirSync(path.join(root, 'cache'));
}
/** Dosya bu kadar saat önce yazılmış gibi olur. */
export function setAge(uri, hours) {
  const time = new Date(Date.now() - hours * 60 * 60 * 1000);
  fs.utimesSync(toPath(uri), time, time);
}
resetFiles();
process.on('exit', () => fs.rmSync(root, { recursive: true }));

const toPath = (part) => {
  if (typeof part !== 'string') return toPath(part.uri);
  // Android'in klasör seçme ekranından gelen adres.
  if (part.startsWith('content:')) return path.join(root, encodeURIComponent(part).replaceAll('%', '_'));
  return part.startsWith('file:') ? fileURLToPath(part) : part;
};

class Entry {
  constructor(...parts) {
    const isPicked = parts.length === 1 && String(parts[0]).startsWith('content:');
    this.uri = isPicked ? parts[0] : pathToFileURL(path.join(...parts.map(toPath))).href;
  }
  get exists() {
    return fs.existsSync(toPath(this.uri));
  }
  get name() {
    return path.basename(toPath(this.uri));
  }
}

export class Directory extends Entry {
  create({ idempotent = false, intermediates = false } = {}) {
    if (this.exists && !idempotent) throw new Error('Klasör zaten var');
    fs.mkdirSync(toPath(this.uri), { recursive: intermediates || idempotent });
  }
  static async pickDirectoryAsync() {
    if (!picked) throw Object.assign(new Error('Vazgeçildi'), { code: 'ERR_PICKER_CANCELLED' });
    return new Directory(picked);
  }
  createFile(name) {
    const file = new File(path.join(toPath(this.uri), name));
    file.create();
    return file;
  }
  list() {
    const folder = toPath(this.uri);
    return fs
      .readdirSync(folder, { withFileTypes: true })
      .map((entry) => new (entry.isDirectory() ? Directory : File)(path.join(folder, entry.name)));
  }
}

function takeSpace(content) {
  if (content.length > freeBytes) throw new Error('Yer kalmadı');
  freeBytes -= content.length;
}

const unreadable = new Set();
/** Dosya yerinde durur ama okunmaya çalışılınca hata verir; tarihi de öğrenilemez. */
export function makeUnreadable(uri) {
  unreadable.add(uri);
}

export class File extends Entry {
  get extension() {
    return path.extname(toPath(this.uri));
  }
  get lastModified() {
    return unreadable.has(this.uri) ? null : fs.statSync(toPath(this.uri)).mtimeMs;
  }
  create() {
    fs.writeFileSync(toPath(this.uri), '', { flag: 'wx' });
  }
  copySync(destination) {
    takeSpace(fs.readFileSync(toPath(this.uri)));
    fs.copyFileSync(toPath(this.uri), toPath(destination.uri), fs.constants.COPYFILE_EXCL);
  }
  delete() {
    if (storageDown) throw new Error('Depolamaya ulaşılamıyor');
    fs.rmSync(toPath(this.uri));
  }
  async bytes() {
    await new Promise(setImmediate);
    if (unreadable.has(this.uri)) throw new Error('Dosya okunamadı');
    return new Uint8Array(fs.readFileSync(toPath(this.uri)));
  }
  async write(content, options) {
    await new Promise(setImmediate);
    this.writeSync(content, options);
  }
  writeSync(content, { append = false } = {}) {
    // iPhone'da yer bitince hata vermek yerine uygulamayı kapatıyor.
    if (append) throw new Error('Dosyaya ekleme open() ile yapılmalı');
    takeSpace(content);
    fs.writeFileSync(toPath(this.uri), content);
  }
  open(mode) {
    const fd = fs.openSync(toPath(this.uri), mode === FileMode.Append ? 'a' : 'r');
    return {
      offset: 0,
      async writeBytes(bytes) {
        await new Promise(setImmediate);
        this.writeBytesSync(bytes);
      },
      writeBytesSync(bytes) {
        takeSpace(bytes);
        fs.writeSync(fd, bytes);
      },
      async readBytes(length) {
        await new Promise(setImmediate);
        return this.readBytesSync(length);
      },
      readBytesSync(length) {
        const buffer = new Uint8Array(length);
        const read = fs.readSync(fd, buffer, 0, length, this.offset);
        this.offset += read;
        return buffer.slice(0, read);
      },
      close: () => fs.closeSync(fd),
    };
  }
}

export const FileMode = { ReadOnly: 'r', Append: 'wa' };

export const Paths = {
  get document() {
    return new Directory(path.join(root, 'document'));
  },
  get cache() {
    return new Directory(path.join(root, 'cache'));
  },
};
