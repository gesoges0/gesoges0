// docs/data/kintore.json から、部位ごとに「よくやる種目」（合計レップ数の多い順に 3 つ）を Markdown の表にして、README.md の目印の間を書き換える。
// 期間は記録の最初から全部。レップ数を入れていないセットは 0 回と数える。レップ数が同じならセット数、それも同じならやった日数（同じ日に 2 回記録しても 1 日）の多いほうを上にする。
// 使い方: node scripts/kintore-favorites.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const START = '<!-- kintore-favorites:start -->';
export const END = '<!-- kintore-favorites:end -->';
export const TOP = 3;

// README の表の行と、そこにまとめる kintore.json の部位（腕は三頭と二頭をまとめて順位を付ける）
export const ROWS = [['胸', ['胸']], ['背中', ['背中']], ['肩', ['肩']], ['腕', ['三頭', '二頭']], ['脚', ['脚']]];

export function favorites(days) {
  const stats = new Map(); // `${part}\t${exercise}` → { part, exercise, days, sets }
  for (const day of days) {
    const seen = new Set();
    for (const r of day.records) {
      const key = `${r.part}\t${r.exercise}`;
      const s = stats.get(key) ?? { part: r.part, exercise: r.exercise, days: 0, sets: 0, reps: 0 };
      s.sets += r.sets.length;
      s.reps += r.sets.reduce((sum, set) => sum + (set.reps ?? 0), 0);
      if (!seen.has(key)) s.days += 1;
      seen.add(key);
      stats.set(key, s);
    }
  }
  const ranked = [...stats.values()].sort((a, b) => b.reps - a.reps || b.sets - a.sets || b.days - a.days || a.exercise.localeCompare(b.exercise));
  return new Map(ROWS.map(([name, parts]) => [name, ranked.filter((s) => parts.includes(s.part)).slice(0, TOP)]));
}

const escapeText = (s) => s.replace(/[\\`*_[\]<>|#]/g, (c) => `\\${c}`);

export function renderSection(days) {
  const top = favorites(days);
  const head = ['部位', ...Array.from({ length: TOP }, (_, i) => `${i + 1}位`)];
  const lines = [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`];
  for (const [name] of ROWS) {
    const cells = top.get(name).map((s) => `${escapeText(s.exercise)} (${s.reps.toLocaleString('en-US')})`);
    while (cells.length < TOP) cells.push('—');
    lines.push(`| ${name} | ${cells.join(' | ')} |`);
  }
  const since = days[0]?.date;
  const note = since ? `${since.replaceAll('-', '/')} からの記録で、合計レップ数の多い順（かっこ内はレップ数）` : 'まだ記録がありません';
  return `#### 🏋️ よくやる種目\n\n${note}\n\n${lines.join('\n')}`;
}

export function replaceSection(readme, section) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end < start) throw new Error(`README.md に ${START} と ${END} がありません`);
  return `${readme.slice(0, start + START.length)}\n${section}\n${readme.slice(end)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('..', import.meta.url);
  const { days } = JSON.parse(readFileSync(new URL('docs/data/kintore.json', root), 'utf8'));
  const readmePath = new URL('README.md', root);
  writeFileSync(readmePath, replaceSection(readFileSync(readmePath, 'utf8'), renderSection(days)));
}
