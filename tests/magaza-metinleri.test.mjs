import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const text = readFileSync(new URL('../docs/magaza/metinler.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const fields = [...text.matchAll(/^### (.+) \(en çok (\d+) (karakter|bayt).*\)\n(?:\n[^`#\n].*\n)?\n```\n([^`]+)\n```/gm)];

test('mağaza metinleri sınırları aşmaz', () => {
  assert.equal(fields.length, text.match(/^### /gm).length, 'her başlığın sınırı ve metni okundu');
  for (const [, name, limit, unit, value] of fields) {
    const size = unit === 'bayt' ? Buffer.byteLength(value) : value.length;
    assert.ok(size <= Number(limit), `${name}: ${size} / ${limit}`);
  }
});

test('anahtar kelimeler adı tekrarlamaz, boşluk harcamaz', () => {
  const field = (start) => fields.find(([, name]) => name.startsWith(start))[4];
  const words = field('Anahtar').split(',');
  const used = `${field('Ad')} ${field('Alt başlık')}`.toLocaleLowerCase('tr').split(/[\s,:]+/);
  assert.deepEqual(words.filter((word) => used.includes(word) || word !== word.trim() || word.length < 3), []);
});
