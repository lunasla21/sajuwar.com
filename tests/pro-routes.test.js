const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { once } = require('node:events');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

test('PRO member and admin access, chart, period interactions and private knowledge CRUD', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'sajuwar-pro-routes-'));
  process.env.SAJUWAR_DATA_DIR = dir;
  process.env.SAJUWAR_ADMIN_KEY = 'local-test-admin';
  process.env.SAJUWAR_PRO_KNOWLEDGE_PATH = path.join(dir, 'knowledge.json');
  process.env.OPENAI_API_KEY = '';
  const { app } = require('../server');
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => {
    server.close(() => {
      rmSync(dir, { recursive: true, force: true });
      resolve();
    });
    server.closeAllConnections();
  }));
  await once(server, 'listening');

  const origin = 'http://127.0.0.1:' + server.address().port;
  async function request(route, { body, headers, method } = {}) {
    const response = await fetch(origin + route, {
      headers: { 'Content-Type': 'application/json', ...headers },
      method: method || (body ? 'POST' : 'GET'),
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  }

  const input = { birth: '1982-12-01', time: '15:00', calendarType: 'solar', gender: 'female' };
  assert.equal((await request('/api/pro/chart', { body: input })).status, 401);
  const signup = await request('/api/auth/signup', {
    body: { name: '테스트', email: 'pro@example.com', phone: '01012345678', password: 'test-password' },
  });
  assert.equal(signup.status, 200);
  const headers = { Authorization: 'Bearer ' + signup.data.token };
  const admin = { 'x-sajuwar-admin-key': 'local-test-admin' };
  assert.equal((await request('/api/pro/knowledge', { headers })).status, 403);
  assert.equal((await request('/api/pro/knowledge?adminKey=local-test-admin')).status, 403);
  assert.equal((await request('/api/pro/status', { headers })).data.remaining, 3);

  const chart = await request('/api/pro/chart', { body: input, headers });
  assert.equal(chart.status, 200);
  assert.equal(chart.headers.get('Cache-Control'), 'no-store');
  const { pillars, details, meta, analysis, daewoon, sewoon, relations } = chart.data;
  assert.deepEqual(Object.keys(pillars), ['hour', 'day', 'month', 'year']);
  assert.deepEqual(pillars, { hour: '庚申', day: '戊午', month: '辛亥', year: '壬戌' });
  assert.equal(meta.lunarDate, '1982-10-16');
  assert.equal(meta.monthTerm.name, '입동');
  assert.deepEqual(analysis.voidBranches, ['子', '丑']);
  assert.equal(analysis.season.monthBranch, '亥');
  assert.deepEqual(details[1].hidden, [{ stem: '丁', god: '정인' }, { stem: '己', god: '겁재' }]);
  assert.equal(details[1].branchGod, '정인');
  assert.equal(details[1].growthStage, '제왕');
  assert.equal(Object.values(analysis.distributions.elements).reduce((sum, value) => sum + value, 0), 8);
  assert.ok(analysis.roots.some(root => root.key === 'year' && root.exact));
  assert.ok(relations.every(relation => relation.scope === 'natal'));
  assert.equal(daewoon.list.filter(row => row.current).length, 1);
  assert.equal(sewoon.list.filter(row => row.current).length, 1);
  assert.equal((await request('/api/pro/chart', { body: { ...input, isLeapMonth: true }, headers })).status, 400);

  const months = await request('/api/pro/luck', { body: { input, year: 2026 }, headers });
  assert.equal(months.status, 200);
  assert.equal(months.data.months.length, 12);
  assert.equal(months.data.months[0].term, '입춘');
  assert.equal(months.data.months[11].term, '소한');
  assert.ok(months.data.months.some(row => row.relations.some(relation => relation.scope === 'luck')));
  const day = await request('/api/pro/luck', { body: { input, date: '1900-01-01' }, headers });
  assert.equal(day.status, 200);
  assert.equal(day.data.day.ganji, '甲戌');
  assert.equal((await request('/api/pro/luck', { body: { input, year: 2026, date: '2026-12-01' }, headers })).status, 400);
  assert.equal((await request('/api/pro/research', { body: { a: input, question: '연구' }, headers })).status, 503);

  const saved = await request('/api/pro/knowledge', { body: { title: 'test theory', body: 'test body', tags: '壬' }, headers: admin });
  assert.ok(saved.data.item.id);
  assert.equal((await request('/api/pro/knowledge', { headers: admin })).data.items.length, 1);
  assert.equal((await request('/api/pro/knowledge/' + saved.data.item.id, { method: 'DELETE', headers: admin })).status, 200);
  assert.equal((await request('/api/pro/knowledge', { headers: admin })).data.items.length, 0);
});
