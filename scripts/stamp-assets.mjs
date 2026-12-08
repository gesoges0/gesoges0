// docs/index.html が読む CSS・JS の URL に中身のハッシュ（?v=）を付ける。
// GitHub Pages は max-age=600 で返すので、付けないと更新直後に新しい HTML と古い JS が混ざる。
// 使い方: node scripts/stamp-assets.mjs（書き換え） / node scripts/stamp-assets.mjs --check（ずれていれば失敗）
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const DOCS = new URL('../docs/', import.meta.url);
const ASSETS = ['style.css', 'graphs.js'];

const indexUrl = new URL('index.html', DOCS);
const before = readFileSync(indexUrl, 'utf8');
let after = before;
for (const name of ASSETS) {
  const hash = createHash('sha256').update(readFileSync(new URL(name, DOCS))).digest('hex').slice(0, 10);
  const pattern = new RegExp(`(["'])${name.replace('.', '\\.')}(\\?v=[0-9a-f]*)?\\1`, 'g');
  if (!pattern.test(after)) throw new Error(`index.html に ${name} の参照がありません`);
  after = after.replace(pattern, `$1${name}?v=${hash}$1`);
}

if (process.argv.includes('--check')) {
  if (after !== before) {
    console.error('docs/index.html の ?v= が CSS・JS の中身と合っていません。node scripts/stamp-assets.mjs を実行してください');
    process.exit(1);
  }
} else if (after !== before) {
  writeFileSync(indexUrl, after);
}
