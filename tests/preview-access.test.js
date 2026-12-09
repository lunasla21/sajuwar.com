const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sajuwar-preview-'));
process.env.SAJUWAR_DATA_DIR = tempDir;
process.env.OPENAI_API_KEY = '';
process.env.SAJUWAR_ADMIN_KEY = '';
const { app } = require('../server');
const { createUserStore } = require('../user_store');
const { createOrderStore } = require('../order_store');
const { buildFreePreview } = require('../preview_report');
let server, origin;
const profile = { name: '테스트전략가', birth: '1990-01-15', time: '12:00', gender: 'female', calendarType: 'solar', timeUnknown: true, birthCountry: 'KR', birthRegion: '서울' };
before(async () => { server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve)); origin = 'http://127.0.0.1:' + server.address().port; });
after(async () => { await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }); fs.rmSync(tempDir, { recursive: true, force: true }); });
async function analyze(route, payload, token = '') {
  const response = await fetch(origin + route, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(payload) });
  return { status: response.status, data: await response.json() };
}
test('public analysis aliases return a bounded preview, even with forged developer flags', async () => {
  for (const route of ['/analyze', '/api/saju']) {
    const r = await analyze(route, { ...profile, paidReport: false, developerMode: true });
    assert.equal(r.status, 200); assert.equal(r.data.access_level, 'preview');
    assert.ok(r.data.preview.type && r.data.preview.weapon && r.data.preview.summary);
    assert.equal(r.data.preview.dossier.equipment.length, 2);
    assert.ok(r.data.result.length < 4000);
    for (const key of ['daewoon', 'sewoon', 'dailyLuck', 'analysisEvidence', 'developer_debug']) assert.equal(r.data[key], undefined);
    assert.equal(r.data.pillars.hour, '미상'); assert.equal(r.data.upgrade.amount, 1000);
  }
});
test('preview types follow calculated stems and do not expose full report data', () => {
  const wood = buildFreePreview({ name: 'A', pillars: { day: '甲子' } });
  const metal = buildFreePreview({ name: 'A', pillars: { day: '庚子' } });
  assert.notEqual(wood.preview.type, metal.preview.type);
  assert.match(wood.preview.basis, /일간 甲/);
});
test('requesting paid content requires login and an active product purchase', async () => {
  const paidRequest = { ...profile, paidReport: true, product_id: 'premium_report' };
  assert.equal((await analyze('/analyze', paidRequest)).status, 401);
  const users = createUserStore(tempDir);
  const auth = users.signup({ name: 'Unpaid', email: 'unpaid@example.com', phone: '01012345678', password: 'test-password' });
  assert.equal((await analyze('/api/saju', paidRequest, auth.token)).status, 403);
});
test('provider absence preserves the old report and bound entitlement for a free retry', async () => {
  const users = createUserStore(tempDir), orders = createOrderStore(tempDir);
  const auth = users.signup({ name: 'Paid', email: 'paid@example.com', phone: '01012345678', password: 'test-password' });
  const order = orders.createBankTransferOrder({ user_id: auth.user.id, name: auth.user.name, email: auth.user.email,
    phone: auth.user.phone, product_id: 'premium_report', report_profile: profile });
  orders.activatePurchase(order);
  orders.saveReportCache({ user_id: auth.user.id, product_id: 'premium_report', profile, response: { result: '기존 리포트' } });
  const r = await analyze('/analyze', { ...profile, paidReport: true, product_id: 'premium_report', order_id: order.id }, auth.token);
  assert.equal(r.status, 503);
  const cachedResponse = await fetch(origin + '/api/my/report?product_id=premium_report&order_id=' + order.id,
    { headers: { Authorization: 'Bearer ' + auth.token } });
  assert.equal(cachedResponse.status, 200);
  const cached = await cachedResponse.json();
  assert.equal(cached.needs_regeneration, true);
  assert.equal(cached.profile.timeUnknown, true);
  assert.equal(cached.profile.birthRegion, '서울');
  assert.equal(cached.response.result, '기존 리포트');
  assert.equal((await analyze('/analyze', { ...profile, paidReport: true, product_id: 'master_intelligence_report' }, auth.token)).status, 403);
  assert.equal((await analyze('/analyze', { ...profile, birth: '1991-01-15', paidReport: true, product_id: 'premium_report' }, auth.token)).status, 403);
});


test('stored files cannot be read through static or encoded paths', async () => {
  const dataDir = path.join(__dirname, '..', 'data');
  const fileName = 'static-access-test-' + process.pid + '.json';
  const file = path.join(dataDir, fileName);
  fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file, '{"test":"must remain private"}');
  try {
    for (const route of ['/data/' + fileName, '/%64ata/' + fileName, '/data%2F' + fileName, '//data//' + fileName]) {
      const response = await fetch(origin + route);
      assert.equal(response.status, 404, route);
    }
  } finally { fs.unlinkSync(file); try { fs.rmdirSync(dataDir); } catch {} }
});

test('adjacent solar birthdays produce distinct day pillars and base archetypes', async () => {
  const rows = [];
  for (let d=15; d<25; d++) {
    const birth='1990-01-'+d;
    const r=await analyze('/analyze',{...profile,birth});
    assert.equal(r.status,200);
    assert.equal(r.data.pillars.solarDate,birth);
    rows.push(r.data);
  }
  assert.equal(new Set(rows.map(r=>r.pillars.day)).size,10);
  assert.equal(new Set(rows.map(r=>r.preview.baseType)).size,10);
});
test('same day stem in different seasonal environments produces different strategy types', () => {
  const a=buildFreePreview({pillars:{day:'壬子',month:'壬子',year:'壬寅',hour:'庚子'}});
  const b=buildFreePreview({pillars:{day:'壬寅',month:'丙午',year:'壬寅',hour:'庚子'}});
  assert.equal(a.preview.baseType,b.preview.baseType);
  assert.notEqual(a.preview.type,b.preview.type);
  assert.notEqual(a.preview.summary,b.preview.summary);
  assert.notEqual(a.preview.profileKey,b.preview.profileKey);
});

test('free dossier personalizes the weapon, battlefield and next question without using unknown hour', () => {
  const winter = { day: '丙寅', month: '丙子', year: '己巳', hour: '甲午' };
  const preview = buildFreePreview({ pillars: winter, timeUnknown: true });
  const summer = buildFreePreview({ pillars: { ...winter, day: '丙午', month: '丙午' }, timeUnknown: true });
  const otherWeapon = buildFreePreview({ pillars: { ...winter, day: '甲寅' }, timeUnknown: true });
  const changedHour = buildFreePreview({ pillars: { ...winter, hour: '癸酉' }, timeUnknown: true });
  const { dossier, counts } = preview.preview;

  assert.equal(dossier.cards.length, 5);
  assert.match(dossier.cards[0].source, /子/);
  assert.match(dossier.cards[4].source, /寅/);
  assert.equal(counts.화, 3);
  assert.equal(dossier.title, summer.preview.dossier.title);
  assert.notEqual(dossier.cards[0].title, summer.preview.dossier.cards[0].title);
  assert.notEqual(dossier.cards[4].source, summer.preview.dossier.cards[4].source);
  assert.notEqual(dossier.mission.body, otherWeapon.preview.dossier.mission.body);
  assert.notEqual(dossier.next.body, otherWeapon.preview.dossier.next.body);
  assert.deepEqual(dossier, changedHour.preview.dossier);
  assert.equal(preview.upgrade.url, '/payment.html?product=premium_report');
  assert.equal(preview.upgrade.amount, 1000);
});
