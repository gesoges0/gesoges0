// docs/data/github.json から、筋トレ・睡眠の草と同じ形の「開発の草」の SVG を作る。週の並べ方と描き方は kintore-grass.mjs を使う。
// github.json は公開プロフィールの草を写したもので、色の段階も GitHub が付けた値（level）をそのまま使う。
// 使い方: node scripts/github-grass.mjs [--end YYYY-MM-DD]（省略時は Asia/Tokyo の今日）→ docs/github-grass-{light,dark}.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES, grassStyle, parseEnd, renderGrassSvg, weekDates } from './kintore-grass.mjs';

// 返り値は weekDates と同じ並びの { date, count, level }。ページにない日は 0 件
export function githubCells(days, endDate) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  return weekDates(endDate).map((week) =>
    week.map((date) => {
      const { count, level } = byDate.get(date) ?? { count: 0, level: 0 };
      return { date, count, level };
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
