'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/sleep-grass.mjs');

const END = '2026-12-09';
const cellOf = (weeks, date) => weeks.flat().find((c) => c.date === date);

test('レベルは睡眠時間の固定のしきい値（5・6・7 時間）で決まり、記録のない日は 0', async () => {
  const { sleepCells } = await load;
  const days = [
    { date: '2026-12-01', minutesAsleep: 299 },
    { date: '2026-12-02', minutesAsleep: 300 },
    { date: '2026-12-03', minutesAsleep: 359 },
    { date: '2026-12-04', minutesAsleep: 360 },
    { date: '2026-12-05', minutesAsleep: 419 },
    { date: '2026-12-06', minutesAsleep: 420 }
  ];
  const weeks = sleepCells(days, END);
  assert.deepEqual(
    ['2026-11-30', ...days.map((d) => d.date)].map((date) => cellOf(weeks, date).level),
    [0, 1, 2, 2, 3, 3, 4]
  );
});

test('並びは筋トレの草と同じ 53 週・日曜はじまりで、endDate より後の記録は入れない', async () => {
  const { sleepCells } = await load;
  const weeks = sleepCells([{ date: '2026-12-10', minutesAsleep: 480 }], END);
  assert.equal(weeks.length, 53);
  assert.equal(weeks[0][0].date, '2025-12-07');
  assert.equal(weeks.flat().at(-1).date, END);
  assert.equal(weeks.flat().filter((c) => c.level > 0).length, 0);
});

test('SVG は見出しが「睡眠の草（Fitbit Airと連携）」で、青の段階を使い、マスの説明は睡眠時間だけ', async () => {
  const { sleepCells, SLEEP } = await load;
  const { renderGrassSvg } = await import('../scripts/kintore-grass.mjs');
  const weeks = sleepCells([{ date: '2026-12-08', minutesAsleep: 345 }], END);
  for (const theme of ['light', 'dark']) {
    const svg = renderGrassSvg(weeks, { endDate: END, theme, kind: SLEEP });
    assert.match(svg, /<text class="title" x="0" y="15">睡眠の草（Fitbit Airと連携）<\/text>/);
    assert.match(svg, /過去1年で 1 日/);
    assert.match(svg, /<title>2026-12-08: 5時間45分<\/title>/);
    assert.match(svg, /<title>2026-12-07: 記録なし<\/title>/);
    assert.doesNotMatch(svg, /#bf2e2d|#e5605e/);
  }
});
