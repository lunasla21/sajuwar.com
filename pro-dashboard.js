'use strict';

window.ProDashboard = (() => {
  const PILLARS = { hour: '시주', day: '일주', month: '월주', year: '년주' };
  const ELEMENTS = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const currentDate = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format();
  const label = (key) => PILLARS[key] || key;
  const valueOrDash = (value) => value ?? '—';
  const join = (values) => values.filter(Boolean).join(' · ');

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function card(title, ...contents) {
    const box = node('section', null, 'expert-card');
    if (title) box.append(node('h4', title));
    box.append(...contents);
    return box;
  }

  function facts(pairs) {
    const result = node('dl', null, 'expert-facts');
    for (const [title, value] of pairs) {
      if (value == null || value === '') continue;
      const item = node('div');
      item.append(node('dt', title), node('dd', value));
      result.append(item);
    }
    return result;
  }

  function list(entries) {
    const result = node('ul', null, 'expert-list');
    for (const entry of entries.filter(Boolean)) result.append(node('li', entry));
    return result;
  }

  function disclosure(title, ...contents) {
    const result = node('details', null, 'expert-disclosure');
    result.append(node('summary', title), ...contents);
    return result;
  }

  function researchButton(text, options, question, period) {
    const button = node('button', text, 'secondary expert-research-button');
    button.type = 'button';
    button.addEventListener('click', () => options.onResearch(question, period));
    return button;
  }

  function pillarTable(details) {
    const table = node('table', null, 'expert-chart-table');
    table.setAttribute('aria-label', '시주에서 년주 순서의 원국');
    const head = node('thead');
    const header = node('tr');
    header.append(node('th', '항목'));
    for (const detail of details) header.append(node('th', label(detail.key)));
    for (const heading of header.cells) heading.scope = 'col';
    head.append(header);
    const body = node('tbody');
    const rows = [
      ['천간 십성', (d) => d.stemGod],
      ['천간', (d) => d.pillar[0], 'stemElement'],
      ['지지', (d) => d.pillar[1], 'branchElement'],
      ['지지 대표 십성', (d) => join([d.branchGod, d.mainStem ? `(${d.mainStem})` : ''])],
      ['지장간 · 십성', (d) => d.hidden.map((h) => node('span', `${h.stem} ${h.god}`, 'expert-hidden-stem'))],
      ['12운성', (d) => d.growthStage],
      ['공망', (d) => d.void ? '해당' : '—'],
    ];
    for (const [title, render, color] of rows) {
      const row = node('tr');
      const heading = node('th', title);
      heading.scope = 'row';
      row.append(heading);
      for (const detail of details) {
        const cell = node('td');
        if (detail.key === 'day') cell.classList.add('is-day');
        if (color) {
          cell.classList.add('expert-hanja', 'expert-element');
          cell.dataset.element = detail[color] || '';
        }
        const value = render(detail);
        if (Array.isArray(value)) cell.append(...value);
        else cell.textContent = value || '—';
        row.append(cell);
      }
      body.append(row);
    }
    table.append(head, body);
    return table;
  }

  function elementChart(distribution) {
    const graph = node('div', null, 'expert-distribution');
    const values = Object.keys(ELEMENTS).map((key) => Number(distribution[key]) || 0);
    const total = values.reduce((sum, count) => sum + count, 0);
    Object.entries(ELEMENTS).forEach(([key, letter], index) => {
      const row = node('div', null, 'expert-element');
      row.dataset.element = key;
      const meter = node('meter');
      meter.min = 0;
      meter.max = total || 1;
      meter.value = values[index];
      meter.setAttribute('aria-label', `${key} ${values[index]}개`);
      row.append(node('span', letter), meter, node('span', values[index]));
      graph.append(row);
    });
    return graph;
  }

  function basicPane(chart) {
    const { analysis, details, meta = {} } = chart;
    const { season, distributions } = analysis;
    const term = (value) => value?.name ? join([value.name, value.startsAt]) : '';
    const boundaries = { midnight: '자정 · 00:00', jasi: '자시 · 23:00', splitJasi: '야자시 · 일주 자정, 시주 23:00' };
    const root = document.createDocumentFragment();
    root.append(
      card('출생과 절기', facts([
        ['양력', meta.solarDate || chart.solarDate],
        ['음력', meta.lunarDate ? meta.lunarDate + (meta.isLeapMonth ? ' (윤달)' : '') : null],
        ['출생시간', meta.birthTime],
        ['성별', { female: '여성', male: '남성' }[meta.gender]],
        ['절기', term(meta.solarTerm)],
        ['월주 기준 절입', term(meta.monthTerm)],
        ['일진 경계', boundaries[meta.dayBoundary]],
      ])),
      card('원국 명식', facts([
        ['일간', join([analysis.dayStem, analysis.dayElement])],
        ['월령', `${season.monthBranch}月`],
        ['계절', season.name],
        ['일주 기준 공망', (analysis.voidBranches || []).join(' · ')],
      ]), pillarTable(details),
      node('small', '지지 대표 십성의 괄호는 대표십성 산정에 사용한 지장간 본기입니다.', 'expert-note')),
      card('오행과 음양', elementChart(distributions.elements),
        facts(Object.entries(distributions.polarity)),
        node('small', '오행과 음양 분포는 원국 겉글자 기준입니다. 계절·통근·투간은 원국 심화에서 확인할 수 있습니다.', 'expert-note')),
      node('small', meta.notes || chart.notes, 'expert-note'),
    );
    return root;
  }

  function originsPane(chart, options) {
    const { analysis } = chart;
    const { roots, projections, structure, dayStem, dayImage, monthCandidates = [] } = analysis;
    const rootsList = roots.map((r) => `${label(r.key)} ${r.branch} · ${r.stems.join(' ')} · ${r.exact ? '일간과 같은 글자' : '일간과 같은 오행'}`);
    const projectionsList = projections.map((p) => `${p.stem} · ${p.keys.map(label).join('·')} 천간 ↔ ${p.branches.map((b) => typeof b === 'string' ? b : join([label(b.key), b.branch])).join('·')}`);
    const grid = node('div', null, 'expert-card-grid');
    grid.append(
      card('일간 물상', facts([['일간', dayStem], ['자연적 물상', dayImage]])),
      card('통근', rootsList.length ? list(rootsList) : node('p', '지장간에서 일간과 같은 오행을 찾지 못했습니다.')),
      card('천간 투출', projectionsList.length ? list(projectionsList) : node('p', '지장간과 일치하는 천간 글자가 없습니다.')),
      card('생조 · 극설', list(structure.map((r) => `${label(r.key)} ${r.layer === 'stem' || r.layer === 'branch' ? (r.layer === 'stem' ? '천간' : '지지') : r.layer} ${r.letter} · ${r.role}`))),
    );
    const candidates = monthCandidates.map((item) => join([
      item.stem, item.god, item.main ? '월지 본기' : '월지 지장간',
      item.exposedAt.length ? `투출 ${item.exposedAt.map(label).join('·')}` : '투출 없음',
    ]));
    return card(null, grid, disclosure('격국 검토 단서 · 월지 본기와 투출', list(candidates)), researchButton('원국의 해석 근거 연구', options,
      '계산된 일간, 월령, 통근, 투간과 생조·극설을 바탕으로 강약 및 격국 후보를 비교해 줘. 용신·희신 후보와 해석이 달라지는 예외 조건을 제시해 줘.'));
  }

  function svgNode(tag, attributes) {
    const item = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
    return item;
  }

  function relationGraph(details, relations, choose) {
    const svg = svgNode('svg', { viewBox: '0 0 540 230', 'aria-hidden': 'true', class: 'expert-relation-svg' });
    const x = new Map(details.map((d, index) => [d.key, 66 + 136 * index]));
    const y = { stem: 64, branch: 136 };
    const links = new Map();
    const targets = [];
    relations.forEach((r, index) => {
      const xx = r.members.map((m) => x.get(m.key)).sort((a, b) => a - b);
      if (xx.length < 2 || xx.some((p) => !Number.isFinite(p))) return;
      const at = y[r.level];
      const height = (r.level === 'stem' ? 1 : -1) * (35 + (index % 4) * 7);
      let path = `M ${xx[0]} ${at}`;
      for (let i = 1; i < xx.length; i++) path += ` Q ${(xx[i - 1] + xx[i]) / 2} ${at + height} ${xx[i]} ${at}`;
      const tense = ['충', '형', '파', '해', '자형'].includes(r.type);
      const line = svgNode('path', { d: path, class: `link ${tense ? 'tense' : 'combine'}` });
      const target = svgNode('path', { d: path, class: 'target' });
      target.addEventListener('click', () => choose(r));
      links.set(r.id, { line, target });
      svg.append(line);
      targets.push(target);
    });
    svg.append(...targets);
    for (const detail of details) {
      const cx = x.get(detail.key);
      for (const [index, cy] of Object.values(y).entries()) {
        const symbol = svgNode('text', { x: cx, y: cy, class: 'symbol' });
        symbol.textContent = detail.pillar[index];
        svg.append(svgNode('circle', { cx, cy, r: 22, class: 'node' }), symbol);
      }
      const axis = svgNode('text', { x: cx, y: 189, class: 'axis' });
      axis.textContent = label(detail.key);
      svg.append(axis);
    }
    return { svg, links };
  }

  function relationDetails(relation) {
    const context = { natal: '원국 내부', 'natal-luck': '원국과 운', luck: '운 사이' };
    return [
      node('h5', `${relation.letters} ${relation.type}`),
      facts([['발생 범위', context[relation.scope]], ['합화 검토 오행', relation.element], ['계절 맥락', relation.seasonal]]),
      node('p', relation.summary),
      list(relation.members.map((m) => join([m.label, m.letter, m.god, m.palace]))),
      ...(relation.conditions.length ? [disclosure('성립 조건 및 검토 사항', list(relation.conditions))] : []),
      ...(relation.competing.length ? [disclosure('같이 발생한 관계', list(relation.competing.map((r) => `${r.letters} ${r.type}`)))] : []),
    ];
  }

  function relationPicker(relations, details) {
    const fragment = document.createDocumentFragment();
    if (!relations.length) {
      fragment.append(node('p', '선택한 범위에서 계산 규칙에 해당하는 관계가 없습니다.'));
      return fragment;
    }
    const buttons = node('div', null, 'expert-relation-buttons');
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-label', '글자 관계 선택');
    const result = node('div', null, 'expert-rel-detail');
    result.setAttribute('aria-live', 'polite');
    const controls = new Map();
    let graph;
    const choose = (relation) => {
      for (const [id, button] of controls) button.setAttribute('aria-pressed', String(id === relation.id));
      for (const [id, part] of graph?.links || []) {
        part.line.classList.toggle('active', id === relation.id);
        if (id === relation.id) {
          graph.svg.insertBefore(part.line, graph.svg.querySelector('.target'));
          graph.svg.insertBefore(part.target, graph.svg.querySelector('.node'));
        }
      }
      result.replaceChildren(...relationDetails(relation));
    };
    if (details) {
      graph = relationGraph(details, relations, choose);
      fragment.append(graph.svg);
    }
    for (const r of relations) {
      const button = node('button', `${r.letters} ${r.type}`, 'expert-relation');
      button.type = 'button';
      button.setAttribute('aria-label', `${r.letters} ${r.type} · ${r.members.map((m) => m.label).join('·')}`);
      controls.set(r.id, button);
      button.addEventListener('click', () => choose(r));
      buttons.append(button);
    }
    choose(relations[0]);
    fragment.append(buttons, result);
    return fragment;
  }

  function stemsPane(chart, options) {
    const { details, analysis, relations } = chart;
    const root = document.createDocumentFragment();
    root.append(card('천간 배열', facts(details.map((d) => [label(d.key), join([d.pillar[0], d.stemGod])]))));
    if (analysis.stemPairs.length) {
      root.append(card('위치별 천간의 작용', list(analysis.stemPairs.map((pair) =>
        `${pair.members.map((m) => `${label(m.key)} ${m.letter}`).join(' ↔ ')} · ${pair.interaction}`))));
    }
    root.append(card('천간합 · 반복', relationPicker(relations.filter((r) => r.level === 'stem'), details)),
      researchButton('이 배열의 물상 연구', options, '천간의 위치와 반복, 월령, 천간합의 성립 및 방해 조건을 검토하고 직업·재물·관계 물상을 구분해 설명해 줘.'));
    return root;
  }

  function branchesPane(chart, options) {
    const { details, relations } = chart;
    return card('지지 배열과 지장간', facts(details.map((d) => [
      label(d.key), join([d.pillar[1], d.branchGod, d.hidden.map((h) => `${h.stem} ${h.god}`).join(' / ')]),
    ])), relationPicker(relations.filter((r) => r.level === 'branch'), details),
    researchButton('지지의 작용 연구', options, '월지의 계절과 지장간 구성을 바탕으로 지지 조합의 실제 작용과 합화 가능성을 비교해 줘.'));
  }

  function seasonPane(chart, options) {
    const { season, dayStem, dayImage } = chart.analysis;
    return card('월령과 조후', facts([
      ['월령', `${season.monthBranch}月 · ${season.monthElement || ''}`],
      ['계절', season.name], ['일간', join([dayStem, dayImage])],
    ]), node('p', season.environment), list(season.considerations),
    researchButton('이 명식의 조후 연구', options, '월령의 한난조습과 일간의 물상, 투간과 통근을 근거로 조후 후보와 달라지는 조건을 검토해 줘.'));
  }

  function rolePane(chart, options, career) {
    const { details } = chart;
    const info = details.map((d) => [label(d.key), join([d.pillar, d.stemGod, d.branchGod])]);
    const influenced = details.flatMap((d) => [
      [label(d.key) + ' 천간', d.stemGod],
      ...d.hidden.map((h) => [label(d.key) + ' 지장간 ' + h.stem, h.god]),
    ]);
    if (!career) {
      return card('궁위에 따른 십성 배치', facts(info),
        disclosure('지장간별 십성', facts(influenced.filter(([name]) => name.includes('지장간')))),
        researchButton('육친 구조 연구', options, '시주·일주·월주·년주의 십성, 궁위, 지장간을 근거로 육친 구조를 검토해 줘. 개인의 행동이나 사건을 추정하지 말아 줘.'));
    }
    const groups = [
      ['표현·기술', ['식신', '상관']],
      ['재물·운영', ['정재', '편재']],
      ['역할·제도', ['정관', '편관']],
      ['학습·자격', ['정인', '편인']],
    ];
    const result = groups.map(([title, roles]) => [
      title, influenced.filter(([, god]) => roles.includes(god)).map(([position, god]) => `${position} ${god}`).join(' · ') || '해당 십성 없음',
    ]);
    return card('직업·재물 연구 단서', facts(result),
      node('small', '원국에 나타난 십성 배치입니다. 직업 적성과 실제 재물 성과는 현실 경험과 여건을 함께 검토하세요.', 'expert-note'),
      researchButton('계절별 직업과 재물 구조 연구', options, '계절, 천간·지지의 위치와 십성 배치를 바탕으로 직장·독립사업·기술 및 지식사업의 구조를 비교하고 확인할 현실 조건을 제시해 줘.'));
  }

  function impactDetail(row, options, type) {
    const detail = row.details || {};
    const { environment } = row;
    const title = `${type} ${row.ganji}`;
    const period = row.date || row.year || (row.startYear != null ? `${row.startYear}–${row.endYear}년` : '');
    const result = card(title, facts([
      ['기간', period], [type === '대운' ? '시작 시각' : '절입', join([row.term, row.startsAt])],
      [type === '대운' ? '다음 대운' : '다음 절입', row.endsAt],
      ['조회 기준 시각', row.time], ['대운', row.daewoonGanji], ['년운', row.yearGanji], ['월운', row.monthGanji],
      ['천간 십성', detail.stemGod], ['지지 대표 십성', detail.branchGod],
      ['지장간', (detail.hidden || []).map((h) => `${h.stem} ${h.god}`).join(' · ')],
    ]));
    if (environment) {
      const { elementChanges, notes } = environment;
      if (Array.isArray(elementChanges)) result.append(list(elementChanges.map(({ element, role }) => join([element, role]))));
      else if (elementChanges) result.append(facts(Object.entries(elementChanges).map(([element, change]) => [element, change > 0 ? `+${change}` : change])));
      if (Array.isArray(notes)) result.append(list(notes));
      else if (notes) result.append(node('p', notes));
    }
    if (row.relations) result.append(disclosure('원국과 운의 관계 표시', relationPicker(row.relations)));
    const brief = join([title, period, type === '대운' ? undefined : row.startsAt]);
    const periods = {
      대운: { cycleStartYear: row.startYear },
      세운: { year: row.year },
      월운: { year: options.year, monthIndex: row.month - 1 },
      일진: { date: row.date },
    };
    if (type === '세운') {
      const showMonths = node('button', `${row.year}년 월운 보기`, 'secondary expert-research-button');
      showMonths.type = 'button';
      showMonths.addEventListener('click', () => options.onMonth(row.year));
      result.append(showMonths);
    }
    result.append(researchButton(`${type} 작용 연구`, options,
      `${brief}의 십성과 원국 관계를 근거로 조후·직업·재물·학업과 인간관계의 변화를 연구해 줘. 가설과 확인할 현실 조건을 구분해 줘.`,
      periods[type]));
    return result;
  }

  function luckTimeline(rows, options, type) {
    const root = node('div');
    if (!rows.length) {
      root.append(node('p', '이 범위에는 표시할 운이 없습니다.'));
      return root;
    }
    const buttons = node('div', null, 'expert-luck-timeline');
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-label', `${type} 상세 선택`);
    const detail = node('div', null, 'expert-luck-details');
    const controls = [];
    const select = (index) => {
      controls.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      detail.replaceChildren(impactDetail(rows[index], options, type));
    };
    rows.forEach((row, index) => {
      const button = node('button', null, `expert-luck-card${row.current ? ' is-current' : ''}`);
      button.type = 'button';
      if (row.current) button.setAttribute('aria-current', 'date');
      const primary = row.year ?? row.term ?? (row.startYear != null ? `${row.startYear}–${row.endYear}` : row.date);
      button.append(node('span', primary), node('strong', row.ganji));
      if (row.startAge != null) button.append(node('span', `${row.startAge}–${row.endAge}세`));
      if (row.current) button.append(node('span', '현재'));
      if (row.term) button.append(node('span', row.startsAt.slice(5, 10)));
      button.addEventListener('click', () => select(index));
      buttons.append(button);
      controls.push(button);
    });
    root.append(buttons, detail);
    const selected = Math.max(0, rows.findIndex((r) => r.current));
    select(selected);
    if (selected) requestAnimationFrame(() => {
      if (buttons.isConnected) buttons.scrollLeft = controls[selected].offsetLeft - controls[0].offsetLeft;
    });
    return root;
  }

  function birthDayRange(type) {
    if (type === '월운') return { min: 1899, max: 2100, value: currentDate().slice(0, 4) };
    return { min: '1900-01-01', max: '2100-12-31', value: currentDate() };
  }

  function periodPane(type, options) {
    const isMonth = type === '월운';
    const form = node('form', null, 'expert-period-form');
    const inputLabel = node('label', isMonth ? '연도' : '날짜');
    const input = node('input');
    input.type = isMonth ? 'number' : 'date';
    Object.assign(input, birthDayRange(type));
    input.required = true;
    inputLabel.append(input);
    const submit = node('button', `${type} 조회`, 'secondary');
    submit.type = 'submit';
    const status = node('div', null, 'expert-note');
    status.setAttribute('role', 'status');
    const results = node('div', null, 'expert-period-charts');
    form.append(inputLabel, submit);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const year = isMonth ? Number(input.value) : null;
      const lookup = isMonth ? { year } : { date: input.value };
      submit.disabled = true;
      results.replaceChildren();
      status.textContent = `${type} 계산 중…`;
      try {
        const response = await options.getPeriod(lookup);
        if (isMonth) results.append(luckTimeline(response.months, { ...options, year }, type));
        else results.append(impactDetail(response.day, options, type));
        status.textContent = '';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    return card(type, form, node('small', isMonth
      ? '선택한 해 입춘부터 다음 해 입춘 전까지 절입 기준 12개 월운을 조회합니다.'
      : '선택한 한국 현지 날짜의 일진과 명식의 관계를 조회합니다.', 'expert-note'), status, results);
  }

  function place(root, chart, options) {
    const tabs = [
      ['basic', '기본 명식', () => basicPane(chart)],
      ['origins', '원국 심화', () => originsPane(chart, options)],
      ['stems', '천간 조합', () => stemsPane(chart, options)],
      ['branches', '지지 조합', () => branchesPane(chart, options)],
      ['season', '계절·조후', () => seasonPane(chart, options)],
      ['relations', '합충형파해', () => card('원국 글자 관계', relationPicker(chart.relations, chart.details))],
      ['family', '육친 통변', () => rolePane(chart, options, false)],
      ['career', '직업·재물', () => rolePane(chart, options, true)],
      ['decade', '대운', () => card('대운 타임라인', node('small', chart.daewoon.startInfo), luckTimeline(chart.daewoon.list, options, '대운'))],
      ['year', '세운', () => card('세운 타임라인', luckTimeline(chart.sewoon.list, {
        ...options,
        onMonth(year) {
          const monthTab = tabs.findIndex(([key]) => key === 'month');
          select(monthTab);
          controls[monthTab].focus();
          const form = panes[monthTab].querySelector('form');
          form.querySelector('input').value = year;
          form.requestSubmit();
        },
      }, '세운'))],
      ['month', '월운', () => periodPane('월운', options)],
      ['day', '일진', () => periodPane('일진', options)],
      ['ai', 'AI 연구', () => card('계산된 명식으로 질문하기',
        researchButton('AI 연구로 이동', options), node('small', '이어지는 질문이나 이전 해석의 반론도 연구할 수 있습니다.', 'expert-note'))],
    ];
    if (!options.getPeriod) tabs.splice(10, 2);
    const tabList = node('div', null, 'expert-tabs');
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', '전문가 만세력 분석 항목');
    const controls = [];
    const panes = [];
    const select = (index) => {
      controls.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        panes[i].hidden = i !== index;
      });
      const pane = panes[index];
      if (!pane.hasChildNodes()) pane.append(tabs[index][2]());
    };
    tabs.forEach(([key, caption], index) => {
      const tab = node('button', caption, 'expert-tab');
      tab.type = 'button';
      tab.id = `expert-tab-${options.key}-${key}`;
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => select(index));
      const pane = node('div', null, 'expert-pane');
      pane.id = `expert-pane-${options.key}-${key}`;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', tab.id);
      pane.tabIndex = 0;
      tab.setAttribute('aria-controls', pane.id);
      controls.push(tab);
      panes.push(pane);
      tabList.append(tab);
    });
    const memo = node('button', '연구 메모 · 미제공', 'expert-tab');
    memo.type = 'button';
    memo.disabled = true;
    memo.setAttribute('role', 'tab');
    memo.setAttribute('aria-selected', 'false');
    tabList.append(memo);
    tabList.addEventListener('keydown', (event) => {
      const index = controls.indexOf(event.target);
      if (index < 0) return;
      const next = {
        ArrowRight: (index + 1) % controls.length,
        ArrowLeft: (index + controls.length - 1) % controls.length,
        Home: 0,
        End: controls.length - 1,
      }[event.key];
      if (next == null) return;
      event.preventDefault();
      controls[next].focus();
      select(next);
    });
    root.replaceChildren(tabList, ...panes);
    select(0);
  }

  function compare(root, a, b, options) {
    const table = node('table', null, 'expert-compare-table');
    table.setAttribute('aria-label', '명식 A와 명식 B의 구조 비교');
    const head = node('thead');
    const header = node('tr');
    for (const title of ['비교 항목', '명식 A', '명식 B']) {
      const cell = node('th', title);
      cell.scope = 'col';
      header.append(cell);
    }
    head.append(header);
    const body = node('tbody');
    const rows = [
      ['일간', (c) => join([c.analysis.dayStem, c.analysis.dayImage])],
      ['월령 · 계절', (c) => join([c.analysis.season.monthBranch + '月', c.analysis.season.name])],
      ['천간 배열', (c) => c.details.map((d) => d.pillar[0]).join(' ')],
      ['지지 배열', (c) => c.details.map((d) => d.pillar[1]).join(' ')],
      ['일지 · 배우자궁', (c) => {
        const day = c.details.find((d) => d.key === 'day');
        return join([day.pillar[1], day.branchGod]);
      }],
      ['통근 위치', (c) => c.analysis.roots.map((r) => label(r.key) + ' ' + r.branch).join(' · ') || '해당 없음'],
      ['오행 분포', (c) => Object.entries(ELEMENTS).map(([k, v]) => v + valueOrDash(c.analysis.distributions.elements[k])).join(' ')],
      ['현재 대운', (c) => c.daewoon.list.find((d) => d.current)?.ganji || '해당 없음'],
      ['현재 세운', (c) => c.sewoon.list.find((d) => d.current)?.ganji],
    ];
    for (const [title, render] of rows) {
      const row = node('tr');
      const heading = node('th', title);
      heading.scope = 'row';
      row.append(heading, node('td', valueOrDash(render(a))), node('td', valueOrDash(render(b))));
      body.append(row);
    }
    table.append(head, body);
    root.replaceChildren(card('두 명식의 구조 비교', table,
      researchButton('명식 A/B 비교를 AI로 연구', options, '두 명식의 일간과 월령, 천간·지지 및 일지, 통근과 조후, 대운·세운을 같은 기준으로 대조해 줘. 구조상 보완점과 갈등 가능성, 현실에서 확인할 조건을 구분해 줘.')));
  }

  return { place, compare };
})();
