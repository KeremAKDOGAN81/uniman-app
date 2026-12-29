import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type } from '@/constants/typography';

/** Hanken Grotesk'in ölçüleri, yazı boyuna oranla: satırın üstü ve altı, "g" ve "ş"nin inişi, "İ"nin tepesi. */
const FONT = { ascent: 1, descent: 0.303, lowest: 0.214, highest: 0.901 };

/** Android 14 ve sonrasında büyük yazı: küçük boylar daha çok büyür. Tablolar FontScaleConverterFactory'den. */
const SP = [8, 10, 12, 14, 18, 20, 24, 30, 100];
const SCALES = {
  1: SP,
  1.15: [9.2, 11.5, 13.8, 16.4, 19.8, 21.8, 25.2, 30, 100],
  1.3: [10.4, 13, 15.6, 18.8, 21.6, 23.6, 26.4, 30, 100],
  1.5: [12, 15, 18, 22, 24, 26, 28, 30, 100],
  1.8: [14.4, 18, 21.6, 24.4, 27.6, 30.8, 32.8, 34.8, 100],
  2: [16, 20, 24, 26, 30, 34, 36, 38, 100],
};
const DENSITIES = [2, 2.625, 2.75, 3, 3.5];

function toDp(sp, scale) {
  const at = SP.findIndex((size) => size >= sp);
  const ratio = (sp - SP[at - 1]) / (SP[at] - SP[at - 1]);
  return SCALES[scale][at - 1] + (SCALES[scale][at] - SCALES[scale][at - 1]) * ratio;
}

/** React Native satırı verilen yüksekliğe getirirken harfin üstünden ve altından kesilen piksel. */
function cut({ fontSize, lineHeight }, scale, density) {
  const size = toDp(fontSize, scale) * density;
  const ascent = Math.round(FONT.ascent * size);
  const descent = Math.round(FONT.descent * size);
  const leading = Math.ceil(toDp(lineHeight, scale) * density) - ascent - descent;
  const below = FONT.lowest * size - (descent + Math.floor(leading / 2));
  const above = FONT.highest * size - (ascent + Math.ceil(leading / 2));
  return Math.max(below, above);
}

test('büyük yazıda harflerin altı ve üstü kesilmez', () => {
  const cuts = [];
  // `figure` yalnızca rakam yazar, satırın altına inen harfi yok.
  for (const [name, style] of Object.entries(type).filter(([key]) => key !== 'figure')) {
    for (const scale of Object.keys(SCALES)) {
      const worst = Math.max(...DENSITIES.map((density) => cut(style, scale, density)));
      if (worst >= 1) cuts.push(`${name}, yazı ${scale}: ${worst.toFixed(1)} piksel`);
    }
  }
  assert.deepEqual(cuts, []);
});
