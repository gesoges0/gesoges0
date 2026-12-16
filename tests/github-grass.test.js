'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const calendar = import('../scripts/github-calendar.mjs');
const grass = import('../scripts/github-grass.mjs');

const END = '2026-12-09';
const cellOf = (weeks, date) => weeks.flat().find((c) => c.date === date);
const td = (id, date, level) =>
  `<td tabindex="0" data-ix="0" aria-selected="false" style="width: 10px" data-date="${date}" id="${id}" data-level="${level}" role="gridcell" data-view-component="true" class="ContributionCalendar-day"></td>`;
const tip = (id, text) => `<tool-tip id="tooltip-${id}" for="${id}" popover="manual" data-type="label" class="sr-only position-absolute">${text}</tool-tip>`;

test('プロフィールの草の HTML から、日付・件数・段階を日付順に取り出す', async () => {
  const { parseCalendar } = await calendar;
  const html = [
    td('d-1', '2026-12-08', 4), td('d-0', '2026-12-07', 0), td('d-2', '2026-12-09', 1),
    tip('d-0', 'No contributions on December 7th.'), tip('d-1', '98 contributions on December 8th.'), tip('d-2', '1 contribution on December 9th.')
  ].join('\n');
  assert.deepEqual(parseCalendar(html), [
    { date: '2026-12-07', count: 0, level: 0 },
    { date: '2026-12-08', count: 98, level: 4 },
    { date: '2026-12-09', count: 1, level: 1 }
  ]);
});

test('ツールチップのないマスがあれば、ページの形が変わったとみなして失敗する', async () => {
  const { parseCalendar } = await calendar;
  assert.throws(() => parseCalendar(td('d-0', '2026-12-07', 0)), /草のマスを読めません/);
});

test('段階は GitHub の値をそのまま使い、ページにない日は 0', async () => {
  const { githubCells } = await grass;
  const weeks = githubCells([{ date: '2026-12-08', count: 3, level: 4 }], END);
  assert.equal(weeks.length, 53);
  assert.deepEqual(cellOf(weeks, '2026-12-08'), { date: '2026-12-08', count: 3, level: 4 });
  assert.equal(cellOf(weeks, '2026-12-07').level, 0);
});

test('SVG は見出しが「開発の草」で、緑の段階を使い、マスの説明は件数', async () => {
  const { githubCells, GITHUB } = await grass;
  const { renderGrassSvg } = await import('../scripts/kintore-grass.mjs');
  const weeks = githubCells([{ date: '2026-12-08', count: 45, level: 3 }], END);
  for (const theme of ['light', 'dark']) {
    const svg = renderGrassSvg(weeks, { endDate: END, theme, kind: GITHUB });
    assert.match(svg, /<text class="title" x="0" y="15">開発の草<\/text>/);
    assert.match(svg, /<title>2026-12-08: 45件<\/title>/);
    assert.match(svg, /#216e39|#39d353/);
  }
});
