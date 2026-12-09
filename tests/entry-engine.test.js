const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { estimateCostUSD } = require('../analysis_engine');

async function listen(t, server) {
  server.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return 'http://127.0.0.1:' + server.address().port;
}

test('entry HTTP flow validates and repairs mock-provider output before replacing its cache', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sajuwar-entry-engine-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const requests = [];
  const knowledge = require('../saju_knowledge').createSajuKnowledgeIndex(path.resolve(__dirname, '..'));
  assert.ok(knowledge.inventory.reconstructedRules > 0);
  const providerUrl = await listen(t, http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const request = JSON.parse(raw);
    requests.push(request);
    const prompt = request.messages.find(message => message.role === 'user').content;
    const annual = JSON.parse(prompt.match(/공개 범위 내 확정 세운: (\[.*\])/u)[1]);
    const bodies = [
      '월지 丑의 늦겨울 기운과 일간 辛의 금을 비교합니다. 뿌리의 위치와 계절을 살펴, 밖에서 들어온 조건과 이미 갖춘 자원을 구분합니다.',
      '계절의 차가움을 조후 관점에서 읽고, 辛의 정밀함이 어떤 환경에서 과해지는지 실제 글자와 생활 속 선택으로 연결합니다.',
      '토와 금의 연결을 관찰합니다. 자원은 어느 자리에 놓였는지에 따라 작용이 달라지므로 개수만으로 순위를 매기기 어렵습니다.',
      '일지 巳에 놓인 자리의 주제를 관계에 연결합니다. 역할을 좁게 정할 때와 상호 협력의 조건을 열어둘 때의 차이를 따로 점검합니다.',
      '지장간은 겉에 표시된 오행과 구분하여 읽습니다. 실제 역할을 먼저 확인하고, 결과물의 어떤 부분에 그 힘을 쓸지 구체적으로 생각합니다.',
      '재물은 수입의 조건과 비용의 관리로 나누고, 직업은 작업의 완성도와 요구되는 속도를 먼저 비교하는 방식으로 살펴볼 수 있습니다.',
      '인연에서는 서로 반응하는 방식을 조율할 여지가 있습니다. 일의 일정과 관계의 약속이 충돌할 때 어떤 기준을 쓸지 구체적으로 대화합니다.',
      annual[0].year + '년 ' + annual[0].ganji + '는 올해의 활동 조건을 살피는 단서입니다. 핵심 목표를 정리하고 현실에서 달라진 조건을 기록합니다.',
      annual[1].year + '년 ' + annual[1].ganji + '는 다음 해에 재검토할 활동 조건입니다. 기존 계획에서 오래 유지할 수 있는 한 가지를 고릅니다.',
      '먼저 매주 한 번, 결과물 한 부분의 기준을 점검합니다. 잘 작동한 방식은 다음 주에 다시 쓰고 바뀐 조건은 따로 기록합니다.',
    ];
    const details = [
      '계절의 배경과 원국에서 버티는 힘을 차례대로 비교하고, 결론을 바꾸는 조건이 있는지 원국의 다른 자리에서도 찾아봅니다.',
      '일을 빠르게 끝내는 상황과 높은 품질이 필요한 상황을 나누어 판단 기준을 다르게 정해 보는 방식을 예로 들 수 있습니다.',
      '겉으로 보이는 배치와 숨은 기운의 상대적인 연결은 일의 속도나 기준에 어떤 영향을 주는지 확인하는 데 씁니다.',
      '일상에서 의견이 갈리는 한 장면을 떠올린 뒤 먼저 조정할 수 있는 책임과 함께 논의할 일들을 각각 적어보세요.',
      '드러난 역할에만 익숙해지면 준비 과정에서 발휘되는 역량을 놓치기 쉽습니다. 최근 일을 돌아보며 숨은 기여를 찾아보세요.',
      '일의 성과가 곧바로 현금으로 이어지는 구조인지, 품질을 높이는 데 드는 시간까지 감안해야 하는지부터 살펴봅니다.',
      '정해진 시간이 쌓이면 대화하기 쉬워집니다. 일정이 달라지는 경우에는 당연하다고 여긴 조건부터 다시 맞춰봅니다.',
      '올해의 선택은 한번에 확대하기보다 실제 반응을 확인할 수 있는 작은 범위에서 실행하고 그 결과에 따라 조정해 보세요.',
      '내년에는 새 일을 선택하기 앞서 지속 가능한 기준을 먼저 정합니다. 이전 방식의 문제점과 살려야 할 장점을 따로 기록합니다.',
      '이번 주에 바꿀 한 가지와 지킬 한 가지를 나누고, 다음 결정에서 그 차이가 어떤 결과를 가져왔는지 비교합니다.',
    ];
    const content = requests.length === 1
      ? '1. 잘못된 출력\n일간 甲이라고 가정합니다.'
      : bodies.map((body, index) => (index + 1) + '. 테스트 항목\n' + body + ' ' + details[index]).join('\n\n');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 1000, completion_tokens: 500, prompt_tokens_details: { cached_tokens: 100 } } }));
  }));

  process.env.SAJUWAR_DATA_DIR = dir;
  process.env.OPENAI_API_KEY = 'local-fixture-key';
  process.env.OPENAI_BASE_URL = providerUrl + '/v1';
  process.env.SAJUWAR_MASTER_CUSTOM_GUIDANCE = '테스트 전용 기준. 원국과 계절을 근거로 작성한다.';
  process.env.SAJUWAR_ENTRY_MODEL = 'gpt-5-mini';
  process.env.SAJUWAR_ENGINE_METRICS_PATH = path.join(dir, 'metrics.ndjson');
  const { app } = require('../server');
  const origin = await listen(t, http.createServer(app));
  const { createOrderStore } = require('../order_store');
  const { createUserStore } = require('../user_store');
  const orders = createOrderStore(dir);
  const users = createUserStore(dir);
  const { user, token } = users.signup({ name: '검증용', email: 'engine-test@example.invalid', phone: '01012345678', password: 'test-password' });
  const profile = { name: '검증용', birth: '1990-01-16', time: '12:00', gender: 'female', calendarType: 'solar', timeUnknown: true };
  const product_id = 'premium_report';
  const order = orders.createBankTransferOrder({ user_id: user.id, ...user, product_id, report_profile: profile });
  orders.activatePurchase(order);
  orders.saveReportCache({ user_id: user.id, product_id, profile, response: { result: '이전 리포트', developer_debug: { prompt: 'fixture secret' } } });
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
  const cacheURL = origin + '/api/my/report?product_id=' + product_id + '&order_id=' + order.id;
  const old = await (await fetch(cacheURL, { headers })).json();
  assert.equal(old.needs_regeneration, true);
  assert.equal(old.response.result, '이전 리포트');
  assert.equal(old.response.developer_debug, undefined);

  const response = await fetch(origin + '/analyze', { method: 'POST', headers, body: JSON.stringify({ ...profile, paidReport: true, product_id, order_id: order.id }) });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  assert.match(data.result, /일간 辛/);
  assert.equal(data.pillars.hour, '미상');
  assert.equal(data.sewoon.list.length, 2);
  assert.equal(requests.length, 2);
  assert.match(requests[1].messages.at(-1).content, /이전 결과의 검증/);
  assert.equal(requests[0].model, 'gpt-5-mini');
  assert.equal(requests[0].temperature, undefined);
  assert.equal(requests[0].reasoning_effort, 'low');
  const saved = await (await fetch(cacheURL, { headers })).json();
  assert.equal(saved.needs_regeneration, false);
  assert.equal(saved.response.result, data.result);
  const events = fs.readFileSync(process.env.SAJUWAR_ENGINE_METRICS_PATH, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(events.length, 2);
  for (const event of events) {
    assert.equal(event.estimatedCostUSD, estimateCostUSD('gpt-5-mini', { prompt_tokens: 1000, completion_tokens: 500, prompt_tokens_details: { cached_tokens: 100 } }));
    assert.equal(event.messages, undefined);
  }
});
