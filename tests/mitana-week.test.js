'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/mitana-week.mjs');

const item = (title, viewings, extra = {}) => ({
  title, series: '', genre_label: '映画', rating: null, url: null,
  viewings: viewings.map(([watched_on, service_name]) => ({ watched_on, service: 'x', service_name })),
  ...extra
});

// 2026-12-16 は水曜。その週は日曜 12/13 から
const TODAY = '2026-12-16';

test('週は日曜はじまりで、今日までの視聴を新しい順に並べる', async () => {
  const { weekViewings, weekStart } = await load;
  assert.equal(weekStart(TODAY), '2026-12-13');
  assert.equal(weekStart('2026-12-13'), '2026-12-13');
  assert.equal(weekStart('2026-12-19'), '2026-12-13');
  assert.equal(weekStart('2026-12-20'), '2026-12-20');
  const items = [
    item('先週の土曜', [['2026-12-12', 'Netflix']]),
    item('日曜', [['2026-12-13', 'Netflix']]),
    item('今日', [['2026-12-16', 'Hulu']]),
    item('未来', [['2026-12-17', 'Hulu']]),
    item('観たい', [])
  ];
  assert.deepEqual(weekViewings(items, TODAY).map((r) => r.item.title), ['今日', '日曜']);
});

test('表で並べ、同じ週に 2 回観た作品は 2 行になる', async () => {
  const { renderSection, ARCHIVE_URL } = await load;
  const items = [item('逆襲のシャア', [['2026-12-14', 'Netflix'], ['2026-12-16', 'dアニメストア']], {
    series: '機動戦士ガンダム', genre_label: 'アニメ', rating: 5, url: 'https://example.com/char'
  })];
  assert.equal(renderSection(items, TODAY), [
    '### 🎬 今週観た作品（12/13（日）〜12/16（水））',
    '',
    '| 観た日 | タイトル | シリーズ | ジャンル | サービス | 評価 |',
    '| --- | --- | --- | --- | --- | --- |',
    '| 12/16（水） | [逆襲のシャア](https://example.com/char) | 機動戦士ガンダム | アニメ | dアニメストア | ★★★★★ |',
    '| 12/14（月） | [逆襲のシャア](https://example.com/char) | 機動戦士ガンダム | アニメ | Netflix | ★★★★★ |',
    '',
    `[これまでに観た作品すべて（2 件）](${ARCHIVE_URL})`
  ].join('\n'));
});

test('シリーズ・リンク・評価がない作品は空のセルにする', async () => {
  const { renderSection } = await load;
  const out = renderSection([item('PERFECT DAYS', [['2026-12-15', 'Prime Video']])], TODAY);
  assert.ok(out.includes('\n| 12/15（火） | PERFECT DAYS |  | 映画 | Prime Video |  |\n'));
});

test('観ていない週は「まだありません」と出す', async () => {
  const { renderSection } = await load;
  assert.match(renderSection([], TODAY), /今週はまだありません。\n\n\[これまでに観た作品すべて（0 件）\]/);
});

test('タイトルの Markdown 記号と URL の括弧をエスケープする', async () => {
  const { renderSection } = await load;
  const out = renderSection([item('[推しの子] *特別編* | 前編', [['2026-12-15', 'ABEMA']], { url: 'https://example.com/a_(b)' })], TODAY);
  assert.ok(out.includes('| [\\[推しの子\\] \\*特別編\\* \\| 前編](https://example.com/a_%28b%29) |'));
});

test('README の目印の間だけを書き換え、目印がなければ止まる', async () => {
  const { replaceSection, START, END } = await load;
  const readme = `前\n${START}\n古い\n${END}\n後\n`;
  assert.equal(replaceSection(readme, '新しい'), `前\n${START}\n新しい\n${END}\n後\n`);
  assert.equal(replaceSection(replaceSection(readme, '新しい'), '新しい'), `前\n${START}\n新しい\n${END}\n後\n`);
  assert.throws(() => replaceSection('目印なし', 'x'));
});

test('README の今週観た作品の下に、すべての視聴の件数付きで一覧へのリンクを出す', async () => {
  const { renderSection, ARCHIVE_URL } = await load;
  const items = [item('先週', [['2026-12-01', 'Netflix'], ['2026-12-05', 'Netflix']]), item('観たい', [])];
  assert.ok(renderSection(items, TODAY).endsWith(`今週はまだありません。\n\n[これまでに観た作品すべて（2 件）](${ARCHIVE_URL})`));
});

test('一覧は年付きの日付で、すべての視聴を星の多い順（同じ星なら新しい順、評価なしは最後）に並べる', async () => {
  const { renderArchive } = await import('../scripts/mitana-archive.mjs');
  const items = [
    item('B', [['2025-12-31', 'Netflix'], ['2026-12-16', 'Hulu']], { rating: 3 }),
    item('A', [['2026-12-16', 'Netflix']]),
    item('C', [['2026-01-01', 'Hulu']], { rating: 5 }),
    item('観たい', [])
  ];
  const out = renderArchive(items);
  assert.match(out, /（3 作品・4 件、評価の高い順。同じ評価なら新しい順）/);
  const rows = out.split('\n').filter((l) => /^\| \d{4}\//.test(l));
  assert.deepEqual(rows, [
    '| 2026/1/1（木） | C |  | 映画 | Hulu | ★★★★★ |',
    '| 2026/12/16（水） | B |  | 映画 | Hulu | ★★★ |',
    '| 2025/12/31（水） | B |  | 映画 | Netflix | ★★★ |',
    '| 2026/12/16（水） | A |  | 映画 | Netflix |  |'
  ]);
  assert.match(renderArchive([]), /まだありません。\n$/);
});
