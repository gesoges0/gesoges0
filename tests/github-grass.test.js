'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/github-grass.mjs');

const END = '2026-12-09';
const cellOf = (weeks, date) => weeks.flat().find((c) => c.date === date);

test('レベルは件数が 1 以上の日の四分位で決まり、0 件の日と記録のない日は 0', async () => {
  const { githubCells } = await load;
  // 1 以上の件数 [1, 2, 3, 4, 10, 20, 30, 40] → q1 = 2, q2 = 4, q3 = 20
  const counts = { '2026-12-01': 1, '2026-12-02': 2, '2026-12-03': 3, '2026-12-04': 4, '2026-12-05': 10, '2026-12-06': 20, '2026-12-07': 30, '2026-12-08': 40, '2026-12-09': 0 };
  const weeks = githubCells(Object.entries(counts).map(([date, count]) => ({ date, count })), END);
  assert.deepEqual(
    ['2026-11-30', ...Object.keys(counts)].map((date) => cellOf(weeks, date).level),
    [0, 1, 1, 2, 2, 3, 3, 4, 4, 0]
  );
});

test('しきい値は表示する 1 年の中だけで決め、endDate より後の日は入れない', async () => {
  const { githubCells } = await load;
  const weeks = githubCells([{ date: '2024-01-01', count: 1000 }, { date: '2026-12-08', count: 5 }, { date: '2026-12-10', count: 9 }], END);
  assert.equal(cellOf(weeks, '2026-12-08').level, 1);
  assert.equal(weeks.flat().filter((c) => c.level > 0).length, 1);
});

test('SVG は見出しが「開発の草」で、緑の段階を使い、マスの説明は件数', async () => {
  const { githubCells, GITHUB } = await load;
  const { renderGrassSvg } = await import('../scripts/kintore-grass.mjs');
  const weeks = githubCells([{ date: '2026-12-08', count: 45 }], END);
  for (const theme of ['light', 'dark']) {
    const svg = renderGrassSvg(weeks, { endDate: END, theme, kind: GITHUB });
    assert.match(svg, /<text class="title" x="0" y="15">開発の草<\/text>/);
    assert.match(svg, /<title>2026-12-08: 45件<\/title>/);
    assert.match(svg, /#216e39|#39d353/);
  }
});
