// expo-file-system'in kullanılan kısmı, geçici bir klasördeki gerçek dosyalarla.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

let root;
export function resetFiles() {
  if (root) fs.rmSync(root, { recursive: true });
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'uniman-test-'));
  for (const name of ['document', 'cache']) fs.mkdirSync(path.join(root, name));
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
resetFiles();
process.on('exit', () => fs.rmSync(root, { recursive: true }));

const toPath = (part) => {
  if (typeof part !== 'string') return fileURLToPath(part.uri);
  return part.startsWith('file:') ? fileURLToPath(part) : part;
};

class Entry {
  constructor(...parts) {
    this.uri = pathToFileURL(path.join(...parts.map(toPath))).href;
  }
  get exists() {
    return fs.existsSync(fileURLToPath(this.uri));
  }
  get name() {
    return path.basename(fileURLToPath(this.uri));
  }
}

export class Directory extends Entry {
  create({ idempotent = false, intermediates = false } = {}) {
    if (this.exists && !idempotent) throw new Error('Klasör zaten var');
    fs.mkdirSync(fileURLToPath(this.uri), { recursive: intermediates || idempotent });
  }
  list() {
    const folder = fileURLToPath(this.uri);
    return fs.readdirSync(folder).map((name) => new File(path.join(folder, name)));
  }
}

const unreadable = new Set();
/** Dosya yerinde durur ama okunmaya çalışılınca hata verir. */
export function makeUnreadable(uri) {
  unreadable.add(uri);
}

export class File extends Entry {
  get extension() {
    return path.extname(fileURLToPath(this.uri));
  }
  create() {
    fs.writeFileSync(fileURLToPath(this.uri), '', { flag: 'wx' });
  }
  copySync(destination) {
    fs.copyFileSync(fileURLToPath(this.uri), fileURLToPath(destination.uri), fs.constants.COPYFILE_EXCL);
  }
  delete() {
    fs.rmSync(fileURLToPath(this.uri));
  }
  async base64() {
    if (unreadable.has(this.uri)) throw new Error('Dosya okunamadı');
    return fs.readFileSync(fileURLToPath(this.uri)).toString('base64');
  }
  write(content, { encoding = 'utf8' } = {}) {
    fs.writeFileSync(fileURLToPath(this.uri), content, encoding);
  }
}

export const Paths = {
  get document() {
    return new Directory(path.join(root, 'document'));
  },
  get cache() {
    return new Directory(path.join(root, 'cache'));
  },
};
