// 公開プロフィールの草（https://github.com/users/<login>/contributions）の HTML から、日ごとの件数と色の段階を取り出す。
// プロフィールに出ている草をそのまま写すため、件数と段階（data-level）は GitHub が付けた値を使う。
// 使い方: node scripts/github-calendar.mjs <contributions.html> → docs/data/github.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DAY_RE = /<td\b[^>]*\bclass="ContributionCalendar-day"[^>]*>/g;
const TIP_RE = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g;
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

// 返り値は日付順の { date, count, level }。マスとツールチップが対応しないときは、ページの形が変わったとみなして失敗する
export function parseCalendar(html) {
  const counts = new Map();
  for (const [, id, text] of html.matchAll(TIP_RE)) {
    const m = text.match(/^(No|\d+) contributions? on /);
    if (m) counts.set(id, m[1] === 'No' ? 0 : Number(m[1]));
  }
  const days = [...html.matchAll(DAY_RE)].map(([tag]) => {
    const id = attr(tag, 'id');
    const date = attr(tag, 'data-date');
    const level = Number(attr(tag, 'data-level'));
    if (!counts.has(id) || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !(level >= 0 && level <= 4)) {
      throw new Error(`草のマスを読めません: ${tag}`);
    }
    return { date, count: counts.get(id), level };
  });
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const days = parseCalendar(readFileSync(process.argv[2], 'utf8'));
  if (days.length < 360) throw new Error(`草のマスが少なすぎます: ${days.length}`);
  writeFileSync(new URL('../docs/data/github.json', import.meta.url), JSON.stringify({ version: 1, days }) + '\n');
}
