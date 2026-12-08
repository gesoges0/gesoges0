'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { adapt, dayParts, monthSummary } = require('../docs/graphs.js');

const rec = (exercise, part, sets, bodyweight = false) => ({ exercise, part, bodyweight, sets: sets.map(([weight, reps]) => ({ weight, reps })) });
const jog = { exercise: 'ジョギング', seconds: 1800, km: 5, kcal: 300 };

const state = adapt({
  version: 1,
  parts: ['胸', '背中', '肩'],
  days: [
    { date: '2026-11-30', workoutSeconds: 3600, records: [rec('Bench Press', '胸', [[100, 5]])], cardio: [] },
    {
      date: '2026-12-01',
      workoutSeconds: 3720,
      records: [
        rec('Lat Pulldown（Wide Bar）', '背中', [[45, 10], [50, null]]),
        rec('Bench Press', '胸', [[60, 10], [70, 8]]),
        rec('Chin Up', '背中', [[null, 8], [null, 6]], true),
        rec('Bench Press', '胸', [[80, 3]])
      ],
      cardio: [jog]
    },
    { date: '2026-12-02', workoutSeconds: null, records: [], cardio: [jog] },
    { date: '2026-12-31', workoutSeconds: 1800, records: [rec('Shoulder Press', '肩', [[20, 12]]), rec('Bench Press', '胸', [[60, 10]])], cardio: [] },
    { date: '2027-01-01', workoutSeconds: 600, records: [rec('Bench Press', '胸', [[120, 1]])], cardio: [] }
  ]
});

test('カレンダーの日には、その日の部位を記録した順に重複なく出し、有酸素は最後に出す', () => {
  assert.deepEqual(dayParts(state, '2026-12-01'), ['背中', '胸', '有酸素']);
  assert.deepEqual(dayParts(state, '2026-12-31'), ['肩', '胸']);
});

test('有酸素だけの日は「有酸素」だけを出す', () => {
  assert.deepEqual(dayParts(state, '2026-12-02'), ['有酸素']);
});

test('月のまとめは、その月の日だけを数える（前後の月の 11/30・1/1 は入らない）', () => {
  const sum = monthSummary(state, '2026-12');
  assert.equal(sum.days, 3); // 12/1・12/2（有酸素だけ）・12/31
  assert.equal(sum.ms, (3720 + 1800) * 1000);
  assert.equal(sum.sets, (2 + 2 + 2 + 1) + (1 + 1));
  assert.equal(sum.reps, (10 + 0) + (10 + 8 + 3) + (8 + 6) + (12 + 10));
  assert.equal(sum.volume, 450 + (600 + 560 + 240) + 0 + (240 + 600));
});

test('自重のセットはボリューム 0 で、回数は数えるが kg/rep の分母には入れない', () => {
  const sum = monthSummary(state, '2026-12');
  const chin = sum.exercises.find((e) => e.name === 'Chin Up');
  assert.deepEqual([chin.sets, chin.reps, chin.volume, chin.weightedReps, chin.maxWeight], [2, 14, 0, 0, null]);
  assert.equal(sum.weightedReps, sum.reps - 14);
});

test('種目は総重量の多い順で、同じ日に 2 回あっても日数は 1 日と数える', () => {
  const sum = monthSummary(state, '2026-12');
  assert.deepEqual(sum.exercises.map((e) => e.name), ['Bench Press', 'Lat Pulldown（Wide Bar）', 'Shoulder Press', 'Chin Up']);
  const bench = sum.exercises[0];
  assert.deepEqual([bench.days, bench.sets, bench.reps, bench.volume, bench.maxWeight, bench.part], [2, 4, 31, 2000, 80, '胸']);
});

test('回数のないセットは重量があっても回数 0 として数える', () => {
  const lat = monthSummary(state, '2026-12').exercises.find((e) => e.name === 'Lat Pulldown（Wide Bar）');
  assert.deepEqual([lat.sets, lat.reps, lat.volume, lat.maxWeight], [2, 10, 450, 50]);
});

test('記録のない月は 0 日で種目もない', () => {
  const sum = monthSummary(state, '2026-10');
  assert.deepEqual([sum.days, sum.sets, sum.volume, sum.exercises.length], [0, 0, 0, 0]);
});
