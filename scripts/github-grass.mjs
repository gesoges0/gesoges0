// docs/data/github.json から、筋トレ・睡眠の草と同じ形の「開発の草」の SVG を作る。週の並べ方と描き方は kintore-grass.mjs を使う。
// github.json は GitHub の contribution calendar の日ごとの件数だけを持つ（github-fetch.yml が毎日取得する）。
// 使い方: node scripts/github-grass.mjs [--end YYYY-MM-DD]（省略時は Asia/Tokyo の今日）→ docs/github-grass-{light,dark}.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES, grassStyle, parseEnd, quartiles, renderGrassSvg, weekDates } from './kintore-grass.mjs';

// レベルは GitHub の草と同じく、件数が 1 以上の日の件数の四分位で決める（kintore-grass.mjs と同じ quartiles）。
// 件数 0 → 0、q1 以下 → 1、q2 以下 → 2、q3 以下 → 3、それより多い → 4
export function levelOf(count, [q1, q2, q3]) {
  if (count === 0) return 0;
  if (count <= q1) return 1;
  if (count <= q2) return 2;
  if (count <= q3) return 3;
  return 4;
}

// 返り値は weekDates と同じ並びの { date, count, level }
export function githubCells(days, endDate) {
  const weeks = weekDates(endDate);
  const firstDate = weeks[0][0];
  const byDate = new Map(days.filter((d) => d.date >= firstDate && d.date <= endDate).map((d) => [d.date, d.count]));
  const q = quartiles([...byDate.values()].filter((n) => n > 0));
  return weeks.map((week) =>
    week.map((date) => {
      const count = byDate.get(date) ?? 0;
      return { date, count, level: levelOf(count, q) };
    })
  );
}

const cellTitle = ({ date, count }) => `${date}: ${count}件`;

// GitHub の草と同じ緑の段階
export const GITHUB = {
  title: '開発の草',
  cellTitle,
  ...grassStyle({
    light: '.l0 { fill: #ebedf0; } .l1 { fill: #9be9a8; } .l2 { fill: #40c463; } .l3 { fill: #30a14e; } .l4 { fill: #216e39; }\n',
    dark: '.l0 { fill: #161b22; } .l1 { fill: #0e4429; } .l2 { fill: #006d32; } .l3 { fill: #26a641; } .l4 { fill: #39d353; }\n'
  })
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const endDate = parseEnd(process.argv.slice(2));
  const docs = new URL('../docs/', import.meta.url);
  const { days } = JSON.parse(readFileSync(new URL('data/github.json', docs), 'utf8'));
  const weeks = githubCells(days, endDate);
  for (const theme of THEMES) writeFileSync(new URL(`github-grass-${theme}.svg`, docs), renderGrassSvg(weeks, { endDate, theme, kind: GITHUB }));
}
