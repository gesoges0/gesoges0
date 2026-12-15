// docs/data/mitana.json から「今週観た作品」を Markdown にして、README.md の目印の間を書き換える。
// 週は筋トレメモ（kintore-memo のカレンダーと README の草）に合わせて日曜はじまりで、今日（Asia/Tokyo）までの視聴を新しい順に表で並べる。同じ週に 2 回観た作品は 2 行になる。
// 使い方: node scripts/mitana-week.mjs [--today YYYY-MM-DD]（省略時は Asia/Tokyo の今日）
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DAY_MS = 86400000;
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
export const START = '<!-- mitana:start -->';
export const END = '<!-- mitana:end -->';

const toMs = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (ms) => new Date(ms).toISOString().slice(0, 10);

export function weekStart(today) {
  const ms = toMs(today);
  return toDate(ms - new Date(ms).getUTCDay() * DAY_MS);
}

// すべての視聴を新しい順に。同じ作品を 2 回観たら 2 行
export function allViewings(items) {
  const rows = items.flatMap((item) => item.viewings.map((v) => ({ item, date: v.watched_on, service: v.service_name })));
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.item.title.localeCompare(b.item.title, 'ja'));
}

export function weekViewings(items, today) {
  const from = weekStart(today);
  return allViewings(items).filter((r) => r.date >= from && r.date <= today);
}

const escapeText = (s) => s.replace(/[\\`*_[\]<>|#]/g, (c) => `\\${c}`);
const escapeUrl = (s) => s.replace(/[()\s<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);

function label(date) {
  const d = new Date(toMs(date));
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEKDAYS[d.getUTCDay()]}）`;
}

// 年をまたぐ一覧用
export function fullLabel(date) {
  return `${date.slice(0, 4)}/${label(date)}`;
}

export function row({ item, date, service }, dateLabel = label) {
  const title = escapeText(item.title);
  const cells = [
    dateLabel(date),
    item.url ? `[${title}](${escapeUrl(item.url)})` : title,
    escapeText(item.series),
    item.genre_label,
    escapeText(service),
    item.rating ? '★'.repeat(item.rating) : ''
  ];
  return `| ${cells.join(' | ')} |`;
}

export const TABLE_HEAD = '| 観た日 | タイトル | シリーズ | ジャンル | サービス | 評価 |\n| --- | --- | --- | --- | --- | --- |';

export const ARCHIVE_URL = 'https://github.com/gesoges0/gesoges0/blob/main/archive/mitana.md';

export function renderSection(items, today) {
  const rows = weekViewings(items, today);
  const heading = `### 🎬 今週観た作品（${label(weekStart(today))}〜${label(today)}）`;
  const body = rows.length ? [TABLE_HEAD, ...rows.map((r) => row(r))].join('\n') : '今週はまだありません。';
  // プロフィールの README では相対リンクがリポジトリを指さないので、絶対 URL にする
  const link = `[これまでに観た作品すべて（${allViewings(items).length} 件）](${ARCHIVE_URL})`;
  return `${heading}\n\n${body}\n\n${link}`;
}

export function replaceSection(readme, section) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end < start) throw new Error(`README.md に ${START} と ${END} がありません`);
  return `${readme.slice(0, start + START.length)}\n${section}\n${readme.slice(end)}`;
}

function todayInTokyo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--today');
  const today = i === -1 ? todayInTokyo() : process.argv[i + 1];
  const root = new URL('..', import.meta.url);
  const dataPath = new URL('docs/data/mitana.json', root);
  const items = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, 'utf8')).items : [];
  const readmePath = new URL('README.md', root);
  writeFileSync(readmePath, replaceSection(readFileSync(readmePath, 'utf8'), renderSection(items, today)));
}
