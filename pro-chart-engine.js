const { detectRelations } = require('./pro-relation-engine');
const { resolveBirth, monthLuck, dayLuck, yearStart, yearAt, seoulNow } = require('./pro-calendar');

const stems = '甲乙丙丁戊己庚辛壬癸';
const branches = '子丑寅卯辰巳午未申酉戌亥';
const elements = ['목', '화', '토', '금', '수'];
const positions = ['hour', 'day', 'month', 'year'];
const growthStages = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const growthStarts = '亥午寅酉寅酉巳子申卯';
const dayImages = [
  '뿌리를 내리고 줄기를 세우는 나무', '환경에 맞추어 뻗는 풀과 덩굴',
  '주변을 밝히고 덥히는 햇빛', '연료와 바람에 반응하는 등불',
  '넓게 자리 잡는 높은 땅', '경작과 관리에 따라 달라지는 흙',
  '채굴하고 가공할 수 있는 금속', '선별하고 다듬는 정밀한 금속',
  '길을 따라 흐르는 큰물', '스며들고 모이는 비와 이슬',
];
const climates = {
  寅: ['봄', '한기가 남은 초봄', '남은 한기를 풀 온기와 발아를 지탱하는 수분을 함께 본다.'],
  卯: ['봄', '목 기운이 왕성한 한봄', '확장하는 목기를 받치는 수분과 과밀을 조절하는 조건을 본다.'],
  辰: ['봄', '봄과 여름 사이의 습토', '저장된 수분이 쓰일 통로와 토의 습도를 살핀다.'],
  巳: ['여름', '열이 오르기 시작하는 초여름', '화기의 지속성과 건조를 완충할 수분·통로를 살핀다.'],
  午: ['여름', '일조와 열이 강한 한여름', '수기가 통근하여 열을 조절할 조건과 화세를 살핀다.'],
  未: ['여름', '열기가 남아 토가 마르기 쉬운 늦여름', '토가 열과 수분을 전달하는지 가두는지 살핀다.'],
  申: ['가을', '열기가 물러나고 금기가 드러나는 초가을', '남은 열과 금기의 변화가 서로 맞물리는 조건을 본다.'],
  酉: ['가을', '금기가 선명한 건조한 한가을', '금의 날카로움을 쓸 환경과 건조를 조절할 통로를 본다.'],
  戌: ['가을', '건조한 토와 냉기가 교차하는 늦가을', '토 속의 열과 수분의 유통 여부를 살핀다.'],
  亥: ['겨울', '물이 차가워지기 시작하는 초겨울', '수의 흐름을 유지할 온기와 뿌리를 살핀다.'],
  子: ['겨울', '한기가 깊고 수기가 왕성한 한겨울', '한기를 풀 온기가 살아 있는지와 수의 흐름을 조절할 조건을 본다.'],
  丑: ['겨울', '찬 습토에 물이 머물기 쉬운 늦겨울', '동결된 토가 풀리는 조건과 물의 이동 가능성을 살핀다.'],
};
const climateBasis = '월지의 계절 물상에 따른 관찰 항목이며, 조후와 용희기를 판단할 때 통근·투출·배치·운의 동시 작용을 함께 검토한다.';
const generated = { 목: '화', 화: '토', 토: '금', 금: '수', 수: '목' };
const controlled = { 목: '토', 화: '금', 토: '수', 금: '목', 수: '화' };

function elementRole(dayElement, target) {
  if (dayElement === target) return '비겁·동류';
  if (generated[target] === dayElement) return '인성·생조';
  if (generated[dayElement] === target) return '식상·설기';
  if (controlled[dayElement] === target) return '재성·소모';
  return '관성·극제';
}

function growthStage(stem, branch) {
  const stemIndex = stems.indexOf(stem);
  const distance = branches.indexOf(branch) - branches.indexOf(growthStarts[stemIndex]);
  return growthStages[((stemIndex % 2 === 0 ? distance : -distance) + 12) % 12];
}

function positionalInteraction(a, b) {
  if (a.element === b.element) return a.letter === b.letter ? `${a.letter} 반복` : `${a.element} 동류`;
  if (generated[a.element] === b.element) return `${a.letter} → ${b.letter} 생`;
  if (generated[b.element] === a.element) return `${b.letter} → ${a.letter} 생`;
  if (controlled[a.element] === b.element) return `${a.letter} → ${b.letter} 극`;
  return `${b.letter} → ${a.letter} 극`;
}

function createChartEngine({ getTenGod, hiddenStems, stemElement, branchElement, makeSewoon }) {
  function describe(key, pillar, dayStem, voidBranches) {
    const [stem, branch] = pillar;
    const hidden = hiddenStems[branch].map(letter => ({ stem: letter, god: getTenGod(dayStem, letter) }));
    return {
      key, pillar, stemGod: key === 'day' ? '일간' : getTenGod(dayStem, stem),
      stemElement: stemElement[stem], branchElement: branchElement[branch],
      branchGod: hidden[0].god, mainStem: hidden[0].stem, hidden,
      growthStage: growthStage(dayStem, branch), void: voidBranches.includes(branch),
    };
  }

  function natal(input) {
    const { pillars, daewoon, voidBranches, ...meta } = resolveBirth(input);
    const [dayStem] = pillars.day;
    const details = positions.map(key => describe(key, pillars[key], dayStem, voidBranches));
    const dayElement = stemElement[dayStem];
    const elementCounts = Object.fromEntries(elements.map(element => [element, 0]));
    const polarity = { 양: 0, 음: 0 };
    const structure = details.flatMap(({ key, pillar, stemElement, branchElement }) => [
      { key, layer: 'stem', letter: pillar[0], element: stemElement },
      { key, layer: 'branch', letter: pillar[1], element: branchElement },
    ]).map(item => {
      elementCounts[item.element]++;
      const alphabet = item.layer === 'stem' ? stems : branches;
      polarity[alphabet.indexOf(item.letter) % 2 === 0 ? '양' : '음']++;
      return { ...item, role: item.key === 'day' && item.layer === 'stem' ? '일간' : elementRole(dayElement, item.element) };
    });
    const roots = details.map(({key, pillar, hidden}) => {
      const rootStems = hidden.filter(item => stemElement[item.stem] === dayElement).map(item => item.stem);
      return { key, branch: pillar[1], stems: rootStems, exact: rootStems.includes(dayStem) };
    }).filter(root => root.stems.length);
    const stemPositions = structure.filter(item => item.layer === 'stem');
    const stemPatterns = [...new Set(stemPositions.map(item => item.letter))].map(stem => ({
      stem, keys: stemPositions.filter(item => item.letter === stem).map(item => item.key),
    }));
    const projections = stemPatterns.map(({ stem, keys }) => ({
      stem, keys, branches: details.filter(item => item.hidden.some(h => h.stem === stem)).map(item => ({ key: item.key, branch: item.pillar[1] })),
    })).filter(item => item.branches.length);
    const stemPairs = stemPositions.flatMap((a, index) => stemPositions.slice(index + 1).map(b => ({
      members: [a, b].map(({ key, letter }) => ({ key, letter })), interaction: positionalInteraction(a, b),
    })));
    const month = details.find(item => item.key === 'month');
    const monthBranch = month.pillar[1];
    const [name, environment, focus] = climates[monthBranch];
    const monthCandidates = month.hidden.map(({stem, god}) => ({
      stem, god,
      main: stem === month.mainStem,
      exposedAt: stemPositions.filter(item => item.key !== 'day' && item.letter === stem).map(item => item.key),
    }));
    const season = {
      name, environment, monthBranch, monthElement: month.branchElement,
      considerations: [focus, `${dayStem}${dayElement} 일간과 ${monthBranch}${month.branchElement} 월령의 관계는 ${elementRole(dayElement, month.branchElement)}이다.`, climateBasis],
    };
    return {
      daewoon, pillars, details, meta, solarDate: meta.solarDate, calendarType: meta.calendarType,
      notes: '한국 출생 현지시각 기준. 오행·음양 분포는 표면 8글자 기준, 지지 대표 십성은 본기 기준입니다.',
      analysis: {
        dayStem, dayElement, dayImage: dayImages[stems.indexOf(dayStem)],
        distributions: { elements: elementCounts, polarity }, roots, projections, structure,
        stemPatterns: stemPatterns.filter(item => item.keys.length > 1), stemPairs, season, voidBranches, monthCandidates,
      },
      relations: detectRelations(details, { season: name }),
    };
  }

  function luckRow(base, key, row, preceding = []) {
    const { dayStem, voidBranches, season } = base.analysis;
    const details = describe(key, row.ganji, dayStem, voidBranches);
    const elementChanges = [details.stemElement, details.branchElement].map(element => ({
      element, role: elementRole(base.analysis.dayElement, element),
    }));
    const relations = detectRelations([...base.details, ...preceding, details], {
      season: season.name, activeKeys: [key],
    });
    const environment = {
      elementChanges,
      notes: [
        `${row.ganji}의 천간은 ${details.stemGod}, 지지 본기는 ${details.branchGod}이다.`,
        relations.length ? '표시된 상호작용과 월령, 새 글자의 통근 여부를 함께 검토한다.' : '형식화된 관계 외에 지장간의 생조·극설과 월령을 검토한다.',
      ],
    };
    return { ...row, details, relations, environment };
  }

  const activeDecade = (rows, time) => rows.find(row => row.startsAt <= time && time < row.endsAt);

  function describePreceding(base, key, row) {
    return row ? [describe(key, row.ganji, base.analysis.dayStem, base.analysis.voidBranches)] : [];
  }

  function buildChart(input, now = seoulNow()) {
    const { daewoon: decadeData, ...base } = natal(input);
    const active = activeDecade(decadeData.list, now);
    const first = Math.max(0, decadeData.list.indexOf(active) - 7);
    const year = yearAt(now);
    const annual = makeSewoon(year);
    const daewoon = {
      startInfo: decadeData.startInfo,
      direction: decadeData.direction,
      list: decadeData.list.slice(first, first + 8).map(row => luckRow(base, 'daewoon', { ...row, current: row === active })),
    };
    const sewoon = { ...annual, list: annual.list.map(row => {
      const startsAt = yearStart(row.year);
      const endsAt = yearStart(row.year + 1);
      const time = row.year === year ? now : startsAt;
      const decade = activeDecade(decadeData.list, time);
      return luckRow(base, 'sewoon', { ...row, startsAt, endsAt, current: row.year === year, daewoonGanji: decade?.ganji }, describePreceding(base, 'daewoon', decade));
    }) };
    return { ...base, daewoon, sewoon };
  }

  function buildPeriod(input, period) {
    const base = natal(input);
    const full = base.daewoon.list;
    function preceding(time) {
      const year = yearAt(time);
      return [
        ...describePreceding(base, 'daewoon', activeDecade(full, time)),
        ...describePreceding(base, 'sewoon', makeSewoon(year).list[0]),
      ];
    }
    if (typeof period?.date === 'string' && period.year === undefined) {
      const day = dayLuck(period.date, base.meta.dayBoundary);
      const time = `${day.date} 12:00:00`;
      const month = { ganji: day.monthGanji };
      return { day: luckRow(base, 'iljin', day, [...preceding(time), ...describePreceding(base, 'wolwoon', month)]) };
    }
    if (Number.isInteger(period?.year) && period.date === undefined) {
      return { months: monthLuck(period.year).map(row => luckRow(base, 'wolwoon', row, preceding(row.startsAt))) };
    }
    throw new Error('월운 연도 또는 일진 날짜 하나를 선택하세요.');
  }

  return { buildChart, buildPeriod };
}

module.exports = { createChartEngine };
