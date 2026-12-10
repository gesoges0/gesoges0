'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/kintore-charts.mjs');

const sets = (n, weight = 50, reps = 10) => Array.from({ length: n }, () => ({ weight, reps }));
const rec = (part, n, extra = {}) => ({ exercise: `${part}の種目`, part, bodyweight: false, sets: sets(n), ...extra });
const day = (date, records, cardio = []) => ({ date, workoutSeconds: null, records, cardio });
const json = (days, parts = ['胸', '背中', '脚']) => ({ version: 1, generatedAt: '2026-12-10T07:00:00+09:00', parts, days });

// 2026-12-10 は木曜。その週の月曜は 12/7、3 週前の月曜は 11/16、その週の日曜は 12/13
const END = '2026-12-10';

test('期間はページの既定「1か月」と同じ、月曜はじまりの 4 週（endDate の週の日曜まで）', async () => {
  const { chartRange } = await load;
  assert.deepEqual(chartRange(END), { start: '2026-11-16', end: '2026-12-13' });
  assert.deepEqual(chartRange('2026-12-07'), { start: '2026-11-16', end: '2026-12-13' });
  assert.deepEqual(chartRange('2026-12-13'), { start: '2026-11-16', end: '2026-12-13' });
});

test('毎日のセット数は期間内でセットのある日だけ。有酸素だけの日と期間外の日は入らない', async () => {
  const { chartData } = await load;
  const { dailySets } = chartData(json([
    day('2026-11-15', [rec('胸', 9)]),
    day('2026-11-16', [rec('胸', 3), rec('背中', 2)]),
    day('2026-11-20', [], [{ exercise: 'ジョギング', seconds: 600, km: 2, kcal: 100 }]),
    day('2026-12-10', [rec('脚', 4)])
  ]), END);
  assert.deepEqual(dailySets, [{ date: '2026-11-16', value: 5 }, { date: '2026-12-10', value: 4 }]);
});

test('積み上げは総ボリュームを parts の順に積み、自重の記録は 0、使われない部位と重量のない日は出さない', async () => {
  const { chartData } = await load;
  const { stack } = chartData(json([
    day('2026-11-16', [rec('脚', 1), rec('胸', 2)]),
    day('2026-11-17', [rec('背中', 3, { bodyweight: true, sets: [{ weight: null, reps: 10 }] })])
  ]), END);
  assert.deepEqual(stack.layers.map((l) => l.name), ['胸', '脚']);
  assert.deepEqual(stack.days, [{ date: '2026-11-16', values: [1000, 500] }]);
});

test('parts にない部位と 9 番目以降の部位は「その他」の層にまとまる', async () => {
  const { chartData } = await load;
  const parts = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const { stack } = chartData(json([day('2026-11-16', [rec('a', 1), rec('i', 1), rec('謎', 1)])], parts), END);
  assert.deepEqual(stack.layers, [{ name: 'a', slot: 0 }, { name: 'その他', slot: null }]);
  assert.deepEqual(stack.days[0].values, [500, 1000]);
});

test('部位ごとの横棒は多い順で、値が 0 の部位は出さない。2 枚は同じ高さになる', async () => {
  const { renderCharts } = await load;
  const out = renderCharts(json([
    day('2026-11-16', [rec('胸', 2), rec('背中', 5)]),
    day('2026-11-17', [rec('脚', 1, { bodyweight: true, sets: [{ weight: null, reps: 10 }] })])
  ]), END);
  const names = (svg) => [...svg.matchAll(/<text x="0" y="\d+">([^<]+)<\/text>/g)].map((m) => m[1]);
  assert.deepEqual(names(out['kintore-part-sets.svg']), ['背中', '胸', '脚']);
  assert.match(out['kintore-part-sets.svg'], /5セット/);
  assert.deepEqual(names(out['kintore-part-volume.svg']), ['背中', '胸']);
  assert.match(out['kintore-part-volume.svg'], /2,500 kg/);
  const height = (svg) => svg.match(/height="(\d+)"/)[1];
  assert.equal(height(out['kintore-part-sets.svg']), height(out['kintore-part-volume.svg']));
});

test('4 枚とも同じ入力からは同じ文字列になり、期間の記録がなければその旨を出す', async () => {
  const { renderCharts } = await load;
  const data = json([day('2026-11-16', [rec('胸', 2)])]);
  assert.deepEqual(renderCharts(data, END), renderCharts(data, END));
  const empty = renderCharts(json([]), END);
  assert.deepEqual(Object.keys(empty), ['kintore-daily-sets.svg', 'kintore-part-stack.svg', 'kintore-part-sets.svg', 'kintore-part-volume.svg']);
  for (const svg of Object.values(empty)) assert.match(svg, /この期間の記録はありません/);
});

test('部位名は SVG の文字としてエスケープする', async () => {
  const { renderCharts } = await load;
  const out = renderCharts(json([day('2026-11-16', [rec('<胸&>', 2)])], ['<胸&>']), END);
  for (const svg of Object.values(out)) assert.doesNotMatch(svg, /<胸/);
  assert.match(out['kintore-part-stack.svg'], /&lt;胸&amp;&gt;/);
});
