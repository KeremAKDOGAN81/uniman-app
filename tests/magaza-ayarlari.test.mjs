import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';

import { Paths } from 'expo-file-system';

import { saveNoteImage } from '@/lib/noteImages';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const run = (...args) => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// Telefona giden dosyaların son hali: app.json ile bütün paketlerin eklediği ayarlar birlikte.
const { _internal, ...config } = JSON.parse(run('node_modules/expo/bin/cli', 'config', '--type', 'introspect', '--json'));
const { android, ios } = _internal.modResults;
const permissions = android.manifest.manifest['uses-permission'].map(({ $ }) => $);
const asks = (name) => permissions.some((item) => item['android:name'].endsWith(`.${name}`) && item['tools:node'] !== 'remove');
const blocks = (name) => permissions.some((item) => item['android:name'].endsWith(`.${name}`) && item['tools:node'] === 'remove');

test('Android mikrofon, kamera, depolama ve üstte gösterme izni istemez', () => {
  const unused = ['RECORD_AUDIO', 'CAMERA', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'SYSTEM_ALERT_WINDOW'];
  for (const name of unused) {
    assert.equal(asks(name), false, name);
    // Paketlerin kendi listesinden de gelmesin.
    assert.equal(blocks(name), true, name);
  }
});

test('Android tam saat iznini koruyor, yalnızca alarm uygulamalarına verileni istemiyor', () => {
  assert.equal(asks('SCHEDULE_EXACT_ALARM'), true);
  assert.equal(asks('USE_EXACT_ALARM'), false);
});

test('iPhone mikrofon istemez, kamera açıklaması Türkçe', () => {
  assert.equal('NSMicrophoneUsageDescription' in ios.infoPlist, false);
  // Fotoğraf paketinin kodu kamerayı andığı için Apple bu açıklamayı arıyor.
  assert.match(ios.infoPlist.NSCameraUsageDescription, /^UniMan /);
});

test('iPhone uzaktan bildirim yetkisi istemez', () => {
  assert.equal('aps-environment' in ios.entitlements, false);
});

test('iPhone sürümü şifreleme sorusunu baştan cevaplar', () => {
  assert.equal(ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
});

test('ilk sürüm iPad için yayımlanmaz', () => {
  assert.equal(config.ios.supportsTablet, false);
});

/** 8 bitlik RGBA PNG'yi piksellere açar. */
function pixels(file) {
  assert.equal(file.toString('latin1', 1, 4), 'PNG');
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  assert.deepEqual([file[24], file[25], file[28]], [8, 6, 0], '8 bit RGBA, sırasız değil');
  const parts = [];
  for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x < 4 ? 0 : out[y * stride + x - 4];
      const b = y === 0 ? 0 : out[(y - 1) * stride + x];
      const c = x < 4 || y === 0 ? 0 : out[(y - 1) * stride + x - 4];
      const p = a + b - c;
      const near = [a, b, c].reduce((best, value) => (Math.abs(p - value) < Math.abs(p - best) ? value : best));
      out[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, near][filter];
    }
  }
  return { width, height, list: Array.from({ length: width * height }, (_, i) => [...out.subarray(i * 4, i * 4 + 4)]) };
}

test('bildirim simgesi 96×96, saydam zeminde bembeyaz', () => {
  const [, options] = config.plugins.find((plugin) => plugin[0] === 'expo-notifications');
  const icon = pixels(read(options.icon));
  assert.deepEqual([icon.width, icon.height], [96, 96]);
  assert.ok(icon.list.every(([r, g, b, alpha]) => alpha === 0 || (r === 255 && g === 255 && b === 255)));
  const full = icon.list.filter(([, , , alpha]) => alpha === 255).length;
  const empty = icon.list.filter(([, , , alpha]) => alpha === 0).length;
  // Android rengi atıp yalnızca saydamlığa bakar; zemini dolu simge düz bir kare görünür.
  assert.ok(empty > full && full > 1000, `dolu ${full}, boş ${empty}`);
  assert.equal(icon.list[0][3], 0);
});

test('kayıtlar ve fotoğraflar iCloud yedeğine girmez', () => {
  const linked = JSON.parse(run('node_modules/expo-modules-autolinking/bin/expo-modules-autolinking.js', 'resolve', '-p', 'apple', '--json'));
  const own = linked.modules.find(({ packageName }) => packageName === 'no-cloud-backup');
  assert.deepEqual(own?.appDelegateSubscribers, ['NoCloudBackupSubscriber'], 'iPhone sürümüne bağlı');

  const swift = read('modules/no-cloud-backup/ios/NoCloudBackupSubscriber.swift').toString();
  const kept = JSON.parse(swift.match(/folders = (\[.*\])/)[1]);
  const photo = saveNoteImage(new Uint8Array([1]), '.jpg').slice(Paths.document.uri.length).replace(/^\//, '');
  assert.ok(kept.includes(photo.split('/')[0]), photo);
  // Veritabanının klasörünü paket seçiyor; yeni sürümde değişirse burada görülsün.
  const [, database] = read('node_modules/expo-sqlite/ios/SQLiteModule.swift').toString().match(/documentDirectory\?\.appendingPathComponent\("(\w+)"\)/);
  assert.ok(kept.includes(database), database);
});

test('uygulama simgesi Android maskesinde kesilmez', () => {
  const icon = pixels(read(config.android.adaptiveIcon.foregroundImage));
  // Telefon simgeyi daire ya da yuvarlak kare keser; 108 birimin ortadaki 66 birimi her biçimde görünür.
  const safe = (icon.width * 66) / 108 / 2;
  const middle = icon.width / 2;
  const cut = icon.list.filter(
    ([, , , alpha], i) => alpha > 0 && Math.hypot((i % icon.width) + 0.5 - middle, Math.floor(i / icon.width) + 0.5 - middle) > safe
  );
  assert.equal(cut.length, 0);
  assert.ok(icon.list.some(([, , , alpha]) => alpha === 255));
});
