// docs/data/kintore.json から、GitHub の草（contribution graph）と同じ形の SVG を作る。
// README の <picture> で GitHub のテーマに合わせて出し分けるので、ライト用とダーク用を別のファイルにする（スクリプトも外部参照も使わない）。
// 使い方: node scripts/kintore-grass.mjs [--end YYYY-MM-DD]（省略時は Asia/Tokyo の今日）→ docs/kintore-grass-{light,dark}.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WEEKS = 53;
const DAY_MS = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const toMs = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (ms) => new Date(ms).toISOString().slice(0, 10);

// 1 日の活動量 = 筋トレのセット数。有酸素だけの日も「記録あり」として草を生やす
function activity(day) {
  return {
    sets: day.records.reduce((sum, r) => sum + r.sets.length, 0),
    cardio: day.cardio.length > 0
  };
}

// しきい値はウィンドウ内の「セット数が 1 以上の日」のセット数の四分位（最近接順位法: 昇順 n 件の ceil(p*n) 番目）。
// レベルは sets <= q1 → 1, <= q2 → 2, <= q3 → 3, それより多い → 4。比較は「以下」なので同じセット数の日は必ず同じレベル。
// 件数が少なくて四分位が重なると上のレベルが空く（1 日だけ・全部同じセット数なら全部レベル 1）。
// セット数 0 で有酸素がある日はレベル 1、記録がない日はレベル 0。
function quartiles(counts) {
  const sorted = [...counts].sort((a, b) => a - b);
  return [0.25, 0.5, 0.75].map((p) => sorted[Math.ceil(p * sorted.length) - 1]);
}

function levelOf(sets, cardio, [q1, q2, q3]) {
  if (sets === 0) return cardio ? 1 : 0;
  if (sets <= q1) return 1;
  if (sets <= q2) return 2;
  if (sets <= q3) return 3;
  return 4;
}

// 週は日曜はじまり。最後の列は endDate を含む週で、endDate より後の日は入れない。
// 返り値は 53 列の配列で、各列は日曜から順の日付（YYYY-MM-DD）。睡眠の草（sleep-grass.mjs）も使う。
export function weekDates(endDate) {
  const endMs = toMs(endDate);
  const firstMs = endMs - new Date(endMs).getUTCDay() * DAY_MS - (WEEKS - 1) * 7 * DAY_MS;
  const weeks = [];
  for (let w = 0; w < WEEKS; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const ms = firstMs + (w * 7 + d) * DAY_MS;
      if (ms > endMs) break;
      week.push(toDate(ms));
    }
    weeks.push(week);
  }
  return weeks;
}

// 返り値は weekDates と同じ並びの { date, sets, cardio, level }。
export function grassCells(days, endDate) {
  const weeks = weekDates(endDate);
  const firstDate = weeks[0][0];

  const byDate = new Map();
  for (const day of days) {
    if (day.date < firstDate || day.date > endDate) continue;
    byDate.set(day.date, activity(day));
  }
  const q = quartiles([...byDate.values()].filter((a) => a.sets > 0).map((a) => a.sets));

  return weeks.map((week) =>
    week.map((date) => {
      const { sets, cardio } = byDate.get(date) ?? { sets: 0, cardio: false };
      return { date, sets, cardio, level: levelOf(sets, cardio, q) };
    })
  );
}

const CELL = 10;
const STEP = 13;
const LEFT = 40; // 曜日の見出し（Mon, Wed, Fri）の幅 + 余白
const HEADER = 24;
const MONTH_ROW = 22;
const GRID_TOP = HEADER + MONTH_ROW;
const GRID_BOTTOM = GRID_TOP + 7 * STEP - (STEP - CELL);
const WIDTH = LEFT + WEEKS * STEP - (STEP - CELL);
const HEIGHT = GRID_BOTTOM + 28;
const MIN_LABEL_SPAN = 3; // 月の見出しは、その月の列（右端の月は残りの列）がこれに満たないと出さない（GitHub と同じく重なり・はみ出しを避ける）

const BASE_STYLE = `
text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "Noto Sans", Helvetica, Arial, sans-serif; font-size: 12px; fill: #57606a; }
.title { font-size: 14px; font-weight: 600; }
.total { font-size: 14px; }
rect { stroke: rgba(27, 31, 36, 0.06); stroke-width: 1px; }
`;

const STYLE = BASE_STYLE + `/* GitHub の草（緑）と見分けるため、赤の段階にする（dataviz の validate_palette.js --ordinal で検証済み） */
.l0 { fill: #ebedf0; } .l1 { fill: #f19e9b; } .l2 { fill: #e5605e; } .l3 { fill: #bf2e2d; } .l4 { fill: #7f1a1a; }
`;

// ダーク用は STYLE のあとに足して上書きする
const BASE_DARK_STYLE = `
text { fill: #8b949e; }
rect { stroke: rgba(255, 255, 255, 0.05); }
`;

const DARK_STYLE = BASE_DARK_STYLE + `.l0 { fill: #161b22; } .l1 { fill: #8a2323; } .l2 { fill: #c43a39; } .l3 { fill: #e8716f; } .l4 { fill: #f6b6b4; }
`;

export const THEMES = ['light', 'dark'];

function cellTitle({ date, sets, cardio }) {
  if (sets > 0) return `${date}: ${sets}セット`;
  return `${date}: ${cardio ? '有酸素' : '記録なし'}`;
}

// GitHub の草と同じ英語 3 文字の月名
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthLabels(weeks) {
  const starts = [];
  weeks.forEach((week, w) => {
    const month = Number(week[0].date.slice(5, 7));
    if (w === 0 || month !== Number(weeks[w - 1][0].date.slice(5, 7))) starts.push({ w, month });
  });
  return starts.filter((s, i) => (starts[i + 1]?.w ?? WEEKS) - s.w >= MIN_LABEL_SPAN);
}

// 草ごとに変えるのは、見出し・色・マスの説明だけ。色は .l0〜.l4 の fill を BASE_STYLE / BASE_DARK_STYLE のあとに足す
export const KINTORE = { title: '筋トレの草（自作筋トレアプリと連携）', light: STYLE, dark: STYLE + DARK_STYLE, cellTitle };
export const grassStyle = (palette) => ({ light: BASE_STYLE + palette.light, dark: BASE_STYLE + BASE_DARK_STYLE + palette.dark });

// 同じ cells と endDate からは常に同じ文字列を返す（日時や乱数を使わない）
export function renderGrassSvg(weeks, { endDate, theme = 'light', kind = KINTORE }) {
  const total = weeks.flat().filter((c) => c.level > 0).length;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${kind.title}（${endDate} までの過去1年で ${total} 日）">`,
    `<style>${theme === 'dark' ? kind.dark : kind.light}</style>`,
    `<text class="title" x="0" y="15">${kind.title}</text>`,
    `<text class="total" x="${WIDTH}" y="15" text-anchor="end">過去1年で ${total} 日</text>`
  ];
  for (const { w, month } of monthLabels(weeks)) {
    out.push(`<text x="${LEFT + w * STEP}" y="${GRID_TOP - 7}">${MONTH_NAMES[month - 1]}</text>`);
  }
  for (const [row, label] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) { // GitHub の草と同じ英語 3 文字
    out.push(`<text x="0" y="${GRID_TOP + row * STEP + 10}">${label}</text>`);
  }
  weeks.forEach((week, w) => {
    week.forEach((cell, d) => {
      out.push(`<rect class="l${cell.level}" x="${LEFT + w * STEP}" y="${GRID_TOP + d * STEP}" width="${CELL}" height="${CELL}" rx="2" ry="2"><title>${kind.cellTitle(cell)}</title></rect>`);
    });
  });
  const legendY = GRID_BOTTOM + 12;
  const moreX = WIDTH - 12;
  const firstSquareX = moreX - 4 - 5 * STEP;
  out.push(`<text x="${WIDTH}" y="${legendY + 10}" text-anchor="end">多</text>`);
  for (let level = 0; level <= 4; level++) {
    out.push(`<rect class="l${level}" x="${firstSquareX + level * STEP}" y="${legendY}" width="${CELL}" height="${CELL}" rx="2" ry="2"/>`);
  }
  out.push(`<text x="${firstSquareX - 4}" y="${legendY + 10}" text-anchor="end">少</text>`);
  out.push('</svg>');
  return out.join('\n') + '\n';
}

export function tokyoToday() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function parseEnd(argv) {
  const i = argv.indexOf('--end');
  if (i === -1) return tokyoToday();
  const end = argv[i + 1];
  if (!DATE_RE.test(end ?? '') || toDate(toMs(end)) !== end) throw new Error(`--end は YYYY-MM-DD で指定してください: ${end}`);
  return end;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const endDate = parseEnd(process.argv.slice(2));
  const docs = new URL('../docs/', import.meta.url);
  const { days } = JSON.parse(readFileSync(new URL('data/kintore.json', docs), 'utf8'));
  const weeks = grassCells(days, endDate);
  for (const theme of THEMES) writeFileSync(new URL(`kintore-grass-${theme}.svg`, docs), renderGrassSvg(weeks, { endDate, theme }));
}
