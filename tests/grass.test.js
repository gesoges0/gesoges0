'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/kintore-grass.mjs');

const rec = (n) => ({ exercise: 'Bench Press', part: '胸', bodyweight: false, sets: Array.from({ length: n }, () => ({ weight: 60, reps: 10 })) });
const day = (date, sets, cardio = false) => ({
  date,
  workoutSeconds: null,
  records: sets ? [rec(sets)] : [],
  cardio: cardio ? [{ exercise: 'ジョギング', seconds: 1800, km: 5, kcal: 300 }] : []
});
const cellOf = (weeks, date) => weeks.flat().find((c) => c.date === date);

// 2026-12-09 は水曜。その週の日曜は 12/6、52 週前の日曜は 2025-12-07
const END = '2026-12-09';

test('53 列で、各列は日曜はじまり。最後の列は endDate の週で endDate が最後のマス', async () => {
  const { grassCells } = await load;
  const weeks = grassCells([], END);
  assert.equal(weeks.length, 53);
  assert.equal(weeks[0][0].date, '2025-12-07');
  for (const week of weeks) assert.equal(new Date(`${week[0].date}T00:00:00Z`).getUTCDay(), 0);
  for (const week of weeks.slice(0, -1)) assert.equal(week.length, 7);
  assert.deepEqual(weeks.at(-1).map((c) => c.date), ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']);
});

test('endDate が土曜なら最後の列は 7 マスそろう', async () => {
  const { grassCells } = await load;
  const weeks = grassCells([], '2026-12-12');
  assert.equal(weeks.at(-1).length, 7);
  assert.equal(weeks.flat().at(-1).date, '2026-12-12');
});

test('レベルは、セット数が 1 以上の日のセット数の四分位で決まり、同じセット数は同じレベル', async () => {
  const { grassCells } = await load;
  // 1 以上のセット数 [8, 15, 25, 28, 30, 31, 33, 33, 38, 60, 63] → q1 = 25, q2 = 31, q3 = 38
  const counts = { '2026-11-26': 31, '2026-11-27': 28, '2026-11-28': 33, '2026-11-30': 33, '2026-12-01': 30, '2026-12-02': 15, '2026-12-03': 38, '2026-12-04': 25, '2026-12-05': 63, '2026-12-08': 60, '2026-12-09': 8 };
  const weeks = grassCells(Object.entries(counts).map(([date, n]) => day(date, n)), END);
  const levels = Object.fromEntries(Object.keys(counts).map((date) => [date, cellOf(weeks, date).level]));
  assert.deepEqual(levels, { '2026-11-26': 2, '2026-11-27': 2, '2026-11-28': 3, '2026-11-30': 3, '2026-12-01': 2, '2026-12-02': 1, '2026-12-03': 3, '2026-12-04': 1, '2026-12-05': 4, '2026-12-08': 4, '2026-12-09': 1 });
});

test('有酸素だけの日はレベル 1、記録のない日はレベル 0', async () => {
  const { grassCells } = await load;
  const weeks = grassCells([day('2026-12-01', 0, true), day('2026-12-02', 50), day('2026-12-03', 10, true)], END);
  assert.deepEqual(cellOf(weeks, '2026-12-01'), { date: '2026-12-01', sets: 0, cardio: true, level: 1 });
  assert.equal(cellOf(weeks, '2026-12-04').level, 0);
  assert.equal(weeks.flat().filter((c) => c.level > 0).length, 3);
});

test('記録が 1 日だけならレベル 1', async () => {
  const { grassCells } = await load;
  assert.equal(cellOf(grassCells([day('2026-12-01', 40)], END), '2026-12-01').level, 1);
});

test('ウィンドウの外の日はマスにもしきい値にも入らない', async () => {
  const { grassCells } = await load;
  const inside = [day('2026-12-01', 10), day('2026-12-02', 20), day('2026-12-03', 30), day('2026-12-04', 40)];
  const outside = [day('2025-12-06', 1000), day('2026-12-10', 1000), day('2027-01-01', 1000)];
  const weeks = grassCells([...outside, ...inside], END);
  assert.deepEqual(weeks, grassCells(inside, END));
  assert.equal(cellOf(weeks, '2026-12-10'), undefined);
  assert.equal(cellOf(weeks, '2026-12-04').level, 4);
});

test('SVG は同じ入力で同じ文字列になり、スクリプトや外部参照を含まない', async () => {
  const { grassCells, renderGrassSvg } = await load;
  const weeks = grassCells([day('2026-12-01', 30), day('2026-12-02', 0, true)], END);
  const svg = renderGrassSvg(weeks, { endDate: END });
  assert.equal(renderGrassSvg(grassCells([day('2026-12-01', 30), day('2026-12-02', 0, true)], END), { endDate: END }), svg);
  assert.doesNotMatch(svg, /<script|href=|url\(|@import/i);
  assert.match(svg, /過去1年で 2 日/);
  assert.match(svg, /<title>2026-12-01: 30セット<\/title>/);
  assert.match(svg, /<title>2026-12-02: 有酸素<\/title>/);
  assert.match(svg, /<title>2026-12-03: 記録なし<\/title>/);
  assert.equal((svg.match(/<title>/g) ?? []).length, 52 * 7 + 4);
});

test('月の見出しは日曜がその月に入った最初の列に出し、列が 3 つに満たない両端の月は出さない', async () => {
  const { grassCells, renderGrassSvg } = await load;
  const svg = renderGrassSvg(grassCells([], END), { endDate: END });
  const monthsOf = (x) => [...x.matchAll(/>(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)</g)].map((m) => m[1]);
  const months = monthsOf(svg);
  // 最初の列（2025-12-07）の 12 月は 4 列あるので出る。最後の列（2026-12-06）の 12 月は 1 列なので出さない（GitHub も同じ）
  assert.deepEqual(months, ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
  const svg2 = renderGrassSvg(grassCells([], '2026-12-26'), { endDate: '2026-12-26' });
  // 最初の列は 2025-12-28。次の 1 月（2026-01-04）まで 1 列しかないので 12 月は出さない
  assert.deepEqual(monthsOf(svg2), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
});

test('ライト用はライトの色だけ、ダーク用はダークの色で上書きする（OS の設定では切り替えない）', async () => {
  const { grassCells, renderGrassSvg } = await load;
  const weeks = grassCells([day('2026-12-01', 30)], END);
  const light = renderGrassSvg(weeks, { endDate: END });
  const dark = renderGrassSvg(weeks, { endDate: END, theme: 'dark' });
  assert.equal(renderGrassSvg(weeks, { endDate: END, theme: 'light' }), light);
  for (const svg of [light, dark]) assert.doesNotMatch(svg, /@media/);
  assert.doesNotMatch(light, /#161b22/);
  assert.match(dark, /\.l0 \{ fill: #161b22; \}/);
  assert.equal(dark.replace(/<style>[\s\S]*<\/style>/, ''), light.replace(/<style>[\s\S]*<\/style>/, ''));
});
