const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { test } = require('node:test');
const express = require('express');
const { LunarUtil } = require('lunar-javascript');
const {
  EARTHLY_BRANCHES, EARTHLY_BRANCHES_HANJA, HEAVENLY_STEMS, HEAVENLY_STEMS_HANJA,
  getEarthlyBranchElement, getHeavenlyStemElement,
} = require('manseryeok');
const { registerPro } = require('../pro_routes');

test('private book staging stays in the admin lab and published research returns citations', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pro-book-test-'));
  const oldPath = process.env.SAJUWAR_PRO_KNOWLEDGE_PATH;
  const knowledgePath = path.join(directory, 'knowledge.json');
  process.env.SAJUWAR_PRO_KNOWLEDGE_PATH = knowledgePath;
  t.after(() => {
    if (oldPath === undefined) delete process.env.SAJUWAR_PRO_KNOWLEDGE_PATH;
    else process.env.SAJUWAR_PRO_KNOWLEDGE_PATH = oldPath;
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const app = express();
  app.use(express.json());
  const evidence = [];
  registerPro(app, {
    client: {},
    createChatCompletionWithTimeout: async ({ messages }) => {
      const context = JSON.parse(messages.at(-1).content);
      evidence.push(context);
      const content = context.question === '壬 긴 인용 확인' ? context.bookContext[0].excerpt : 'Synthetic interpretation.';
      return { choices: [{ message: { content } }] };
    },
    makeSewoon: () => ({ list: [] }),
    getTenGod: () => '정인',
    hiddenStems: LunarUtil.ZHI_HIDE_GAN,
    stemElement: Object.fromEntries(HEAVENLY_STEMS_HANJA.map((stem, index) => [stem, getHeavenlyStemElement(HEAVENLY_STEMS[index])])),
    branchElement: Object.fromEntries(EARTHLY_BRANCHES_HANJA.map((branch, index) => [branch, getEarthlyBranchElement(EARTHLY_BRANCHES[index])])),
    getAuthUser: (req) => req.get('authorization') === 'Bearer member' ? { id: 'member' } : null,
    requireAdmin: (req, res) => {
      if (req.get('x-sajuwar-admin-key') === 'test-admin') return true;
      res.status(403).json({ error: 'Forbidden' });
      return false;
    },
  });

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const member = { Authorization: 'Bearer member', 'x-sajuwar-pro-test': '1' };
  const admin = { 'x-sajuwar-admin-key': 'test-admin', 'x-sajuwar-pro-test': '1' };
  const sample = 'A synthetic book excerpt used only in this test. It contains fictional material for checking research citations and avoiding long quotations.';
  const bundle = { version: 1, pages: [{ book: 'lecture-2', page: 1, section: 'Fixture', tags: '壬', text: sample, quality: 'manual-summary' }] };
  const a = { birth: '1990-01-15', time: '12:34', calendarType: 'solar', gender: 'female' };

  function request(route, headers, body) {
    return fetch(`${origin}/api/pro/${route}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  assert.equal((await request('books/status?adminKey=test-admin', member)).status, 403);
  assert.equal((await request('books/import', member, bundle)).status, 403);
  assert.equal((await request('books/import', admin, bundle)).status, 200);
  assert.equal(fs.existsSync(`${knowledgePath}.books.test`), true);
  assert.equal(fs.existsSync(`${knowledgePath}.books`), false);

  const status = await request('books/status', admin);
  assert.equal(status.status, 200);
  assert.equal(status.headers.get('Cache-Control'), 'no-store');
  const before = await status.json();
  assert.equal(before.staged['lecture-2'], 1);
  assert.equal(before.published['lecture-2'], 0);
  assert.equal(JSON.stringify(before).includes(sample), false);

  async function research(headers, question = '壬 조후 검토') {
    const result = await request('research', headers, { a, question });
    assert.equal(result.status, 200);
    return result.json();
  }

  assert.equal((await research(admin)).matchedBooks, 1);
  assert.equal(evidence.at(-1).bookContext[0].excerpt, sample);
  assert.equal((await research(member)).matchedBooks, 0);
  assert.deepEqual(evidence.at(-1).bookContext, []);

  assert.equal((await request('books/publish', member, { confirm: true })).status, 403);
  assert.equal((await request('books/publish', admin, {})).status, 400);
  assert.equal((await request('books/publish', admin, { confirm: true })).status, 200);
  assert.equal((await (await request('books/status', admin)).json()).published['lecture-2'], 1);

  const published = await research(member);
  assert.equal(published.matchedBooks, 1);
  assert.deepEqual(published.sources, [{ book: 'lecture-2', page: 1, section: 'Fixture', quality: 'manual-summary' }]);
  assert.equal(JSON.stringify(published).includes(sample), false);
  const chartResponse = await request('chart', member, a);
  assert.equal(chartResponse.status, 200);
  assert.deepEqual(evidence.at(-1).charts[0].pillars, (await chartResponse.json()).pillars);
  assert.equal(JSON.stringify(evidence.at(-1).charts).includes(a.birth), false);
  assert.equal(JSON.stringify(evidence.at(-1).charts).includes(a.time), false);

  const attemptedQuotation = await research(member, '壬 긴 인용 확인');
  assert.match(attemptedQuotation.reply, /비공개 자료 보호/);
  assert.equal(JSON.stringify(attemptedQuotation).includes(sample), false);
});
