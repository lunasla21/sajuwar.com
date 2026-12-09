const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { publicStatic, pruneDiagnostic } = require('../public_surface');

test('static middleware serves browser entry points and keeps analysis sources server-side', async () => {
  const app = express();
  app.use(publicStatic(express, path.join(__dirname, '..')));
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const checks = new Map([
      ['/war-preview.html', 200], ['/index.html', 200], ['/report-view.html', 200],
      ['/payment', 200], ['/payment.html', 200], ['/payment-result.js', 200],
      ['/terms/', 200], ['/privacy', 200], ['/refund/index.html', 200], ['/support', 200],
      ['/assets/sajuwar-mark.svg?v=3', 200], ['/battlefield-report.js', 200],
      ['/server.js', 404], ['/dataset_loader.js', 404], ['/free_dossier.js', 404],
      ['/master_rules/all_rules.jsonl', 404], ['/decision_priority/all_priorities.jsonl', 404],
      ['/review_dataset.jsonl', 404], ['/golden_dataset/cases/case_0001.yaml', 404],
      ['/outputs/SAJU_WAR_KNOWLEDGE_BIBLE.md', 404], ['/outputs%2FSAJUWAR_METHOD.md', 404],
      ['/assets/%2e%2e%2Fserver.js', 404], ['/assets/%2e%2e%5Cserver.js', 404],
      ['/node_modules/openai/package.json', 404], ['/data/purchases.json', 404],
      ['/package.json', 404], ['/.git/config', 404],
    ]);
    for (const [route, expected] of checks) {
      const response = await fetch(origin + route);
      assert.equal(response.status, expected, route);
      await response.arrayBuffer();
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('diagnostics only retain explicitly allowed counts and flags', () => {
  const metadata = pruneDiagnostic({
    prompt: 'private guidance', report: 'raw text', errors: ['provider error'],
    sources: [{ source: '/private/case.md' }], input_tokens: 32, provider_calls: 1,
    output_tokens: 'raw provider field', validated: true, chapter_count: NaN,
  });
  assert.deepEqual(metadata, { input_tokens: 32, provider_calls: 1, validated: true });
});
