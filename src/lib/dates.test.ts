import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDaysIso,
  classifyTaskDueDate,
  diffDaysIso,
  formatExamHeroDate,
  normalizeDateStr,
  todayStr,
  tomorrowStr,
} from './dates.ts';
import { getSchoolYearEndUtcIso } from './reminders.ts';

test('todayStr returns local calendar date in Africa/Casablanca even when UTC differs', () => {
  // 23:30 UTC on Dec 6 is 00:30 on Dec 7 in Africa/Casablanca (UTC+1).
  const utcLateNight = new Date('2026-12-06T23:30:00Z');
  assert.equal(todayStr('Africa/Casablanca', utcLateNight), '2026-12-07');
  assert.equal(tomorrowStr('Africa/Casablanca', utcLateNight), '2026-12-08');
});

test('todayStr equals Intl local date in Africa/Casablanca right now', () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Casablanca',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const expected = `${byType.year}-${byType.month}-${byType.day}`;

  assert.equal(todayStr('Africa/Casablanca'), expected);
  assert.equal(tomorrowStr('Africa/Casablanca'), addDaysIso(expected, 1));
});

test('grouping and LyoumPage home filter include tasks due today', () => {
  const today = todayStr('Africa/Casablanca');
  const tomorrow = tomorrowStr('Africa/Casablanca');
  const yesterday = addDaysIso(today, -1);

  assert.equal(classifyTaskDueDate(today, today), 'today');
  assert.equal(classifyTaskDueDate(tomorrow, today), 'tomorrow');
  assert.equal(classifyTaskDueDate(yesterday, today), 'overdue');

  const sampleTasks = [
    { id: '1', due_date: today, done: false },
    { id: '2', due_date: today, done: true },
    { id: '3', due_date: yesterday, done: false },
    { id: '4', due_date: yesterday, done: true },
    { id: '5', due_date: tomorrow, done: false },
  ];

  const homeVisible = sampleTasks.filter((task) => {
    const due = normalizeDateStr(task.due_date);
    return (!task.done && due <= today) || (task.done && due === today);
  });

  assert.deepEqual(
    homeVisible.map((task) => task.id),
    ['1', '2', '3'],
  );
});

test('exam date difference and French hero date formatting', () => {
  assert.equal(diffDaysIso('2026-12-18', '2026-12-06'), 12);
  assert.equal(formatExamHeroDate('2026-12-18'), 'Ven. 18 déc. 2026');
});

test('getSchoolYearEndUtcIso resolves end of day in Africa/Casablanca', () => {
  // June 30, 2027 in Africa/Casablanca is UTC+1 -> 23:59:59 local = 22:59:59Z
  assert.equal(getSchoolYearEndUtcIso('2027-06-30'), '2027-06-30T22:59:59.000Z');
  assert.equal(getSchoolYearEndUtcIso('invalid'), null);
});
