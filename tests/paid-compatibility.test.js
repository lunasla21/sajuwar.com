const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const dataDir = mkdtempSync(path.join(os.tmpdir(), "sajuwar-paid-compatibility-"));
const adminKey = "test-compatibility-admin";
process.env.SAJUWAR_DATA_DIR = dataDir;
process.env.SAJUWAR_ADMIN_KEY = adminKey;
process.env.SAJUWAR_BANK_NAME = "테스트 은행";
process.env.SAJUWAR_BANK_ACCOUNT = "00000000";
process.env.SAJUWAR_BANK_HOLDER = "테스트";
process.env.SAJUWAR_ORDER_WEBHOOK_URL = "";
process.env.SAJUWAR_TOSS_CLIENT_KEY = "";
process.env.SAJUWAR_TOSS_SECRET_KEY = "";
process.env.OPENAI_API_KEY = "";

const { app } = require("../server");

const profile = {
  relationshipType: "결혼 궁합",
  people: [
    { name: "전략가 A", birth: "2000-05-02", time: "14:00", gender: "male", calendarType: "solar" },
    { name: "전략가 B", birth: "2000-05-11", time: "14:00", gender: "female", calendarType: "solar" },
  ],
};
const tiers = [
  { id: "compatibility_connection", name: "운명의 연결고리", amount: 1900, years: 0 },
  { id: "compatibility_master", name: "마스터 궁합북", amount: 19800, years: 5 },
  { id: "compatibility_union", name: "운명 공동체", amount: 49800, years: 10 },
];

let server;
let origin;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  origin = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  try {
    if (server?.listening) {
      await new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
      });
    }
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

async function request(route, { token, body, admin } = {}) {
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  if (admin) headers.set("X-Sajuwar-Admin-Key", adminKey);
  if (body) headers.set("Content-Type", "application/json");
  const response = await fetch(origin + route, {
    headers,
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json(), headers: response.headers };
}

async function signup(label) {
  const result = await request("/api/auth/signup", {
    body: { name: label, email: label + "@example.com", phone: "01012345678", password: "test-password" },
  });
  assert.equal(result.status, 200);
  return result.data.token;
}

function order(token, product, input = profile, fields = {}) {
  return request("/api/orders/bank-transfer", {
    token,
    body: { product_id: product, compatibility_profile: input, terms_accepted: true, ...fields },
  });
}

function report(token, product, orderId, extra = {}) {
  const parameters = new URLSearchParams({ product_id: product, order_id: orderId, ...extra });
  return request("/api/compatibility/report?" + parameters, { token });
}

function administer(orderId, action) {
  return request("/api/admin/orders/" + orderId + "/" + action, { body: {}, admin: true });
}

test("catalog prices and bank transfer orders use the three exact compatibility SKUs", async () => {
  const { data } = await request("/api/products");
  const buyer = await signup("prices");

  for (const tier of tiers) {
    const product = data.products.find(item => item.id === tier.id);
    assert.equal(product?.name, tier.name);
    assert.equal(product.amount, tier.amount);
    assert.equal((await order(buyer, tier.id, profile, { amount: tier.amount - 1 })).status, 400);
    const created = await order(buyer, tier.id);
    assert.equal(created.status, 200);
    assert.equal(created.data.order.amount, tier.amount);
    assert.equal(created.data.order.product_id, tier.id);
  }
});

test("the paid report requires its own active order and keeps its personal data private", async () => {
  const buyer = await signup("buyer");
  const outsider = await signup("outsider");
  const tier = tiers[0].id;
  const created = await order(buyer, tier);
  assert.equal(created.status, 200);
  const id = created.data.order.id;
  const orderRoute = "/api/orders/" + id + "/deposit-complete";

  assert.equal((await report(null, tier, id)).status, 401);
  assert.equal((await report(outsider, tier, id)).status, 403);
  assert.equal((await report(buyer, tier, id)).status, 409);
  assert.equal((await request(orderRoute, { token: buyer, body: { depositor_name: "구매자" } })).status, 200);
  assert.equal((await report(buyer, tier, id)).status, 409);
  assert.equal((await administer(id, "confirm")).status, 200);

  const paid = await report(buyer, tier, id, {
    birth: "1999-09-09",
    relationshipType: "사업 궁합",
    compatibility_profile: JSON.stringify({ ...profile, people: [] }),
  });
  assert.equal(paid.status, 200);
  assert.match(paid.headers.get("cache-control"), /no-store/i);
  assert.equal(paid.data.relationshipType, profile.relationshipType);
  assert.deepEqual(paid.data.people.map(person => person.name), profile.people.map(person => person.name));
  assert.deepEqual(paid.data.people.map(person => person.pillars.day), ["庚申", "己巳"]);
  assert.equal((await report(outsider, tier, id)).status, 403);
  assert.equal((await report(buyer, tiers[1].id, id)).status, 403);
  const source = await fetch(origin + "/compatibility_report.js");
  assert.equal(source.status, 404);

  assert.equal((await administer(id, "revoke")).status, 200);
  assert.equal((await report(buyer, tier, id)).status, 409);
});

test("retries for the same pair find the same order and a different pair keeps its own access", async () => {
  const buyer = await signup("pairs");
  const tier = tiers[0].id;
  const first = await order(buyer, tier);
  assert.equal(first.status, 200);
  const firstId = first.data.order.id;
  const reversed = await order(buyer, tier, { ...profile, people: [...profile.people].reverse() });
  assert.equal(reversed.status, 409);
  assert.equal(reversed.data.order.id, firstId);
  const second = await order(buyer, tier, {
    ...profile,
    people: [profile.people[0], { ...profile.people[1], name: "전략가 C", birth: "2000-05-12" }],
  });
  assert.equal(second.status, 200);
  const secondId = second.data.order.id;
  assert.notEqual(secondId, firstId);

  assert.equal((await administer(firstId, "confirm")).status, 200);
  assert.equal((await report(buyer, tier, firstId)).status, 200);
  assert.equal((await report(buyer, tier, secondId)).status, 409);
  assert.equal((await administer(secondId, "confirm")).status, 200);
  assert.equal((await report(buyer, tier, firstId)).data.people[1].name, "전략가 B");
  assert.equal((await report(buyer, tier, secondId)).data.people[1].name, "전략가 C");
});

test("the purchased tier controls report depth, its year map and the PDF action", async () => {
  const buyer = await signup("tiers");
  const reports = [];

  for (const tier of tiers) {
    const created = await order(buyer, tier.id);
    assert.equal(created.status, 200);
    const id = created.data.order.id;
    assert.equal((await administer(id, "confirm")).status, 200);
    const result = await report(buyer, tier.id, id);
    assert.equal(result.status, 200);
    assert.equal(result.data.product.id, tier.id);
    assert.equal(result.data.product.amount, tier.amount);
    assert.equal(result.data.pdfAvailable, tier.years > 0);
    assert.equal((result.data.timeline || []).length, tier.years);
    assert.ok(result.data.sections.every(section => section.title && section.paragraphs.some(Boolean)));
    for (const [index, year] of (result.data.timeline || []).entries()) {
      assert.equal(year.year, result.data.timeline[0].year + index);
      assert.match(year.ganji, /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      assert.deepEqual(year.people.map(person => person.name), profile.people.map(person => person.name));
      assert.ok(year.people.every(person => person.summary));
    }
    reports.push(result.data);
  }

  assert.ok(reports[1].sections.length > reports[0].sections.length);
  assert.ok(reports[2].sections.length > reports[1].sections.length);
});

test("checkout rejects incomplete or impossible birth records before taking payment", async () => {
  const buyer = await signup("invalid");
  const tier = tiers[0].id;
  for (const input of [
    {},
    { ...profile, people: [profile.people[0]] },
    { ...profile, people: [{ ...profile.people[0], birth: "2000-02-30" }, profile.people[1]] },
    { ...profile, people: [{ ...profile.people[0], time: "25:00" }, profile.people[1]] },
    { ...profile, people: [{ ...profile.people[0], birth: "2000-01-31", calendarType: "lunar" }, profile.people[1]] },
  ]) {
    assert.equal((await order(buyer, tier, input)).status, 400);
  }
  const { data } = await request("/api/my/orders", { token: buyer });
  assert.deepEqual(data.orders, []);
});
