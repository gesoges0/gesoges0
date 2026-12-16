// docs/data/sleep.json から、筋トレの草と同じ形の「睡眠の草」の SVG を作る。週の並べ方と描き方は kintore-grass.mjs を使う。
// sleep.json は起床日ごとの睡眠時間（分）だけを持つ（公開リポジトリなので、就寝・起床の時刻は持たない）。
// 使い方: node scripts/sleep-grass.mjs [--end YYYY-MM-DD]（省略時は Asia/Tokyo の今日）→ docs/sleep-grass-{light,dark}.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THEMES, grassStyle, parseEnd, renderGrassSvg, weekDates } from './kintore-grass.mjs';

// レベルは睡眠時間の固定のしきい値で決める（筋トレの四分位と違い、何時間眠れたかがそのまま読めるように）。
// 記録なし → 0、5 時間未満 → 1、6 時間未満 → 2、7 時間未満 → 3、7 時間以上 → 4
const THRESHOLDS = [300, 360, 420];

export function levelOf(minutes) {
  if (minutes == null) return 0;
  return 1 + THRESHOLDS.filter((t) => minutes >= t).length;
}

// 返り値は weekDates と同じ並びの { date, minutes, level }。記録のない日の minutes は null
export function sleepCells(days, endDate) {
  const byDate = new Map(days.map((d) => [d.date, d.minutesAsleep]));
  return weekDates(endDate).map((week) =>
    week.map((date) => {
      const minutes = byDate.get(date) ?? null;
      return { date, minutes, level: levelOf(minutes) };
    })
  );
}

function cellTitle({ date, minutes }) {
  if (minutes == null) return `${date}: 記録なし`;
  return `${date}: ${Math.floor(minutes / 60)}時間${minutes % 60}分`;
}

// 筋トレ（赤）・GitHub（緑）と見分けるため、青の段階にする。明るさの段は筋トレの赤にそろえている
export const SLEEP = {
  title: '睡眠の草（Fitbit Airと連携）',
  cellTitle,
  ...grassStyle({
    light: '.l0 { fill: #ebedf0; } .l1 { fill: #9ec5f4; } .l2 { fill: #5b9be6; } .l3 { fill: #2e6cc0; } .l4 { fill: #173f7f; }\n',
    dark: '.l0 { fill: #161b22; } .l1 { fill: #1f4685; } .l2 { fill: #3a72c4; } .l3 { fill: #6fa3e8; } .l4 { fill: #b4d3f6; }\n'
  })
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const endDate = parseEnd(process.argv.slice(2));
  const docs = new URL('../docs/', import.meta.url);
  const { days } = JSON.parse(readFileSync(new URL('data/sleep.json', docs), 'utf8'));
  const weeks = sleepCells(days, endDate);
  for (const theme of THEMES) writeFileSync(new URL(`sleep-grass-${theme}.svg`, docs), renderGrassSvg(weeks, { endDate, theme, kind: SLEEP }));
}
