import assert from 'node:assert/strict';
import { test } from 'node:test';

import { computeGpa4 } from '@/lib/gpa';
import { app, newPhone, restart } from './helpers/app.mjs';

test('notu girilmemiş ders ortalamaya FF olarak karışmaz', async () => {
  await newPhone();
  await app().addCourse({ name: 'Matematik', ects: 5, letter: 'AA' });
  await app().addCourse({ name: 'Fizik', ects: 5, letter: 'AA' });

  await assert.rejects(app().addCourse({ name: 'Kimya', ects: 5 }));

  await restart();
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik', 'Matematik']);
  assert.equal(computeGpa4(app().courses), 4);
});
