'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const load = import('../scripts/readme-pdf.mjs');

test('ダーク用の画像の指定を外し、ライト用の画像で印刷する', async () => {
  const { printableHtml } = await load;
  const body = '<picture><source media="(prefers-color-scheme: dark)" srcset="d.svg"><img src="l.svg" alt="草"></picture>';
  const html = printableHtml(body, '2026-12-20');
  assert.ok(!html.includes('d.svg'));
  assert.ok(html.includes('<img src="l.svg" alt="草">'));
});

test('見出しに週の終わりの日付を入れる', async () => {
  const { printableHtml } = await load;
  const html = printableHtml('<p>本文</p>', '2026-12-20');
  assert.ok(html.includes('2026-12-20 までの週'));
  assert.ok(html.includes('<p>本文</p>'));
});
