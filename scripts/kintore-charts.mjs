// docs/data/kintore.json から、ページの「グラフ」の 4 つを README 用の SVG にする。
// 期間は草と同じ「過去1年」（endDate までの 365 日）、積み上げは総ボリューム。数え方と色はページと同じ。
// README の <picture> で GitHub のテーマに合わせて出し分けるので、ライト用とダーク用を別のファイルにする（スクリプトも外部参照も使わない）。
// 使い方: node scripts/kintore-charts.mjs [--end YYYY-MM-DD]（省略時は Asia/Tokyo の今日）→ docs/kintore-*-{light,dark}.svg
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MONTH_NAMES, THEMES, parseEnd } from './kintore-grass.mjs';

const DAYS = 365;
const DAY_MS = 86400000;
const OTHER = 'その他';
const PART_SLOTS = 8; // ページの PART_COLORS の数。9 番目以降の部位と「その他」はグレー

const toMs = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const shift = (date, days) => toDate(toMs(date) + days * DAY_MS);
const monthDay = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
const ymd = (date) => `${date.slice(0, 4)}/${monthDay(date)}`;
const volumeOf = (rec) => rec.sets.reduce((sum, s) => sum + (rec.bodyweight ? 0 : s.weight || 0) * (s.reps || 0), 0);
const fmtNum = (n) => (Math.round(n * 10) / 10).toLocaleString('ja-JP');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// endDate までの過去1年（365 日）
export function chartRange(endDate) {
  return { start: shift(endDate, -(DAYS - 1)), end: endDate };
}

// 4 つのグラフの元データ。ページ（graphs.js の renderGraphs）と同じ数え方
export function chartData(json, endDate) {
  const range = chartRange(endDate);
  const days = json.days.filter((d) => d.date >= range.start && d.date <= range.end).sort((a, b) => (a.date < b.date ? -1 : 1));
  const partOf = (rec) => (rec.part ? String(rec.part) : OTHER);

  // 毎日のセット数（合計）：セットのある日だけ
  const dailySets = days
    .map((d) => ({ date: d.date, value: d.records.reduce((n, r) => n + r.sets.length, 0) }))
    .filter((d) => d.value > 0);

  // 部位ごとの毎日の積み上げ（総ボリューム）：層は parts の順に下から、使われない層は出さない
  const layers = json.parts
    .map((name, slot) => ({ name, slot }))
    .filter((l) => l.slot < PART_SLOTS && l.name !== OTHER);
  layers.push({ name: OTHER, slot: null });
  const layerOf = (rec) => {
    const i = layers.findIndex((l) => l.slot !== null && l.name === partOf(rec));
    return i < 0 ? layers.length - 1 : i;
  };
  let stackDays = days.map((d) => {
    const values = layers.map(() => 0);
    for (const r of d.records) values[layerOf(r)] += volumeOf(r);
    return { date: d.date, values };
  }).filter((d) => d.values.some((v) => v > 0));
  const used = layers.map((_, i) => stackDays.some((d) => d.values[i] > 0));
  const stack = {
    layers: layers.filter((_, i) => used[i]),
    days: stackDays.map((d) => ({ date: d.date, values: d.values.filter((_, i) => used[i]) }))
  };

  // 部位ごとのセット数・総ボリューム（出てきた順。並べ替えは描くときに多い順）
  const parts = [];
  for (const d of days) {
    for (const r of d.records) {
      const name = partOf(r);
      let p = parts.find((x) => x.name === name);
      if (!p) parts.push((p = { name, sets: 0, volume: 0 }));
      p.sets += r.sets.length;
      p.volume += volumeOf(r);
    }
  }
  return { range, dailySets, stack, parts };
}

// ---------- 描画 ----------

const W = 720;
const HEADER = 40; // 見出し（期間込み）と、その下の説明の 2 行

const STYLE = `
text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", "Noto Sans", Helvetica, Arial, sans-serif; font-size: 12px; fill: #57606a; }
.title { font-size: 14px; font-weight: 600; }
.value { font-size: 13px; font-weight: 700; fill: #1f2328; }
.halo { stroke: #ffffff; stroke-width: 4px; stroke-linejoin: round; paint-order: stroke; }
.grid { stroke: #e8eaee; stroke-width: 1px; }
.ring { stroke: #ffffff; }
.s { fill: #2a78d6; } .sl { stroke: #2a78d6; }
/* 部位の色。docs/graphs.js の PART_COLORS と同じ。3・4 番目（三頭・二頭）はわざと控えめ */
.p0 { fill: #2a78d6; } .p1 { fill: #b93a13; } .p2 { fill: #d6cfa2; } .p3 { fill: #4d7054; }
.p4 { fill: #890294; } .p5 { fill: #5ebc36; } .p6 { fill: #fe7bb5; } .p7 { fill: #e34948; } .po { fill: #9aa0ab; }
`;

// ダーク用は STYLE のあとに足して上書きする
const DARK_STYLE = `
text { fill: #8b949e; }
.value { fill: #e6edf3; }
.halo, .ring { stroke: #0d1117; }
.grid { stroke: #21262d; }
.s { fill: #3987e5; } .sl { stroke: #3987e5; }
.p0 { fill: #3987e5; } .p1 { fill: #f7511f; } .p2 { fill: #86563b; } .p3 { fill: #86a3b8; }
.p4 { fill: #764c9d; } .p5 { fill: #2e9e52; } .p6 { fill: #e84da8; } .p7 { fill: #e66767; } .po { fill: #6e7681; }
`;

function niceScale(hi, count) {
  if (!(hi > 0)) hi = 1;
  const raw = hi / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw);
  const max = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return { max, ticks };
}

const axisLabel = (v, top) => (top >= 10000 ? `${fmtNum(v / 1000)}K` : fmtNum(v));
const r1 = (n) => Math.round(n * 10) / 10;

function frame(width, height, label, title, sub, body, theme) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">`,
    `<style>${theme === 'dark' ? STYLE + DARK_STYLE : STYLE}</style>`,
    `<text class="title" x="0" y="15">${esc(title)}</text>`,
    `<text class="sub" x="0" y="33">${esc(sub)}</text>`,
    ...body,
    '</svg>'
  ].join('\n') + '\n';
}

const periodText = (range) => `${ymd(range.start)}〜${ymd(range.end)}`;
const emptyText = (width, y) => `<text x="${width / 2}" y="${y}" text-anchor="middle">この期間の記録はありません</text>`;

// 縦軸の目盛りと横軸（各月の 1 日に草と同じ英語 3 文字の月名。右端で欠けるものは出さない）
function timeAxes(range, scale, x, y, m, height) {
  const out = scale.ticks.map((t) => [
    `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${r1(y(t))}" y2="${r1(y(t))}"/>`,
    `<text x="${m.l - 6}" y="${r1(y(t) + 4)}" text-anchor="end">${axisLabel(t, scale.max)}</text>`
  ].join('\n'));
  for (let date = range.start; date <= range.end; date = shift(date, 1)) {
    if (date.slice(8) !== '01' || x(date) > W - m.r - 20) continue;
    out.push(`<text x="${r1(x(date))}" y="${height - 6}">${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}</text>`);
  }
  return out;
}

function timeX(range, m) {
  const t0 = toMs(range.start);
  const t1 = toMs(range.end);
  return (date) => m.l + (W - m.l - m.r) * ((toMs(date) - t0) / (t1 - t0));
}

// 毎日のセット数（合計）：トレーニングした日だけを結ぶ。
// 点と最後の日の値は 40 日以下のときだけ描く（1 年分だと線が密になり、点も値も線に重なって読めない）
export function renderDailySets({ range, dailySets }, theme = 'light') {
  const H = 220;
  const m = { l: 44, r: 16, t: HEADER + 20, b: 24 };
  const title = '毎日のセット数（過去1年）';
  const sub = `${periodText(range)} ・ トレーニングした日のセット数の合計`;
  const label = `${title}の折れ線グラフ。${sub}`;
  if (!dailySets.length) return frame(W, H, label, title, sub, [emptyText(W, H / 2)], theme);
  const hi = Math.max(...dailySets.map((d) => d.value));
  const scale = niceScale(hi + Math.max(1, hi * 0.1), 4);
  const x = timeX(range, m);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / scale.max);
  const body = timeAxes(range, scale, x, y, m, H);
  const pts = dailySets.map((d) => [r1(x(d.date)), r1(y(d.value))]);
  if (pts.length > 1) {
    body.push(`<polyline class="sl" points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  }
  if (dailySets.length > 40) return frame(W, H, label, title, sub, body, theme);
  dailySets.forEach((d, i) => {
    body.push(`<circle class="s ring" cx="${pts[i][0]}" cy="${pts[i][1]}" r="4" stroke-width="2"><title>${monthDay(d.date)}: ${d.value}セット</title></circle>`);
  });
  const [lx, ly] = pts.at(-1);
  const right = lx > W - 60;
  body.push(`<text class="value halo" x="${right ? lx - 8 : lx + 8}" y="${Math.max(m.t - 6, ly - 10)}" text-anchor="${right ? 'end' : 'start'}">${dailySets.at(-1).value}セット</text>`);
  return frame(W, H, label, title, sub, body, theme);
}

// 部位ごとの毎日の積み上げ（総ボリューム）。層の間は地の色の線で区切る
export function renderStack({ range, stack }, theme = 'light') {
  const H = 260;
  const m = { l: 44, r: 16, t: HEADER + 40, b: 24 };
  const title = '部位ごとの毎日の積み上げ（総ボリューム・過去1年）';
  const sub = `${periodText(range)} ・ トレーニングした日ごとの重量×回数の合計（kg）を部位で積み上げ`;
  const label = `${title}の積み上げ面グラフ。${sub}`;
  if (!stack.days.length) return frame(W, H, label, title, sub, [emptyText(W, H / 2)], theme);
  const cls = (layer) => (layer.slot === null ? 'po' : `p${layer.slot}`);
  const body = [];
  let lx = 0;
  for (const layer of stack.layers) {
    body.push(`<rect class="${cls(layer)}" x="${lx}" y="${HEADER + 6}" width="10" height="10" rx="2"/>`);
    body.push(`<text x="${lx + 14}" y="${HEADER + 15}">${esc(layer.name)}</text>`);
    lx += 14 + [...layer.name].length * 12 + 14;
  }
  const tops = stack.days.map((d) => { let acc = 0; return d.values.map((v) => (acc += v)); });
  const scale = niceScale(Math.max(...tops.map((t) => t.at(-1))), 4);
  const x = timeX(range, m);
  const y = (v) => m.t + (H - m.t - m.b) * (1 - v / scale.max);
  body.push(...timeAxes(range, scale, x, y, m, H));
  // 1 日しかないときは幅 8px の帯にして見えるようにする
  const xs = (d) => (stack.days.length === 1 ? [x(d.date) - 4, x(d.date) + 4] : [x(d.date)]);
  // 隣り合う層は地の色の線で区切る。日が 40 を超えると 1.5px では山が線で埋まるので細くする
  const ring = ` ring" stroke-width="${stack.days.length > 40 ? 0.6 : 1.5}" stroke-linejoin="round`;
  stack.layers.forEach((layer, li) => {
    const upper = [];
    const lower = [];
    stack.days.forEach((d, i) => {
      for (const px of xs(d)) {
        upper.push(`${r1(px)},${r1(y(tops[i][li]))}`);
        lower.unshift(`${r1(px)},${r1(y(li ? tops[i][li - 1] : 0))}`);
      }
    });
    body.push(`<polygon class="${cls(layer)}${ring}" points="${upper.concat(lower).join(' ')}"><title>${esc(layer.name)}</title></polygon>`);
  });
  return frame(W, H, label, title, sub, body, theme);
}

// 部位ごとのセット数・総ボリューム：多い順の横棒（1 色）。値は棒の先。0 の部位は出さない。
// 2 枚を README で横に並べるので、幅は半分にして、行数（rows）を 2 枚でそろえられるようにする
export const HBAR_W = 354;
export function renderHBars({ range, parts }, metric, rows, theme = 'light') {
  const title = metric === 'sets' ? '部位ごとのセット数（過去1年）' : '部位ごとの総ボリューム（過去1年）';
  const sub = `${periodText(range)} の合計${metric === 'sets' ? '' : '（kg）'}`;
  const valueOf = (p) => p[metric];
  const format = metric === 'sets' ? (v) => `${fmtNum(v)}セット` : (v) => `${fmtNum(Math.floor(v))} kg`; // 端数は切り捨て
  const list = parts.filter((p) => valueOf(p) > 0).sort((a, b) => valueOf(b) - valueOf(a));
  const ROW = 24;
  const top = HEADER + 12;
  const H = top + Math.max(rows ?? list.length, list.length, 1) * ROW + 4;
  const label = `${title}の横棒グラフ。${sub}`;
  if (!list.length) return frame(HBAR_W, H, label, title, sub, [emptyText(HBAR_W, top + 16)], theme);
  const labelW = 56;
  const right = HBAR_W - 20; // 横に並べたとき、隣の部位名とくっつかないよう右に余白を残す
  const valueW = metric === 'sets' ? 84 : 96; // 1 年分だと「1,291セット」「572,832 kg」くらいまで伸びる
  const track = right - labelW - valueW - 8;
  const max = valueOf(list[0]);
  const body = [];
  list.forEach((p, i) => {
    const y = top + i * ROW;
    const w = Math.max(2, (valueOf(p) / max) * track);
    const r = Math.min(4, w / 2);
    const x0 = labelW;
    const x1 = r1(x0 + w);
    body.push(`<text x="0" y="${y + 12}">${esc(p.name)}</text>`);
    body.push(`<path class="s" d="M${x0},${y + 2}H${r1(x1 - r)}Q${x1},${y + 2} ${x1},${y + 2 + r}V${y + 16 - r}Q${x1},${y + 16} ${r1(x1 - r)},${y + 16}H${x0}Z"><title>${esc(p.name)}: ${format(valueOf(p))}</title></path>`);
    body.push(`<text class="value" x="${right}" y="${y + 13}" text-anchor="end">${format(valueOf(p))}</text>`);
  });
  return frame(HBAR_W, H, label, title, sub, body, theme);
}

// 4 枚 × ライト・ダークの SVG。{ ファイル名: 中身 }
export function renderCharts(json, endDate) {
  const data = chartData(json, endDate);
  const rows = Math.max(data.parts.filter((p) => p.sets > 0).length, data.parts.filter((p) => p.volume > 0).length);
  const out = {};
  for (const theme of THEMES) {
    out[`kintore-daily-sets-${theme}.svg`] = renderDailySets(data, theme);
    out[`kintore-part-stack-${theme}.svg`] = renderStack(data, theme);
    out[`kintore-part-sets-${theme}.svg`] = renderHBars(data, 'sets', rows, theme);
    out[`kintore-part-volume-${theme}.svg`] = renderHBars(data, 'volume', rows, theme);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const endDate = parseEnd(process.argv.slice(2));
  const docs = new URL('../docs/', import.meta.url);
  const json = JSON.parse(readFileSync(new URL('data/kintore.json', docs), 'utf8'));
  for (const [name, svg] of Object.entries(renderCharts(json, endDate))) writeFileSync(new URL(name, docs), svg);
}
