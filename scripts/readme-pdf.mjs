// GitHub の Markdown API で描いた README の HTML を、印刷用の 1 枚の HTML にする。
// ワークフローはこれを headless Chrome で PDF にする（.github/workflows/readme-pdf.yml）。
// 使い方: node scripts/readme-pdf.mjs <描いた HTML> <出力 HTML> <週の終わり YYYY-MM-DD>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CSS = `
@page { size: A4; margin: 14mm 12mm; }
body {
  margin: 0; color: #1f2328; background: #fff; font-size: 14px; line-height: 1.6;
  font-family: -apple-system, "Segoe UI", "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", sans-serif;
}
header { margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid #d1d9e0; color: #59636e; font-size: 12px; }
h3 { margin: 24px 0 12px; font-size: 18px; }
p { margin: 0 0 12px; }
a { color: #0969da; text-decoration: none; }
img { max-width: 100%; }
ul { margin: 0 0 12px; padding-left: 1.6em; }
li { margin: 2px 0; break-inside: avoid; }
p:has(img) { break-inside: avoid; }
table { border-collapse: collapse; width: 100%; font-size: 12px; }
th, td { padding: 5px 8px; border: 1px solid #d1d9e0; text-align: left; vertical-align: top; }
th { background: #f6f8fa; white-space: nowrap; }
td:first-child { white-space: nowrap; }
tr { break-inside: avoid; }
`;

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 印刷は常にライト用の画像にする（閲覧環境がダークでもダーク用の <source> を選ばせない）
const withoutDarkSources = (html) => html.replace(/<source[^>]*prefers-color-scheme:\s*dark[^>]*>/g, '');

export function printableHtml(body, weekEnd) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light">
<title>README ${escapeHtml(weekEnd)}</title>
<style>${CSS}</style>
</head>
<body>
<header>gesoges0/gesoges0 README ・ ${escapeHtml(weekEnd)} までの週</header>
${withoutDarkSources(body)}
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output, weekEnd] = process.argv.slice(2);
  writeFileSync(output, printableHtml(readFileSync(input, 'utf8'), weekEnd));
}
