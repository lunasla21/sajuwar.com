const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { Solar } = require('lunar-javascript');

const ENTRY = 'premium_report';
const MASTER = 'master_intelligence_report';
const GANJI = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/u;
const DEFAULT_PROFILE = Object.freeze({
  gender: 'female',
  time: '12:00',
  timeUnknown: false,
  birthCountry: 'KR',
  birthRegion: '서울',
});

function syntheticProfiles() {
  const solar = ['1990-01', '1990-07'].flatMap((month) => (
    Array.from({ length: 14 }, (_, index) => {
      const birth = month + '-' + (index + 15);
      return { birth, calendarType: 'solar', expectedSolar: birth, timeUnknown: index % 4 === 1 };
    })
  ));
  const lunar = [
    ['2024-01-01', '2024-02-10'],
    ['2023-01-01', '2023-01-22'],
    ['2020-08-15', '2020-10-01'],
    ['2000-01-01', '2000-02-05'],
  ].map(([birth, expectedSolar]) => ({ birth, calendarType: 'lunar', expectedSolar }));
  return [...solar, ...lunar].map(({ expectedSolar, ...profile }, index) => ({
    expectedSolar,
    profile: { ...DEFAULT_PROFILE, name: '합성 프로필 ' + (index + 1), ...profile },
  }));
}

function readOptions(args) {
  const livePaid = args.includes('--live-paid');
  const option = args.find((arg) => arg.startsWith('--paid-samples='));
  const sampleCount = option ? Number(option.slice('--paid-samples='.length)) : 1;
  if (args.some((arg) => arg !== '--live-paid' && arg !== option) ||
      !Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 2 || (option && !livePaid)) {
    throw new Error('사용법: node scripts/benchmark-saju.js [--live-paid [--paid-samples=1|2]]');
  }
  if (livePaid && (
    process.env.SAJUWAR_BENCHMARK_ALLOW_PAID !== 'true' ||
    !process.env.OPENAI_API_KEY?.trim() ||
    [process.env.NODE_ENV, process.env.SAJUWAR_ENV].some((env) => env === 'production')
  )) {
    throw new Error('유료 실생성은 승인된 비운영 API 환경에서만 가능합니다. SAJUWAR_BENCHMARK_ALLOW_PAID=true 및 OPENAI_API_KEY가 필요합니다.');
  }
  return { livePaid, sampleCount };
}

async function request(origin, route, { payload, token, timeout = 30_000 } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (payload) headers['Content-Type'] = 'application/json';
  const start = performance.now();
  const response = await fetch(origin + route, {
    method: payload ? 'POST' : 'GET',
    headers,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(timeout),
  });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : await response.text();
  return { status: response.status, data, elapsedMs: Math.round(performance.now() - start) };
}

function previewRow(profile, expectedSolar, response) {
  const { data, status, elapsedMs } = response;
  assert.equal(status, 200, profile.name + ': preview HTTP');
  assert.equal(data.access_level, 'preview', profile.name);
  assert.equal(data.pillars.solarDate, expectedSolar, profile.name + ': converted solar date');
  for (const key of ['day', 'month', 'year']) assert.match(data.pillars[key], GANJI, profile.name + ': ' + key);
  if (profile.timeUnknown) assert.equal(data.pillars.hour, '미상', profile.name);
  else assert.match(data.pillars.hour, GANJI, profile.name + ': hour');
  // The fixtures use noon and avoid exact solar-term boundaries.
  const [year, month, day] = expectedSolar.split('-').map(Number);
  const reference = Solar.fromYmdHms(year, month, day, 11, 0, 0).getLunar().getEightChar();
  const referencePillars = { year: reference.getYear(), month: reference.getMonth(), day: reference.getDay(), hour: reference.getTime() };
  for (const [key, expected] of Object.entries(referencePillars)) {
    if (key === 'hour' && profile.timeUnknown) continue;
    assert.equal(data.pillars[key], expected, profile.name + ': independent calendar library ' + key);
  }
  for (const field of ['daewoon', 'sewoon', 'analysisEvidence', 'developer_debug', 'masterAnnualFacts']) {
    assert.equal(data[field], undefined, profile.name + ': preview visibility');
  }
  assert.equal(data.upgrade?.amount, 1000, profile.name);
  const dossier = data.preview?.dossier;
  assert.ok(dossier?.title && dossier?.cards?.length >= 3 && dossier.mission?.title, profile.name);
  return {
    input: profile.birth,
    calendar: profile.calendarType,
    timeUnknown: profile.timeUnknown,
    pillars: data.pillars,
    season: data.preview.season,
    title: dossier.title,
    battlefield: dossier.cards[0].title,
    mission: dossier.mission.title,
    elapsedMs,
  };
}

async function benchmarkFree(origin, profiles) {
  assert.ok(new Set(profiles.map(({ profile }) => profile.birth)).size >= 30);
  const rows = [];
  for (const [index, { profile, expectedSolar }] of profiles.entries()) {
    const route = index % 2 ? '/api/saju' : '/analyze';
    const result = await request(origin, route, { payload: { ...profile, paidReport: false, quickPreview: true } });
    rows.push(previewRow(profile, expectedSolar, result));
    if (profile.calendarType === 'lunar') {
      const equivalentSolar = { ...profile, calendarType: 'solar', birth: expectedSolar };
      const solar = await request(origin, '/analyze', { payload: { ...equivalentSolar, paidReport: false, quickPreview: true } });
      assert.deepEqual(previewRow(equivalentSolar, expectedSolar, solar).pillars, result.data.pillars, profile.name + ': lunar/solar equivalent');
    }
  }
  const sameStemPairs = [];
  for (const stem of new Set(rows.map((row) => row.pillars.day[0]))) {
    const winter = rows.find((row) => row.input.startsWith('1990-01') && row.pillars.day[0] === stem);
    const summer = rows.find((row) => row.input.startsWith('1990-07') && row.pillars.day[0] === stem);
    assert.ok(winter && summer, 'Missing seasonal pair for ' + stem);
    assert.notEqual(winter.pillars.month, summer.pillars.month, stem);
    assert.notEqual(winter.battlefield, summer.battlefield, stem);
    sameStemPairs.push({ stem, winter, summer });
  }
  return { rows, sameStemPairs };
}

function activateOrder(orders, user, product, profile) {
  const order = orders.createBankTransferOrder({
    user_id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    product_id: product,
    report_profile: profile,
  });
  return orders.activatePurchase(order).order.id;
}

async function verifyEntitlements(origin, profile, otherProfile, users, orders) {
  const auth = users.signup({
    name: '벤치마크 계정',
    email: 'saju-benchmark@example.invalid',
    phone: '01000000000',
    password: randomUUID(),
  });
  const purchasePayload = { ...profile, paidReport: true, product_id: ENTRY };
  const verifyStatus = async (route, expected, options) => {
    const { status } = await request(origin, route, options);
    assert.equal(status, expected, route);
    return status;
  };
  const { token } = auth;
  const checks = {
    anonymousEntry: await verifyStatus('/analyze', 401, { payload: purchasePayload }),
    unpurchasedEntry: await verifyStatus('/analyze', 403, { payload: purchasePayload, token }),
    unpurchasedMaster: await verifyStatus('/api/master-job', 403, { payload: profile, token }),
    unauthorizedPdf: await verifyStatus('/pdf', 403),
  };

  const firstOrder = activateOrder(orders, auth.user, ENTRY, profile);
  checks.wrongBirthOnExistingOrder = await verifyStatus('/analyze', 403, {
    payload: { ...otherProfile, paidReport: true, product_id: ENTRY, order_id: firstOrder }, token,
  });
  const secondOrder = activateOrder(orders, auth.user, ENTRY, otherProfile);
  assert.notEqual(firstOrder, secondOrder);
  for (const order of [firstOrder, secondOrder]) {
    const url = '/api/purchases/check?product_id=' + ENTRY + '&order_id=' + encodeURIComponent(order);
    const purchase = await request(origin, url, { token });
    assert.equal(purchase.data.active, true, 'new report subject can retain its own entitlement');
  }
  const historical = {
    report_version: 'historical-fixture',
    calculator_version: 'manseryeok-2.0.0',
    result: '테스트용 이전 리포트',
  };
  orders.saveReportCache({
    user_id: auth.user.id, product_id: ENTRY, profile, response: historical,
  });
  const historicalRoute = '/api/my/report?product_id=' + ENTRY + '&order_id=' + encodeURIComponent(firstOrder);
  const oldReport = await request(origin, historicalRoute, { token });
  assert.equal(oldReport.status, 200, 'existing customers can still open a previous report');
  assert.equal(oldReport.data.response?.result, historical.result);
  assert.equal(oldReport.data.needs_regeneration, true, 'existing customers can request an upgraded report');
  const distinctReport = await request(origin, '/api/my/report?product_id=' + ENTRY + '&order_id=' +
    encodeURIComponent(secondOrder), { token });
  assert.equal(distinctReport.status, 404, 'a distinct purchase cannot read the first order cache');
  const catalog = await request(origin, '/api/products');
  for (const [product, amount] of [[ENTRY, 1000], [MASTER, 9900]]) {
    assert.equal(catalog.data.products.find((item) => item.id === product)?.amount, amount);
  }
  return {
    auth,
    checks: {
      ...checks, distinctReportPurchases: true,
      preservedHistoricalReport: true, historicalRegenerationAllowed: true,
      isolatedOrderCache: true, verifiedOfferPricesKRW: [1000, 9900],
    },
  };
}

async function verifyUnavailableProvider(origin, profile, auth, orders) {
  const { user, token } = auth;
  const entry = await request(origin, '/analyze', {
    payload: { ...profile, paidReport: true, product_id: ENTRY }, token,
  });
  assert.equal(entry.status, 503, 'licensed entry stays retriable without a provider');
  const masterOrder = activateOrder(orders, user, MASTER, profile);
  const master = await request(origin, '/api/master-job', {
    payload: { ...profile, order_id: masterOrder }, token,
  });
  assert.equal(master.status, 202);
  const route = '/api/master-job?order_id=' + encodeURIComponent(masterOrder);
  let status;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    status = await request(origin, route, { token });
    assert.equal(status.status, 200);
    if (status.data.state !== 'running') break;
    await wait(80);
  }
  assert.equal(status?.data.state, 'failed', 'master must distinguish failure from generation');
  for (const product of [ENTRY, MASTER]) {
    const entitlement = await request(origin, '/api/purchases/check?product_id=' + product, { token });
    assert.equal(entitlement.data.active, true, 'failed generation retains existing purchase');
  }
  return { licensedEntryStatus: entry.status, licensedMasterState: status.data.state, bothEntitlementsRetained: true };
}

async function getMaster(origin, profile, order, token) {
  const start = performance.now();
  const response = await request(origin, '/api/master-job', {
    token, payload: { ...profile, order_id: order },
  });
  assert.equal(response.status, 202, 'master start');
  const until = Date.now() + 35 * 60_000;
  while (Date.now() < until) {
    await wait(1500);
    const status = await request(origin, '/api/master-job?order_id=' + encodeURIComponent(order), { token });
    assert.equal(status.status, 200, 'master status');
    if (status.data.state === 'done') {
      const cache = await getCachedReport(origin, MASTER, order, token);
      return { data: cache.response, elapsedMs: Math.round(performance.now() - start) };
    }
    assert.equal(status.data.state, 'running', 'master did not complete');
  }
  throw new Error('Master generation exceeded the 35-minute benchmark limit.');
}

async function getCachedReport(origin, product, order, token) {
  const response = await request(origin, '/api/my/report?product_id=' + product +
    '&order_id=' + encodeURIComponent(order), { token });
  assert.equal(response.status, 200, 'paid report accessible through existing purchase');
  assert.equal(response.data.cached, true);
  assert.notEqual(response.data.needs_regeneration, true);
  return response.data;
}

function measuredUsage(file) {
  if (!fs.existsSync(file)) return null;
  const events = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  if (!events.length) return null;
  return {
    calls: events.length,
    successfulCalls: events.filter((event) => event.ok).length,
    retries: events.length - new Set(events.map((event) => event.requestId + '/' + event.purpose)).size,
    models: [...new Set(events.map((event) => event.model).filter(Boolean))],
    inputTokens: events.reduce((sum, event) => sum + (event.inputTokens || 0), 0),
    cachedInputTokens: events.reduce((sum, event) => sum + (event.cachedInputTokens || 0), 0),
    outputTokens: events.reduce((sum, event) => sum + (event.outputTokens || 0), 0),
    reasoningTokens: events.reduce((sum, event) => sum + (event.reasoningTokens || 0), 0),
    estimatedCostUSD: events.every((event) => Number.isFinite(event.estimatedCostUSD))
      ? Number(events.reduce((sum, event) => sum + event.estimatedCostUSD, 0).toFixed(8))
      : null,
  };
}

async function benchmarkPaid(origin, cases, users, orders, metricsPath) {
  const results = [];
  for (const [index, profile] of cases.entries()) {
    const { user, token } = users.signup({
      name: profile.name,
      email: 'paid-benchmark-' + index + '@example.invalid',
      phone: '01000000001',
      password: randomUUID(),
    });
    for (const [product, amount] of [[ENTRY, 1000], [MASTER, 9900]]) {
      fs.rmSync(metricsPath, { force: true });
      const order = activateOrder(orders, user, product, profile);
      const { data, elapsedMs, status } = product === MASTER
        ? await getMaster(origin, profile, order, token)
        : await request(origin, '/analyze', {
          payload: { ...profile, paidReport: true, product_id: product, order_id: order },
          token, timeout: 5 * 60_000,
        });
      if (product === ENTRY) assert.equal(status, 200, 'entry generation did not complete');
      assert.equal(data.access_level, 'paid');
      assert.equal(data.product_id, product);
      assert.ok(data.result?.length > 500, 'report body');
      assert.ok(data.daewoon?.list?.length && data.sewoon?.list?.length, 'calculated luck cycles');
      const cached = await getCachedReport(origin, product, order, token);
      assert.equal(cached.profile.birth, profile.birth);
      assert.equal(cached.response.result, data.result);
      results.push({
        input: profile.birth,
        calendar: profile.calendarType,
        product,
        amountKRW: amount,
        engineVersion: data.engine_version || null,
        chars: [...data.result].length,
        reportSha256: createHash('sha256').update(data.result).digest('hex'),
        elapsedMs,
        paidCacheReopened: true,
        usage: measuredUsage(metricsPath),
      });
    }
  }
  return results;
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saju-benchmark-'));
  const metricsPath = path.join(directory, 'model-usage.ndjson');
  process.env.SAJUWAR_DATA_DIR = directory;
  process.env.SAJUWAR_ENGINE_METRICS_PATH = metricsPath;
  process.env.SAJUWAR_ENV = 'development';
  process.env.SAJUWAR_ENABLE_DEVELOPER_MODE = 'false';
  process.env.SAJUWAR_ORDER_WEBHOOK_URL = '';
  process.env.DOTENV_CONFIG_QUIET = 'true';
  if (!options.livePaid) process.env.OPENAI_API_KEY = '';
  let server;
  try {
    const { app } = require('../server');
    const users = require('../user_store').createUserStore(directory);
    const orders = require('../order_store').createOrderStore(directory);
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    const profiles = syntheticProfiles();
    const free = await benchmarkFree(origin, profiles);
    const { auth, checks } = await verifyEntitlements(origin, profiles[0].profile, profiles[1].profile, users, orders);
    const matchingPair = free.sameStemPairs[0];
    const paidCases = [matchingPair.winter, matchingPair.summer]
      .slice(0, options.sampleCount)
      .map((row) => profiles.find(({ profile }) => profile.birth === row.input).profile);
    const measuredPaid = options.livePaid
      ? await benchmarkPaid(origin, paidCases, users, orders, metricsPath)
      : [];
    const unavailableProvider = options.livePaid
      ? null : await verifyUnavailableProvider(origin, profiles[0].profile, auth, orders);
    const durations = free.rows.map(row => row.elapsedMs).sort((a, b) => a - b);
    process.stdout.write(JSON.stringify({
      mode: options.livePaid ? 'live_provider_synthetic_accounts' : 'local_http_no_model_calls',
      syntheticProfiles: free.rows.length,
      distinctInputs: new Set(free.rows.map((row) => row.input)).size,
      verifiedLunarSolarEquivalents: free.rows.filter((row) => row.calendar === 'lunar').length,
      verifiedSameStemSeasonPairs: free.sameStemPairs.length,
      crossCheckedPillars: free.rows.length,
      freeServiceLatencyMS: {
        p50: durations[Math.ceil(durations.length * 0.50) - 1],
        p95: durations[Math.ceil(durations.length * 0.95) - 1],
      },
      free: free.rows,
      sameStemPairs: free.sameStemPairs.map(({ stem, winter, summer }) => ({
        stem, winter: winter.input, summer: summer.input,
        winterBattlefield: winter.battlefield, summerBattlefield: summer.battlefield,
      })),
      entitlements: checks,
      unavailableProvider,
      paid: { status: options.livePaid ? 'generated' : 'skipped_requires_explicit_authorized_provider', reports: measuredPaid },
    }, null, 2) + '\n');
  } finally {
    if (server?.listening) {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    }
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error('Benchmark failed:', error.message);
  process.exitCode = 1;
});
