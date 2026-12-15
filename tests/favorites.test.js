'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/kintore-favorites.mjs');

const rec = (part, exercise, sets = 1) => ({ part, exercise, bodyweight: false, sets: Array.from({ length: sets }, () => ({ weight: 10, reps: 10 })) });
const day = (date, records) => ({ date, workoutSeconds: null, records, cardio: [] });

test('部位ごとに、やった日数の多い順に 3 つまで。同じ日の重複は 1 日、同数はセット数の多い順', async () => {
  const { favorites } = await load;
  const days = [
    day('2026-01-01', [rec('胸', 'A'), rec('胸', 'A'), rec('胸', 'B', 5), rec('胸', 'C')]),
    day('2026-01-02', [rec('胸', 'C'), rec('胸', 'D'), rec('背中', 'R')]),
    day('2026-01-03', [rec('胸', 'D')])
  ];
  const top = favorites(days);
  assert.deepEqual(top.get('胸').map((s) => [s.exercise, s.days]), [['C', 2], ['D', 2], ['B', 1]]);
  assert.deepEqual(top.get('背中').map((s) => s.exercise), ['R']);
  assert.deepEqual(top.get('脚'), []);
});

test('腕は三頭と二頭をまとめて順位を付ける', async () => {
  const { favorites } = await load;
  const days = [
    day('2026-01-01', [rec('三頭', 'T1'), rec('二頭', 'B1'), rec('二頭', 'B2')]),
    day('2026-01-02', [rec('三頭', 'T1'), rec('二頭', 'B1'), rec('三頭', 'T2')]),
    day('2026-01-03', [rec('三頭', 'T1')])
  ];
  assert.deepEqual(favorites(days).get('腕').map((s) => s.exercise), ['T1', 'B1', 'B2']);
});

test('表は決まった部位の順で、足りない枠は — 、種目名の Markdown 記号はエスケープする', async () => {
  const { renderSection } = await load;
  const md = renderSection([day('2026-01-01', [rec('三頭', 'Push|down'), rec('腹', 'Crunch')])]);
  const rows = md.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 部位') && !l.startsWith('| ---'));
  assert.deepEqual(rows.map((l) => l.split(' | ')[0].slice(2)), ['胸', '背中', '肩', '腕', '脚']);
  assert.match(md, /\| 腕 \| Push\\\|down \(1\) \| — \| — \|/);
  assert.doesNotMatch(md, /Crunch/);
  assert.match(md, /2026\/01\/01 からの記録/);
});

test('目印の間だけを書き換え、目印がなければ失敗する', async () => {
  const { replaceSection, START, END } = await load;
  assert.equal(replaceSection(`a\n${START}\nold\n${END}\nb`, 'new'), `a\n${START}\nnew\n${END}\nb`);
  assert.throws(() => replaceSection('no markers', 'x'));
});
