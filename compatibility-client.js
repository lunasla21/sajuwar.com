(() => {
  const byId = id => document.getElementById(id);
  const form = byId('form');
  const productButtons = Array.from(document.querySelectorAll('[data-product]'));
  const productIds = new Set(productButtons.map(button => button.dataset.product));
  const profileKey = 'sajuwar-compatibility-profile';
  const personKeys = ['a', 'b'];
  const romanticTypes = new Set(['연애 궁합','결혼 궁합','재회 궁합']);
  const typeCopy={
   '연애 궁합':['애정 표현과 만남의 속도, 서로 끌리는 이유와 조율 조건','애정과 소통, 공동 계획, 5년간의 관계 흐름','두 사람의 대운·10년 세운을 연결한 관계 전략'],
   '결혼 궁합':['부부의 성향, 생활 리듬과 반복 갈등','부부 생활, 공동 재정과 소통, 5년간 관계 흐름','두 사람의 대운·10년 세운을 연결한 부부 전략'],
   '재회 궁합':['만남의 변화, 반복 갈등과 관계의 경계','관계 회복 조건과 독립적인 선택, 5년간 관계 흐름','두 사람의 대운·10년 세운을 연결한 관계 변화 전략'],
   '사업 궁합':['협업 성향, 역할과 의사결정 차이','업무 권한, 자원 분담과 5년간 협업 흐름','두 사람의 대운·10년 세운을 연결한 사업 동맹 전략'],
   '가족 궁합':['가족 안에서의 성향, 기대와 지원 방식','돌봄과 역할, 생활 균형, 5년간 관계 흐름','두 사람의 대운·10년 세운을 연결한 가족 관계 전략'],
   '인간관계 궁합':['교류의 성향, 신뢰와 의견 차이','협력과 관계의 경계, 5년간 교류 흐름','두 사람의 대운·10년 세운을 연결한 인간관계 전략']
  };
  const profileFields = { name: 'name', gender: 'gender', calendarType: 'calendar', birth: 'birth', time: 'time' };
  const stems = '甲乙丙丁戊己庚辛壬癸';
  const koreanStems = '갑을병정무기경신임계';
  const branches = '子丑寅卯辰巳午未申酉戌亥';
  const koreanBranches = '자축인묘진사오미신유술해';
  const elements = ['목', '화', '토', '금', '수'];
  const weapons = [
    '🌳 거목의 개척자', '🌿 덩굴의 전략가', '☀ 태양의 공격자', '🔥 불꽃의 지휘관', '⛰ 산맥의 수호자',
    '🌾 대지의 설계자', '⚔ 강철의 전사', '💎 보석의 정밀가', '🌊 심해의 전략가', '💧 빗물의 책략가',
  ];

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function indexOfPillarPart(value, hanja, hangul) {
    if (typeof value !== 'string' || value.length !== 1) return -1;
    const index = hanja.indexOf(value);
    return index >= 0 ? index : hangul.indexOf(value);
  }

  function parsePillar(value) {
    if (typeof value === 'string') return Array.from(value.replace(/\s/g, ''));
    if (!value || typeof value !== 'object') return [];
    return [value.stem || value.gan || value.heavenlyStem || '', value.branch || value.ji || value.earthlyBranch || ''];
  }

  function chart(person, color) {
    const panel = element('div', undefined, `panel ${color}`);
    const stemIndex = indexOfPillarPart(parsePillar(person.pillars.day)[0], stems, koreanStems);
    panel.append(element('h3', person.name), element('div', weapons[stemIndex] || '원국 확인', 'weapon'));
    const row = element('div', undefined, 'pillars');
    for (const [key, label] of [['hour', '시'], ['day', '일'], ['month', '월'], ['year', '년']]) {
      const cell = element('div', label, 'pillar');
      cell.append(element('strong', parsePillar(person.pillars[key]).join('')));
      row.append(cell);
    }
    panel.append(row);
    return panel;
  }

  function setUpForm() {
    for (const [index, key] of personKeys.entries()) {
      const fields = element('fieldset', undefined, key);
      fields.innerHTML = `
        <legend>전략가 ${index + 1}</legend>
        <label>이름 또는 별명<input name="${key}name" required maxlength="30"></label>
        <label>성별<select name="${key}gender" required>
          <option value="">선택</option><option value="male">남성</option>
          <option value="female">여성</option><option value="unspecified">선택하지 않음</option>
        </select></label>
        <label>달력<select name="${key}calendar"><option value="solar">양력</option><option value="lunar">음력</option></select></label>
        <label>생년월일<input type="date" name="${key}birth" required min="1900-01-01" max="2099-12-31"></label>
        <label>출생 시간<input type="time" name="${key}time" required></label>`;
      byId('people').append(fields);
      form.elements[`${key}name`].addEventListener('input', event => event.target.setCustomValidity(''));
    }
    restoreCheckoutProfile();
    function updateTypeCopy(){
      const copy=typeCopy[byId('type').value];if(!copy)return;
      productButtons.forEach((btn,i)=>{const p=btn.closest('.product').querySelector('p');p.textContent=copy[i]+(i?' · PDF 저장 가능.':'을 살펴봅니다.');});
    }
    byId('type').addEventListener('change',updateTypeCopy);updateTypeCopy();
    form.addEventListener('submit', preview);
    for (const button of productButtons) {
      button.addEventListener('click', () => beginCheckout(button.dataset.product));
    }
  }

  function restoreCheckoutProfile() {
    try {
      const profile = JSON.parse(sessionStorage.getItem(profileKey));
      if (!Array.isArray(profile?.people) || profile.people.length !== 2) return;
      for (const [index, key] of personKeys.entries()) {
        for (const [field, inputName] of Object.entries(profileFields)) {
          const value = profile.people[index]?.[field];
          if (typeof value === 'string') form.elements[key + inputName].value = value;
        }
      }
      if (Array.from(byId('type').options).some(option => option.value === profile.relationshipType)) {
        byId('type').value = profile.relationshipType;
      }
    } catch {
      // A missing or inaccessible checkout profile leaves the form ready for entry.
    }
  }

  function profileFromForm() {
    for (const key of personKeys) {
      const input = form.elements[`${key}name`];
      input.setCustomValidity(input.value && !input.value.trim() ? '이름 또는 별명을 입력해 주세요.' : '');
    }
    if (!form.reportValidity()) return null;
    const values = new FormData(form);
    const people = personKeys.map(key => Object.fromEntries(
      Object.entries(profileFields).map(([field, inputName]) => [field, values.get(key + inputName).trim()])
    ));
    return { people, relationshipType: values.get('relationshipType') };
  }

  function beginCheckout(product) {
    byId('status').textContent = '';
    const profile = profileFromForm();
    if (!profile) {
      byId('status').textContent = '구매 전에 두 사람의 출생정보를 입력해 주세요.';
      byId('start').scrollIntoView();
      return;
    }
    try {
      sessionStorage.setItem(profileKey, JSON.stringify(profile));
      location.assign(`/payment.html?${new URLSearchParams({ product })}`);
    } catch {
      byId('status').textContent = '출생정보를 주문 화면으로 전달하지 못했습니다. 브라우저 설정을 확인하고 다시 시도해 주세요.';
      byId('start').scrollIntoView();
    }
  }

  function season(branch) {
    if (branch < 0) return '확인 필요';
    if (branch >= 2 && branch <= 4) return '봄';
    if (branch >= 5 && branch <= 7) return '여름';
    if (branch >= 8 && branch <= 10) return '가을';
    return '겨울';
  }

  function freeReading(report, relationshipType) {
    const people = report.people;
    const romantic=romanticTypes.has(relationshipType);
    byId('relation-note').textContent=romantic?'계절·물상·배우자성·일지와 시지를 함께 살피는 전통 명리학의 기초 해석입니다.':'두 원국의 계절·물상·상호 관계와 생활 및 협력 방식을 살피는 전통 명리학의 기초 해석입니다.';
    const stemIndices = people.map(person => indexOfPillarPart(parsePillar(person.pillars.day)[0], stems, koreanStems));
    if (stemIndices.some(index => index < 0)) throw new Error('원국 형식을 확인하지 못했습니다.');
    const [first, second] = stemIndices.map(index => Math.floor(index / 2));
    const difference = (second - first + 5) % 5;
    const sameElement = difference === 0;
    const supports = difference === 1 || difference === 4;
    const title = sameElement ? '같은 오행의 동맹' : supports ? '서로 성장시키는 동맹' : '서로 다른 힘의 교차';
    const explanation = sameElement
      ? '일간의 오행이 같아 기본적인 기질을 공유하는 것으로 해석합니다. 비슷한 방식이 고집으로 이어지지 않도록 서로의 차이를 살펴보세요.'
      : supports
        ? '일간 사이에 상생 관계가 형성됩니다. 한쪽의 지원이 다른 쪽의 성장으로 이어지는 구조로 보되, 실제 균형은 전체 원국을 함께 보아야 합니다.'
        : '일간 사이에 상극 관계가 형성됩니다. 서로의 행동 방식이 다를 수 있으며, 상극 자체가 나쁜 궁합을 뜻하지는 않습니다.';
    const seasons = people.map(person => season(indexOfPillarPart(parsePillar(person.pillars.month)[1], branches, koreanBranches)));
    byId('charts').replaceChildren(...people.map((person, index) => chart(person, personKeys[index])));
    byId('headline').textContent = `${elements[first]} × ${elements[second]} · ${title}`;
    byId('reading').textContent = `${explanation} 월지 기준 계절은 ${seasons.join(' / ')}입니다. ${relationshipType}의 구체적인 판단에는 전체 원국과 운의 흐름이 추가로 필요합니다.`;

    const [firstPerson, secondPerson] = people;
    const elementRelations = [
      '동일 오행의 구조',
      `${firstPerson.name} 쪽 일간이 상대를 생하는 구조`,
      `${firstPerson.name} 쪽 일간이 상대를 극하는 구조`,
      `${secondPerson.name} 쪽 일간이 상대를 극하는 구조`,
      `${secondPerson.name} 쪽 일간이 상대를 생하는 구조`,
    ];
    const [left, right] = people.map(person => indexOfPillarPart(parsePillar(person.pillars.day)[1], branches, koreanBranches));
    const pairs = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
    const joined = pairs.some(([x, y]) => (x === left && y === right) || (x === right && y === left));
    let bonds = '일지에서 직접적인 육합이나 육충은 확인되지 않습니다. 다른 기둥의 관계도 함께 살펴야 합니다.';
    if (left < 0 || right < 0) bonds = '일지 확인 필요';
    else if (Math.abs(left - right) === 6) bonds = '두 일지 사이에 충이 있습니다. 생활 방식과 기대의 차이를 조율하는 관점으로 살펴봅니다.';
    else if (joined) bonds = '두 일지 사이에 육합 관계가 있습니다. 친밀한 결속의 상징으로 보되 전체 원국에 따라 달라집니다.';
    else if (left === right) bonds = '일지가 같습니다. 유사한 생활 감각과 반복되는 습관을 비교해 보세요.';
    const strategy = sameElement
      ? '공통점을 활용하되 각자의 독립적인 선택을 존중하세요.'
      : supports
        ? '도움을 주고받는 역할이 한쪽에만 집중되지 않도록 합의하세요.'
        : '서로 다른 판단 기준을 명확히 이야기하고 갈등 때는 구체적인 행동을 합의하세요.';
    const details = [
      { title: '⚔ 두 사람의 무기', body: `${firstPerson.name}의 ${elements[first]} 기질과 ${secondPerson.name}의 ${elements[second]} 기질을 비교합니다. ${elementRelations[difference]}입니다.` },
      { title: '♡ 인연의 연결고리', body: bonds },
      { title: '🛡 관계 생존 전략', body: strategy },
      ...people.flatMap(person => (person.details || []).filter(detail=>romantic || !/배우자|결혼|부부|시가|친밀감|가족 계획/.test(detail.title+' '+detail.body)).map(detail => ({ ...detail, title: `${person.name} · ${detail.title}` }))),
      ...(report.cross?.details || []),
      { title: romantic?'두 사람의 친밀감':'관계의 협력과 신뢰', body: romantic?report.cross?.intimacy:'서로의 기대, 책임과 독립적인 선택 범위를 확인하고 구체적인 상황에서 상대의 의견을 존중해 보세요.' },
      { title: '분석 기준', body: report.notice },
    ];
    byId('details').replaceChildren(...details.map(detail => {
      const panel = element('div', undefined, 'resultdetail');
      panel.append(element('b', detail.title), element('p', detail.body));
      return panel;
    }));
  }

  async function preview(event) {
    event.preventDefault();
    const profile = profileFromForm();
    if (!profile) return;
    const button = byId('submit');
    const status = byId('status');
    const result = byId('result');
    result.hidden = true;
    button.disabled = true;
    status.textContent = '두 사람의 원국을 계산하고 있습니다.';
    try {
      const response = await fetch('/api/compatibility/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const report = await response.json();
      if (!response.ok || report.people?.length !== 2) throw new Error(report.error || '궁합 계산에 실패했습니다.');
      freeReading(report, profile.relationshipType);
      result.hidden = false;
      status.textContent = '';
      result.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      status.textContent = error.message || '분석에 실패했습니다.';
    } finally {
      button.disabled = false;
    }
  }

  const artwork={2:['/assets/sw-master-art-terrain.webp','두 원국의 전장'],4:['/assets/sw-master-art-vault.webp','숨은 아이템'],7:['/assets/sw-master-art-growth.webp','함께 만드는 성장'],11:['/assets/sw-master-art-timing.webp','운의 타이밍'],16:['/assets/sw-master-art-summit.webp','동맹의 장기 목표']};
  function narrativeParagraph(value){
    const [label,...rest]=String(value).split('\n');const body=rest.join('\n');
    if(!body||!['계산 근거','맞춤 통변','성립 조건','실전 작전','주의와 대안'].includes(label))return element('p',value);
    const wrap=element('div',undefined,label==='계산 근거'?'report-field fact-card':'report-field');
    wrap.append(element('b',label),element('p',body));return wrap;
  }
  function renderPaidReport(report) {
    const enhanced=typeof report.analysis_revision==='string'&&report.analysis_revision.startsWith('compatibility-fact-');
    document.body.classList.toggle('ai-report',enhanced);
    byId('ai-cover').hidden=!enhanced;
    byId('edition-label').hidden=!enhanced;
    byId('edition-label').textContent=enhanced?'SAJU WAR · AI 맞춤 전략 · '+report.verified_count+'개 항목 검수 완료':'';

    byId('report-title').textContent = report.product.name;
    byId('report-type').textContent = report.relationshipType;
    byId('report-people').replaceChildren(...report.people.map((person, index) => chart(person, personKeys[index])));
    byId('report-sections').replaceChildren(...report.sections.map((section,index) => {
      const panel = element('section', undefined, 'panel');
      panel.append(element('h2', enhanced?(index+1)+'. '+section.title:section.title));
      if(enhanced&&artwork[index]){const [src,caption]=artwork[index];const fig=element('figure',undefined,'ai-art'),img=element('img');img.src=src;img.alt=caption;fig.append(img,element('figcaption',caption+' · 상징 이미지'));panel.append(fig);}
      panel.append(...section.paragraphs.map(paragraph => enhanced?narrativeParagraph(paragraph):element('p',paragraph)));
      return panel;
    }));

    const timeline = report.timeline || [];
    byId('timeline-years').replaceChildren(...timeline.map(year => {
      const row = element('li', undefined, 'panel');
      row.append(element('h3', `${year.year}년 · ${year.ganji}`));
      for (const person of year.people) {
        const paragraph = element('div');
        paragraph.append(element('strong', `${person.name} `));
        if(enhanced)paragraph.append(...String(person.summary).split('\n\n').map(narrativeParagraph));else paragraph.append(element('p',person.summary));
        row.append(paragraph);
      }
      return row;
    }));
    byId('report-timeline').hidden = timeline.length === 0;
    const notice = byId('report-notice');
    notice.textContent = report.notice || '';
    notice.hidden = !report.notice;
    byId('report-pdf').hidden = !report.pdfAvailable;
    byId('report-status').hidden = true;
    byId('paid-report').hidden = false;
    byId('report-title').focus();
  }

  function openOrderView(product, order) {
    document.body.classList.add('order-view');
    byId('public-experience').hidden = true;
    byId('order-experience').hidden = false;
    const retry = byId('report-retry');
    const login = byId('report-login');
    const message = byId('report-message');
    const reportView = byId('paid-report');
    if (!productIds.has(product) || !order) {
      message.textContent = '궁합 주문 정보를 확인할 수 없습니다. 내 구매 내역에서 리포트를 열어 주세요.';
      return;
    }

    const query = new URLSearchParams({ product_id: product, order_id: order });
    const aiBox=byId('ai-upgrade'),aiStart=byId('ai-start'),aiMessage=byId('ai-message'),aiProgress=byId('ai-progress');
    let aiPoll,aiBusy=false;
    function showAi(status){
      clearTimeout(aiPoll);
      if(!status.supported){aiBox.hidden=true;return;}
      aiBox.hidden=false;aiStart.hidden=true;
      aiProgress.hidden=!(status.total>0);aiProgress.max=status.total||1;aiProgress.value=status.completed||0;
      if(status.state==='done'&&status.report){aiProgress.hidden=true;renderPaidReport(status.report);aiMessage.textContent='AI 맞춤 전략 검수 완료 · 기존 구매권한으로 열람 가능합니다.';return;}
      if(status.state==='running'){aiMessage.textContent=`${status.completed||0}/${status.total}개 분석 검수 중입니다. 이 화면을 나갔다가 다시 열어도 이어서 확인할 수 있어요.`;aiPoll=setTimeout(refreshAi,3500);return;}
      if(status.state==='unavailable'){aiMessage.textContent=status.error||'AI 연결 준비 중입니다.';return;}
      aiMessage.textContent=status.error||(status.completed?'검수된 부분을 이어서 진행합니다.':'현재 기본 리포트를 보실 수 있고, AI 정밀 통변은 추가 결제 없이 시작할 수 있습니다.');
      aiStart.textContent=status.completed?'남은 분석 이어서 생성':'AI 정밀 분석 시작 · 추가 결제 없음';aiStart.hidden=false;
    }
    async function refreshAi(){
      try{const response=await fetch('/api/compatibility/ai?'+query,{headers:{Authorization:'Bearer '+(localStorage.getItem('sajuwar_auth_token')||'')},cache:'no-store'});if(!response.ok){if(response.status===401||response.status===403){reportView.hidden=true;aiBox.hidden=true;return;}throw Error('status');}showAi(await response.json());}
      catch{if(!aiBox.hidden){aiMessage.textContent='분석 상태를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.';aiStart.hidden=false;}}
    }
    aiStart.addEventListener('click',async()=>{
      if(aiBusy)return;aiBusy=true;aiStart.disabled=true;
      try{const response=await fetch('/api/compatibility/ai',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(localStorage.getItem('sajuwar_auth_token')||'')},body:JSON.stringify({product_id:product,order_id:order})});const data=await response.json();if(!response.ok)throw Error(data.error||'분석 요청 실패');showAi(data);}
      catch(e){aiMessage.textContent=e.message;aiStart.hidden=false;}
      finally{aiBusy=false;aiStart.disabled=false;}
    });
    const returnPath = `/compatibility.html?${new URLSearchParams({ product, order_id: order })}`;
    login.href = `/login.html?${new URLSearchParams({ return: returnPath })}`;
    byId('report-print').addEventListener('click', () => {
      if (!reportView.hidden && !byId('report-pdf').hidden) window.print();
    });

    async function loadReport() {
      clearTimeout(aiPoll);aiBox.hidden=true;
      reportView.hidden = true;
      byId('report-status').hidden = false;
      login.hidden = true;
      retry.hidden = true;
      message.textContent = '구매 내역을 확인하고 있습니다.';
      try {
        const token = localStorage.getItem('sajuwar_auth_token');
        if (!token) {
          message.textContent = '구매한 궁합 리포트를 보려면 로그인해 주세요.';
          login.hidden = false;
          return;
        }
        const response = await fetch(`/api/compatibility/report?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (response.status === 401) {
          message.textContent = '로그인이 필요합니다. 로그인한 후 다시 열어 주세요.';
          login.hidden = false;
          return;
        }
        const report = await response.json();
        if (response.status === 409) {
          message.textContent = report.error || '결제 확인을 기다리고 있습니다. 확인이 완료되면 리포트가 열립니다.';
          retry.hidden = false;
          return;
        }
        if (response.status === 403) {
          message.textContent = report.error || '이 주문의 열람 권한을 확인할 수 없습니다.';
          return;
        }
        if (!response.ok || report.product?.id !== product || report.people?.length !== 2 || !Array.isArray(report.sections)) {
          throw new Error(report.error || '궁합 리포트를 불러오지 못했습니다. 다시 시도해 주세요.');
        }
        renderPaidReport(report);
        await refreshAi();
      } catch {
        message.textContent = '궁합 리포트를 불러오지 못했습니다. 다시 시도해 주세요.';
        retry.hidden = false;
      }
    }

    retry.addEventListener('click', loadReport);
    window.addEventListener('pagehide', () => { clearTimeout(aiPoll);reportView.hidden = true; });
    window.addEventListener('pageshow', event => { if (event.persisted) loadReport(); });
    loadReport();
  }

  const params = new URLSearchParams(location.search);
  if (params.has('product') || params.has('order_id')) openOrderView(params.get('product'), params.get('order_id'));
  else setUpForm();
})();
