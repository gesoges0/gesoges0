// docs/data/mitana.json から、これまでに観た作品すべてを Markdown の表にして archive/mitana.md に書く。
// 列は README の「今週観た作品」と同じで、観た日には年も付ける。評価（星）の多い順で、同じ星なら新しい順、評価なしは最後。同じ作品を 2 回観たら 2 行。
// 毎回 mitana.json の全件から作り直すので、何度実行しても同じ中身になる。
// 使い方: node scripts/mitana-archive.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TABLE_HEAD, allViewings, fullLabel, row } from './mitana-week.mjs';

export function renderArchive(items) {
  // allViewings は新しい順。sort は安定なので、星が同じ行はその順のまま残る
  const rows = allViewings(items).sort((a, b) => (b.item.rating ?? 0) - (a.item.rating ?? 0));
  const works = new Set(rows.map((r) => r.item)).size;
  const body = rows.length ? [TABLE_HEAD, ...rows.map((r) => row(r, fullLabel))].join('\n') : 'まだありません。';
  return `# 🎬 これまでに観た作品\n\nMITANA に記録した視聴の一覧です（${works} 作品・${rows.length} 件、評価の高い順。同じ評価なら新しい順）。毎日自動で作り直します。\n\n${body}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('..', import.meta.url);
  const dataPath = new URL('docs/data/mitana.json', root);
  const items = existsSync(dataPath) ? JSON.parse(readFileSync(dataPath, 'utf8')).items : [];
  mkdirSync(new URL('archive/', root), { recursive: true });
  writeFileSync(new URL('archive/mitana.md', root), renderArchive(items));
}
