import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { resolveCourse } from '@/lib/courseChoice';
import { app, newPhone, setNow } from './helpers/app.mjs';

beforeEach(async () => {
  setNow('2026-10-01T10:00:00');
  await newPhone();
});

test('yazılan ad dersi bulur ya da açar, boş ad ders açmaz', async () => {
  const { courseId } = await resolveCourse({ courseId: null, name: ' Fizik ' });
  assert.deepEqual(await resolveCourse({ courseId: null, name: 'fizik' }), { courseId, repeats: null });
  assert.deepEqual(await resolveCourse({ courseId: null, name: '  ' }), { courseId: null, repeats: null });
  assert.deepEqual(app().courses.map((course) => course.name), ['Fizik']);
});

test('tekrar yalnızca yeni açılan derste sorulur', async () => {
  const guz = await app().ensureCourse('Fizik');
  await app().startTerm({ name: '2026-2027 Bahar', startsOn: null, endsOn: null });
  const first = await resolveCourse({ courseId: null, name: 'Fizik' });
  assert.equal(first.repeats?.id, guz.id);
  assert.equal((await resolveCourse({ courseId: null, name: 'Fizik' })).repeats, null);
});
