import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { pickDay, reminderDays, savedDay, typeDay } from '@/lib/reminderDay';

beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2027-02-08T10:00:00') }));
afterEach(() => mock.timers.reset());

test('şeritten seçilen gün tarih alanını boş bırakır', () => {
  assert.deepEqual(pickDay('2027-02-10'), { day: '2027-02-10', typed: '' });
});

test('60 günden ilerideki sınavın tarihi yazılır, noktalar kendiliğinden gelir', () => {
  assert.deepEqual(typeDay('31052027'), { day: '2027-05-31', typed: '31.05.2027' });
  assert.equal(reminderDays(null).includes('2027-05-31'), false);
});

test('tarih yarım ya da hatalıysa gün belli değildir', () => {
  assert.deepEqual(typeDay('3105'), { day: null, typed: '31.05' });
  assert.deepEqual(typeDay('31022027'), { day: null, typed: '31.02.2027' });
  assert.deepEqual(typeDay(''), { day: null, typed: '' });
});

test('kayıtlı günü şeritte olmayan ileri tarih yazılı açılır, geçmiş gün şeridin başında durur', () => {
  assert.deepEqual(savedDay('2027-06-13'), { day: '2027-06-13', typed: '13.06.2027' });
  assert.deepEqual(savedDay('2027-02-20'), { day: '2027-02-20', typed: '' });
  assert.deepEqual(savedDay('2027-01-05'), { day: '2027-01-05', typed: '' });
  assert.deepEqual(reminderDays('2027-01-05').slice(0, 2), ['2027-01-05', '2027-02-08']);
  assert.equal(reminderDays('2027-06-13')[0], '2027-02-08');
});
