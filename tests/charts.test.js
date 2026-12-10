'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/kintore-charts.mjs');

const sets = (n, weight = 50, reps = 10) => Array.from({ length: n }, () => ({ weight, reps }));
const rec = (part, n, extra = {}) => ({ exercise: `${part}の種目`, part, bodyweight: false, sets: sets(n), ...extra });
const day = (date, records, cardio = []) => ({ date, workoutSeconds: null, records, cardio });
const json = (days, parts = ['胸', '背中', '脚']) => ({ version: 1, generatedAt: '2026-12-10T07:00:00+09:00', parts, days });

const END = '2026-12-10';

test('期間は草と同じ過去1年（endDate までの 365 日）', async () => {
  const { chartRange } = await load;
  assert.deepEqual(chartRange(END), { start: '2025-12-11', end: '2026-12-10' });
  assert.deepEqual(chartRange('2024-12-31'), { start: '2024-01-02', end: '2024-12-31' });
});

test('毎日のセット数は期間内でセットのある日だけ。有酸素だけの日と期間外の日は入らない', async () => {
  const { chartData } = await load;
  const { dailySets } = chartData(json([
    day('2025-12-10', [rec('胸', 9)]),
    day('2026-12-11', [rec('胸', 9)]),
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
  assert.deepEqual(names(out['kintore-part-sets-light.svg']), ['背中', '胸', '脚']);
  assert.match(out['kintore-part-sets-light.svg'], />5セット</);
  assert.deepEqual(names(out['kintore-part-volume-light.svg']), ['背中', '胸']);
  assert.match(out['kintore-part-volume-light.svg'], /2,500 kg/);
  const height = (svg) => svg.match(/height="(\d+)"/)[1];
  assert.equal(height(out['kintore-part-sets-light.svg']), height(out['kintore-part-volume-light.svg']));
});

test('見出しと説明に過去1年であることと日付の範囲を出す', async () => {
  const { renderCharts } = await load;
  for (const svg of Object.values(renderCharts(json([day('2026-11-16', [rec('胸', 2)])]), END))) {
    assert.match(svg, /class="title"[^>]*>[^<]*過去1年/);
    assert.match(svg, /2025\/12\/11〜2026\/12\/10/);
  }
});

test('4 枚とも同じ入力からは同じ文字列になり、期間の記録がなければその旨を出す', async () => {
  const { renderCharts } = await load;
  const data = json([day('2026-11-16', [rec('胸', 2)])]);
  assert.deepEqual(renderCharts(data, END), renderCharts(data, END));
  const empty = renderCharts(json([]), END);
  assert.deepEqual(Object.keys(empty).sort(), ['daily-sets', 'part-sets', 'part-stack', 'part-volume']
    .flatMap((n) => [`kintore-${n}-dark.svg`, `kintore-${n}-light.svg`]).sort());
  for (const svg of Object.values(empty)) assert.match(svg, /この期間の記録はありません/);
});

test('部位名は SVG の文字としてエスケープする', async () => {
  const { renderCharts } = await load;
  const out = renderCharts(json([day('2026-11-16', [rec('<胸&>', 2)])], ['<胸&>']), END);
  for (const svg of Object.values(out)) assert.doesNotMatch(svg, /<胸/);
  assert.match(out['kintore-part-stack-light.svg'], /&lt;胸&amp;&gt;/);
});

test('ライト用はライトの色だけ、ダーク用はダークの色で上書きする（OS の設定では切り替えない）', async () => {
  const { renderCharts } = await load;
  const out = renderCharts(json([day('2026-11-16', [rec('胸', 2)])]), END);
  for (const [name, svg] of Object.entries(out)) {
    assert.doesNotMatch(svg, /@media/, name);
    if (name.endsWith('-light.svg')) assert.doesNotMatch(svg, /#0d1117/, name);
    else assert.match(svg, /\.halo, \.ring \{ stroke: #0d1117; \}/, name);
  }
});
