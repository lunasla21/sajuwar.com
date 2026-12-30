(async () => {
  const $ = id => document.getElementById(id);
  const token = localStorage.getItem('sajuwar_auth_token') || '';
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
  const message = $('message');
  let products = [], user, config, order, bank;
  const requestedOrder = new URLSearchParams(location.search).get('order_id');
  let statusTimer, statusInFlight = false, receiptTerminal = false, depositSubmitting = false, depositVersion = 0;
  const compatibilityProfileStorageKey = 'sajuwar-compatibility-profile';
  let compatibilityProfile;
  try {
    const saved = JSON.parse(sessionStorage.getItem(compatibilityProfileStorageKey) || 'null');
    if (saved?.people?.length === 2 && saved.people.every(person => person?.name && person?.birth && person?.time) && saved.relationshipType) {
      compatibilityProfile = saved;
    }
  } catch {}
  const descriptions = {
    premium_report: ['원국의 전장·강점·취약점 분석', '지장간에 숨은 무기와 활용 조건', '대운·세운의 흐름과 실행 전략'],
    premium_ai_report: ['나의 원국과 핵심 무기', '2027년 연간 흐름과 월별 기회·주의 구간 (입춘 기준)', '재물·직업·관계의 행동 전략'],
    master_intelligence_report: ['원국 정밀 분석과 숨은 아이템', '10년 대운과 장기 전장 지도', '중요한 선택과 타이밍 전략'],
    compatibility_report: ['두 사람의 강점과 관계 흐름', '반복되는 충돌과 소통 지점', '함께 선택할 행동 가이드'],
    compatibility_connection: ['애정과 두 사람의 성향', '끌림·갈등과 대화 주제'],
    compatibility_master: ['결혼·공동재정·친밀감', '5년 관계 지도와 PDF 리포트'],
    compatibility_union: ['두 사람의 원국·대운·세운', '10년 관계 지도·관계 전략과 PDF 리포트'],
    saju_lecture: ['사주전쟁 강의 이용권', '강의 구성과 이용 안내는 강의 페이지에서 확인하세요.'],
  };
  const selected = () => products.find(p => p.id === $('productId').value);
  const money = amount => amount.toLocaleString('ko-KR') + '원';
  const returnPath = () => '/payment.html?product=' + encodeURIComponent($('productId').value);
  function saveDraft() { sessionStorage.setItem('sajuwar_checkout_draft', JSON.stringify({ email: $('buyerEmail').value, phone: $('buyerPhone').value, application: $('application').value })); }
  const isBirthReport = () => ['premium_report','premium_ai_report','master_intelligence_report'].includes(selected()?.id);
  const isCompatibilityReport = () => selected()?.requiresCompatibilityProfile === true;
  function reportProfile(){return {name:$('reportName').value.trim(),birth:$('reportBirth').value,time:$('reportUnknown').checked?'12:00':$('reportTime').value,calendarType:$('reportCalendar').value,gender:$('reportGender').value,timeUnknown:$('reportUnknown').checked,birthCountry:$('reportCountry').value.trim()||'KR',birthRegion:$('reportRegion').value.trim()||'서울'};}
  function syncProfileFields(){const active=isBirthReport();$('reportProfileFields').hidden=!active;for(const id of ['reportName','reportBirth','reportTime']){$(id).required=active&&(id!=='reportTime'||!$('reportUnknown').checked);$(id).disabled=!active||(id==='reportTime'&&$('reportUnknown').checked);}}
  function syncCompatibilityProfile() {
    $('compatibilityProfileFields').hidden = !isCompatibilityReport();
    if (!isCompatibilityReport()) return;
    $('compatibilityProfileStatus').textContent = compatibilityProfile
      ? `${compatibilityProfile.relationshipType} · 주문에 연결할 두 사람을 확인해주세요.`
      : '궁합 화면에서 두 사람의 출생정보를 입력하면 결제를 진행할 수 있습니다.';
    const entries = compatibilityProfile?.people || [];
    $('compatibilityProfileSummary').replaceChildren(...entries.map(person => {
      const item = document.createElement('li');
      const calendar = person.calendarType === 'lunar' ? '음력' : '양력';
      item.textContent = `${person.name} · ${calendar} ${person.birth} ${person.time}`;
      return item;
    }));
  }
  $('reportUnknown').addEventListener('change',syncProfileFields);
  try{const p=JSON.parse(localStorage.getItem('sajuwar_report_profile')||'{}');for(const [id,key] of Object.entries({reportName:'name',reportBirth:'birth',reportTime:'time',reportCalendar:'calendarType',reportGender:'gender',reportCountry:'birthCountry',reportRegion:'birthRegion'})){if(p[key])$(id).value=p[key];}$('reportUnknown').checked=p.timeUnknown===true;}catch{}
  function render() {
    const p = selected(); if (!p) return; syncProfileFields(); syncCompatibilityProfile();
    $('selectedProductName').textContent = p.campaign_year ? p.campaign_year + ' ' + p.name : p.name;
    $('amount').textContent = money(p.amount);
    $('deliveryPeriod').textContent = p.id === 'saju_lecture' ? '제공 일정 및 이용기간 확정 전으로 신규 구매를 받지 않습니다.' : '결제 승인(무통장입금은 입금 확인) 후 분석 대상 1건의 디지털 리포트 이용권을 제공합니다. 결제 승인일(무통장입금은 입금 확인일)부터 3개월 동안 구매한 리포트를 추가 결제 없이 다시 열람할 수 있습니다. 지원되는 상품은 PDF 저장이 가능합니다.';
    $('description').replaceChildren(...(descriptions[p.id] || []).map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
    $('loginLink').href = '/login.html?return=' + encodeURIComponent(returnPath());
    if (!requestedOrder) history.replaceState(null, '', returnPath());
    const missingCompatibilityProfile = isCompatibilityReport() && !compatibilityProfile;
    $('cardButton').disabled = !user || !config.enabled || missingCompatibilityProfile;
    $('cardButton').textContent = config.enabled ? (config.testMode ? '테스트 카드 · 간편결제' : '카드 · 간편결제로 ' + money(p.amount) + ' 결제') : '카드 · 간편결제 준비 중';
    if(config.provider==='inicis')$('cardButton').textContent=config.testMode?'KG이니시스 테스트 카드 결제':'KG이니시스 신용카드 '+money(p.amount)+' 결제';
    $('cardNote').textContent = config.enabled ? (config.testMode ? '테스트 결제입니다. 실제 청구와 리포트 이용권 지급은 이루어지지 않습니다.' : '결제 승인 후 구매한 리포트를 이용할 수 있어요.') : '카드 · 간편결제 서비스는 준비 중입니다.';
    $('bankButton').disabled = !user || !config.bankEnabled || missingCompatibilityProfile;
    if (!config.bankEnabled) $('bankButton').textContent = '무통장입금 준비 중';
  }
  function valid() {
    if (!user) { location.href = $('loginLink').href; return false; }
    if (isCompatibilityReport() && !compatibilityProfile) return false;
    return $('paymentForm').reportValidity();
  }
  async function jsonRequest(url, body) {
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) { const error = new Error(data.error || '요청을 처리하지 못했습니다.'); error.order = data.order; throw error; }
    return data;
  }
  function payload() {
    const fields = {
      product_id: selected().id,
      email: $('buyerEmail').value.trim(),
      phone: $('buyerPhone').value.trim(),
      application: $('application').value.trim(),
      terms_accepted: $('consent').checked,
    };
    if (isBirthReport()) fields.report_profile = reportProfile();
    if (isCompatibilityReport()) fields.compatibility_profile = compatibilityProfile;
    return fields;
  }
  function stopStatusTimer() { clearTimeout(statusTimer); statusTimer = undefined; }
  function scheduleStatus(delay = 5000) {
    stopStatusTimer();
    if (order && !receiptTerminal && !document.hidden) statusTimer = setTimeout(refreshDeposit, delay);
  }
  function renderDepositState(active) {
    const confirmed = order.status === '확인완료', canceled = order.status === '취소';
    const reported = Boolean(order.deposit_marked_at);
    receiptTerminal = canceled || confirmed && (active || (Date.parse(order.access_expires_at || '') <= Date.now()));
    $('depositEyebrow').textContent = confirmed ? 'PAYMENT CONFIRMED' : canceled ? 'ORDER CANCELED' : reported ? 'PAYMENT PENDING' : 'ORDER RECEIVED';
    $('depositTitle').textContent = confirmed ? '입금 확인 완료' : canceled ? '주문이 취소되었습니다' : reported ? '입금 확인 대기 중' : '입금 정보를 확인해주세요';
    $('depositGuide').textContent = confirmed
      ? (active ? '관리자 입금 확인이 완료됐습니다. 구매한 리포트를 이용하실 수 있어요.' : receiptTerminal ? '리포트 열람 기간이 만료되었습니다.' : '입금 확인은 완료됐습니다. 이용권 상태를 확인하고 있어요.')
      : canceled ? '이 주문은 취소되었습니다. 문의가 필요하면 고객센터에 연락해주세요.'
      : reported ? '관리자가 확인하면 이 화면이 자동으로 바뀝니다.' : '입금 후 아래 버튼을 눌러주세요. 관리자 확인 후 이용 가능합니다.';
    $('depositInput').hidden = confirmed || canceled || reported;
    $('depositButton').disabled = depositSubmitting || confirmed || canceled || reported;
    $('depositAccess').textContent = confirmed && active ? '구매한 리포트 확인하기 →' : '구매내역 확인';
    $('depositRefresh').hidden = false;
    $('depositMessage').textContent = confirmed && active ? '✓ 입금 확인 및 이용권 지급 완료' : reported && !confirmed && !canceled ? '입금 확인 요청이 접수되었습니다. 확인 결과를 기다려주세요.' : '';
    const rows = [['주문번호', order.id], ['상품명', order.campaign_year ? order.campaign_year + ' ' + order.product_name : order.product_name], ['입금금액', money(order.amount)]];
    if (!confirmed && !canceled) rows.push(['은행', bank.bankName], ['계좌번호', bank.accountNumber], ['예금주', bank.accountHolder]);
    $('bankDetails').replaceChildren(...rows.flatMap(([key, value]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = key; dd.textContent = value; return [dt, dd]; }));
  }
  async function readDeposit(id) {
    const response = await fetch('/api/orders/' + encodeURIComponent(id) + '/bank-status', {headers, cache:'no-store'});
    if (!response.ok) { const error = new Error(response.status === 401 ? '다시 로그인 후 입금 상태를 확인해주세요.' : response.status === 404 ? '입금 주문을 찾을 수 없습니다.' : '입금 상태를 일시적으로 확인하지 못했습니다.'); error.status = response.status; throw error; }
    return response.json();
  }
  async function refreshDeposit() {
    if (!order || statusInFlight || depositSubmitting || document.hidden) return;
    stopStatusTimer();
    statusInFlight = true;
    const id = order.id, version = depositVersion;
    $('depositRefresh').disabled = true;
    try {
      const latest = await readDeposit(id);
      if (depositSubmitting || version !== depositVersion || order?.id !== id || latest.order?.id !== id) return;
      order = latest.order;
      renderDepositState(latest.active === true);
    } catch (error) {
      if (order?.id !== id) return;
      $('depositMessage').textContent = error.status === 401 || error.status === 404 ? error.message : '연결이 불안정합니다. 잠시 후 상태를 다시 확인합니다.';
      if (error.status === 401 || error.status === 404) receiptTerminal = true;
    } finally {
      statusInFlight = false;
      $('depositRefresh').disabled = false;
      scheduleStatus(version !== depositVersion ? 0 : 5000);
    }
  }
  function showDeposit(active = false) {
    if (order.compatibility_profile) sessionStorage.removeItem(compatibilityProfileStorageKey);
    $('checkout').hidden = true; $('depositPanel').hidden = false;
    $('depositorName').value = order.depositor_name || user.name;
    history.replaceState(null, '', '/payment.html?product=' + encodeURIComponent(order.product_id) + '&order_id=' + encodeURIComponent(order.id));
    renderDepositState(active);
    window.scrollTo(0, 0);
    void refreshDeposit();
  }
  $('depositRefresh').addEventListener('click', refreshDeposit);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopStatusTimer(); else void refreshDeposit(); });
  window.addEventListener('pageshow', () => { void refreshDeposit(); });
  window.addEventListener('focus', () => { void refreshDeposit(); });
  let sdkPromise;
  function loadSDK() {
    if (window.TossPayments) return Promise.resolve();
    if (!sdkPromise) sdkPromise = new Promise((resolve, reject) => { const s = document.createElement('script'); s.src = 'https://js.tosspayments.com/v2/standard'; s.onload = resolve; s.onerror = () => { sdkPromise = null; s.remove(); reject(new Error('결제창을 불러오지 못했습니다. 다시 시도해주세요.')); }; document.head.append(s); });
    return sdkPromise;
  }
  $('paymentForm').addEventListener('submit', async e => {
    e.preventDefault(); if (!valid() || !config.enabled) return;
    $('cardButton').disabled = true; message.textContent = '결제창을 준비하고 있습니다…';
    try {
      saveDraft(); if(isBirthReport())localStorage.setItem('sajuwar_report_profile',JSON.stringify(reportProfile())); if(config.provider==='inicis'){await window.SajuInicis.open(payload(),headers);return;} await loadSDK();
      const data = await jsonRequest('/api/payments/orders', payload());
      const payment = window.TossPayments(config.clientKey).payment({ customerKey: data.customerKey });
      await payment.requestPayment({ method: 'CARD', amount: data.amount, orderId: data.orderId, orderName: data.orderName, customerName: data.customerName, customerEmail: data.customerEmail, successUrl: data.successUrl, failUrl: data.failUrl, card: { flowMode: 'DEFAULT' } });
    } catch (error) { message.textContent = error.code === 'USER_CANCEL' ? '결제가 취소되었습니다. 다시 진행할 수 있어요.' : error.message; }
    finally { $('cardButton').disabled = !config.enabled || (isCompatibilityReport() && !compatibilityProfile); }
  });
  $('bankButton').addEventListener('click', async () => {
    if (!valid() || !config.bankEnabled) return;
    $('bankButton').disabled = true; message.textContent = '';
    try { if(isBirthReport())localStorage.setItem('sajuwar_report_profile',JSON.stringify(reportProfile())); const data = await jsonRequest('/api/orders/bank-transfer', payload()); order = data.order; bank = data.bankAccount; showDeposit(); }
    catch (error) {
      if (error.order?.payment_method === 'bank_transfer' && error.order.status === '입금대기') { order = error.order; showDeposit(); }
      else message.textContent = error.message;
    } finally { $('bankButton').disabled = !config.bankEnabled || (isCompatibilityReport() && !compatibilityProfile); }
  });
  $('depositButton').addEventListener('click', async () => {
    const depositor = $('depositorName').value.trim();
    if (!depositor) { $('depositMessage').textContent = '입금자명을 입력해주세요.'; return; }
    depositSubmitting = true; depositVersion++; stopStatusTimer(); $('depositButton').disabled = true;
    try { const result = await jsonRequest('/api/orders/' + encodeURIComponent(order.id) + '/deposit-complete', { depositor_name: depositor }); order = result.order; renderDepositState(false); }
    catch (error) { $('depositMessage').textContent = error.message; }
    finally { depositSubmitting = false; $('depositButton').disabled = Boolean(order.deposit_marked_at) || order.status !== '입금대기'; void refreshDeposit(); }
  });
  try {
    const [catalogResponse, configResponse, meResponse, inicisResponse] = await Promise.all([fetch('/api/products'), fetch('/api/payments/config'), token ? fetch('/api/auth/me', { headers }) : Promise.resolve(null),fetch('/api/inicis/config',{cache:'no-store'}).catch(()=>null)]);
    if (!catalogResponse.ok || !configResponse.ok) throw new Error('상품 정보를 불러오지 못했습니다. 새로고침해주세요.');
    const catalog = await catalogResponse.json(); products = catalog.products.filter(p => p.id !== 'saju_lecture' && !p.id.startsWith('pet_')); bank = catalog.bankAccount; config = await configResponse.json(); if(inicisResponse?.ok){const kg=await inicisResponse.json();if(kg.enabled)config={...config,enabled:true,testMode:kg.testMode,provider:'inicis'};}
    if (meResponse?.ok) user = (await meResponse.json()).user;
    else if (token) { localStorage.removeItem('sajuwar_auth_token'); localStorage.removeItem('sajuwar_user'); }
    $('productId').replaceChildren(...products.map(p => new Option(p.name + ' · ' + money(p.amount), p.id)));
    const requested = new URLSearchParams(location.search).get('product');
    if (products.some(p => p.id === requested)) $('productId').value = requested;
    $('productId').disabled = false;
    let draft = {}; try { draft = JSON.parse(sessionStorage.getItem('sajuwar_checkout_draft') || '{}'); } catch {}
    $('buyerEmail').value = user?.email || draft.email || ''; $('buyerPhone').value = user?.phone || draft.phone || ''; $('application').value = draft.application || sessionStorage.getItem('sajuwar_pending_application') || '';
    $('authGate').hidden = Boolean(user); $('contactFields').hidden = !user;
    $('buyerEmail').readOnly = Boolean(user?.email); $('buyerPhone').readOnly = Boolean(user?.phone);
    for (const id of ['buyerEmail','buyerPhone','application']) $(id).addEventListener('input', saveDraft);
    $('productId').addEventListener('change', render); render();
    if (requestedOrder) {
      if (!user) {
        $('loginLink').href = '/login.html?return=' + encodeURIComponent(location.pathname + location.search);
        $('contactFields').hidden = true;
        message.textContent = '로그인하면 기존 입금 주문의 상태를 확인할 수 있어요.';
      } else {
        try { const latest = await readDeposit(requestedOrder); order = latest.order; showDeposit(latest.active === true); }
        catch (error) { message.textContent = error.message; }
      }
    }
  } catch (error) { message.textContent = error.message; }
})();
