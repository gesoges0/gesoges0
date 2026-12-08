'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { adapt, historyRows } = require('../docs/graphs.js');

const rec = (exercise, part, sets, bodyweight = false) => ({ exercise, part, bodyweight, sets: sets.map(([weight, reps]) => ({ weight, reps })) });

const rows = historyRows(adapt({
  version: 1,
  parts: ['胸', '背中'],
  days: [
    { date: '2026-11-30', workoutSeconds: 3720, records: [rec('Bench Press', '胸', [[60, 10], [70, 8], [null, 5], [80, null]])], cardio: [] },
    {
      date: '2026-12-01',
      workoutSeconds: null,
      records: [rec('Chin Up', '背中', [[null, 8], [null, 6]], true), rec('Lat Pulldown（Wide Bar）', '背中', [[45, 10]])],
      cardio: [{ exercise: 'ジョギング', seconds: 1935, km: 4, kcal: 400 }]
    },
    { date: '2026-12-02', workoutSeconds: null, records: [], cardio: [{ exercise: 'ウォーキング', seconds: null, km: 2.5, kcal: null }] }
  ]
}));

test('新しい日が先に並び、日付は「YYYY/M/D（曜）」で出す', () => {
  assert.deepEqual(rows.map((r) => r.label), ['2026/12/2（水）', '2026/12/1（火）', '2026/11/30（月）']);
});

test('セット数は筋トレだけを数え、種目名は有酸素も含めて「、」でつなぐ', () => {
  const day = rows[1];
  assert.equal(day.sets, 3);
  assert.equal(day.detail, 'Chin Up、Lat Pulldown（Wide Bar）、ジョギング');
  assert.deepEqual(day.cardio, [{ exercise: 'ジョギング', text: '32分15秒 ・ 4 km ・ 400 kcal' }]);
});

test('セットは「60×10　70×8」で、重量なしは「-」、自重の記録は「自重」と出す', () => {
  assert.equal(rows[2].records[0].sets, '60×10　70×8　-×5　80×-');
  assert.deepEqual(rows[1].records[0], { exercise: 'Chin Up', part: '背中', sets: '自重×8　自重×6' });
});

test('筋トレ時間は記録があるときだけ出す', () => {
  assert.equal(rows[2].workout, '1時間2分');
  assert.equal(rows[1].workout, null);
});

test('有酸素だけの日は、有酸素の種目名を出し、セット数は 0', () => {
  const day = rows[0];
  assert.equal(day.detail, 'ウォーキング');
  assert.equal(day.sets, 0);
  assert.deepEqual(day.records, []);
  assert.deepEqual(day.cardio, [{ exercise: 'ウォーキング', text: '2.5 km' }]);
});
