import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { answer, ask, quietAnswer, useAsk } from '@/lib/ask';

const sira = () => useAsk.getState().queue;
beforeEach(() => useAsk.setState({ queue: [] }));

test('sorular sırayla gösterilir, cevap yalnız ekrandakini kapatır', () => {
  const olan = [];
  ask('Birinci', '', [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Tamam', onPress: () => olan.push('birinci') }]);
  ask('İkinci', '');
  const [birinci, ikinci] = sira();
  answer(ikinci.id, ikinci.answers[0]);
  assert.equal(sira().length, 2);
  answer(birinci.id, birinci.answers[1]);
  answer(birinci.id, birinci.answers[1]);
  assert.deepEqual(olan, ['birinci']);
  assert.deepEqual(sira().map((soru) => soru.title), ['İkinci']);
});

test('cevap yeni bir soru sorabilir', () => {
  ask('Silinsin mi?', '', [{ text: 'Sil', style: 'destructive', onPress: () => ask('Silindi', '') }]);
  answer(sira()[0].id, sira()[0].answers[0]);
  assert.deepEqual(sira().map((soru) => soru.title), ['Silindi']);
});

test('geri tuşu silme gibi bir işi başlatmaz', () => {
  const sil = { text: 'Sil', style: 'destructive' };
  const vazgec = { text: 'Vazgeç', style: 'cancel' };
  assert.equal(quietAnswer({ answers: [vazgec, sil] }), vazgec);
  assert.equal(quietAnswer({ answers: [sil, { text: 'Başka' }] }), null);
  assert.equal(quietAnswer({ answers: [{ text: 'Tamam' }] }).text, 'Tamam');
});
