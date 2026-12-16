const { branchLinks, stemJoin, triads } = require('./compatibility_rules');

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const POSITIONS = {
  hour: ['시간', '시지', '후속 계획·자녀·프로젝트'],
  day: ['일간', '일지', '일상·배우자궁'],
  month: ['월간', '월지', '성장 환경·직업궁'],
  year: ['년간', '년지', '가계·초기 환경'],
};
const LUCK_LABELS = { daewoon: '대운', sewoon: '세운', wolwoon: '월운', iljin: '일진' };
const STEM_COMBINATIONS = new Map([
  ['甲己', '토'], ['乙庚', '금'], ['丙辛', '수'], ['丁壬', '목'], ['戊癸', '화'],
]);
const TRIADS = triads([...BRANCHES]).map(({ letters, element }) => [letters, element]);
const SEASONAL_GROUPS = [['寅卯辰', '목'], ['巳午未', '화'], ['申酉戌', '금'], ['亥子丑', '수']];
const PENALTY_GROUPS = ['寅巳申', '丑戌未'];
const UNIONS = new Set(['육합', '삼합', '반합', '방합']);
const TENSIONS = new Set(['충', '형', '파', '해', '자형']);

const EXPLANATIONS = {
  천간합: ['두 천간의 작용이 서로 묶이는 구조입니다.', '두 천간의 거리와 통근, 합에 참여하는 다른 천간을 함께 살핍니다.'],
  '천간 반복': ['같은 천간이 여러 위치에서 되풀이됩니다.', '각 자리의 지지와 통근이 다르면 같은 천간도 쓰임이 달라집니다.'],
  육합: ['두 지지의 쓰임이 서로 연결되는 구조입니다.', '두 자리의 지장간과 월령을 함께 보며 합화는 별도의 근거가 필요합니다.'],
  삼합: ['생지·왕지·고지가 모두 모인 삼합입니다.', '왕지의 충과 목표 오행의 통근·투출 여부를 합화 검토에 반영합니다.'],
  반합: ['삼합의 왕지와 양옆 중 한 지지가 만난 부분 결합입니다.', '빠진 지지가 들어오는 시점과 왕지의 충을 확인합니다.'],
  방합: ['한 계절에 속한 세 지지가 모두 모였습니다.', '같은 방향의 계절 기운이 얼마나 이어지는지 월지와 지장간으로 확인합니다.'],
  충: ['두 지지의 배치가 맞부딪쳐 각 자리의 작용과 연결을 재검토합니다.', '어느 자리가 월령의 지원을 받는지, 다른 합이 변화를 중재하는지 확인합니다.'],
  형: ['배치 사이에서 긴장과 조정 압력이 겹치는 구조입니다.', '같은 지지에 연결된 합·충과 실제 계절 조건에 따라 작용이 달라질 수 있습니다.'],
  파: ['두 자리의 기존 연결이나 생활 방식에 균열이 생기는 조건을 살핍니다.', '같은 조합에 육합 등이 겹치면 연결과 마찰을 함께 해석합니다.'],
  해: ['두 자리의 작용이 간접적으로 어긋나는 조건을 살핍니다.', '관련 지장간의 쓰임과 다른 지지의 중재 여부를 함께 확인합니다.'],
  자형: ['같은 지지가 둘 이상의 자리에 겹쳐 작용이 반복되는 구조입니다.', '두 자리의 궁위와 십성, 각 자리와 연결되는 합·충을 확인합니다.'],
};

function groupMembers(entries, letters) {
  let combinations = [[]];
  for (const letter of letters) {
    const candidates = entries.filter(entry => entry.pillar[1] === letter);
    combinations = combinations.flatMap(group => candidates.map(entry => [...group, entry]));
  }
  return combinations;
}

function memberInfo(entry, level) {
  const stem = level === 'stem';
  const position = Object.hasOwn(POSITIONS, entry.key) ? POSITIONS[entry.key] : undefined;
  return {
    key: entry.key,
    label: position?.[stem ? 0 : 1] || `${entry.label || LUCK_LABELS[entry.key] || entry.key} ${stem ? '천간' : '지지'}`,
    letter: entry.pillar[stem ? 0 : 1],
    god: (stem ? entry.stemGod : entry.branchGod) || '',
    palace: position?.[2] || '해당 운의 작용 시기',
  };
}

function relationScope(entries) {
  const natal = entries.filter(entry => Object.hasOwn(POSITIONS, entry.key)).length;
  if (natal === entries.length) return 'natal';
  return natal ? 'natal-luck' : 'luck';
}

function seasonalNote(month, season, entries, type, element, members) {
  if (!month) return '';
  const environment = `${month.pillar[1]}월${season ? `(${season})` : ''}`;
  if (element && month.branchElement) {
    const support = entries.filter(entry => entry.stemElement === element && !members.some(member => member.key === entry.key));
    const visible = support.map(entry => `${memberInfo(entry, 'stem').label} ${entry.pillar[0]}`);
    const expression = visible.length ? ` 관계 밖의 천간 ${visible.join('·')}에도 ${element} 기운이 드러납니다.` : '';
    const overlap = element === month.branchElement
      ? `월지의 표면 오행과 ${type}이 향하는 ${element} 기운이 겹칩니다.`
      : `월지의 표면 오행은 ${month.branchElement}, ${type}이 향하는 기운은 ${element}입니다. 지장간과 통근을 함께 확인합니다.`;
    return `${environment} 기준으로 ${overlap}${expression}`;
  }
  return members.some(member => member.key === 'month')
    ? `${environment}의 월주가 직접 참여합니다. 월지 지장간과 월령의 지원을 먼저 확인합니다.`
    : `${environment}의 월령을 배경으로 두고 참여한 글자의 통근과 지장간을 비교합니다.`;
}

function competes(first, second) {
  if (first.id === second.id || first.level !== second.level) return false;
  if (!first.members.some(a => second.members.some(b => a.key === b.key))) return false;
  if (first.level === 'stem') return first.type === '천간합' && second.type === '천간합';
  if (UNIONS.has(first.type)) {
    return TENSIONS.has(second.type) || (second.element && first.element && second.element !== first.element);
  }
  return UNIONS.has(second.type);
}

function detectRelations(input, { season, activeKeys } = {}) {
  const entries = input.filter(entry => typeof entry?.key === 'string' && typeof entry.pillar === 'string' &&
    entry.pillar.length === 2 && STEMS.includes(entry.pillar[0]) && BRANCHES.includes(entry.pillar[1]));
  const month = entries.find(entry => entry.key === 'month');
  const relations = [];

  function add(type, level, participating, element = null, extraCondition = '') {
    const members = participating.map(entry => memberInfo(entry, level));
    const letters = members.map(member => member.letter).join('');
    const scope = relationScope(participating);
    const id = [level, type, ...members.map(member => member.key).sort()].join(':');
    const [meaning, check] = EXPLANATIONS[type];
    const conditions = [check];
    if (extraCondition) conditions.push(extraCondition);
    relations.push({ id, type, level, letters, scope, members, element,
      summary: `${letters} ${type} · ${meaning}`, conditions,
      seasonal: seasonalNote(month, season, entries, type, element, members),
    });
  }

  for (const stem of STEMS) {
    const repeated = entries.filter(entry => entry.pillar[0] === stem);
    if (repeated.length > 1) add('천간 반복', 'stem', repeated);
  }
  for (const [index, first] of entries.entries()) {
    for (const second of entries.slice(index + 1)) {
      const [firstStem, firstBranch] = first.pillar;
      const [secondStem, secondBranch] = second.pillar;
      if (stemJoin(firstStem, secondStem)) {
        const element = STEM_COMBINATIONS.get(firstStem + secondStem) || STEM_COMBINATIONS.get(secondStem + firstStem);
        const firstPosition = Object.keys(POSITIONS).indexOf(first.key);
        const secondPosition = Object.keys(POSITIONS).indexOf(second.key);
        const separated = firstPosition >= 0 && secondPosition >= 0 && Math.abs(firstPosition - secondPosition) > 1;
        add('천간합', 'stem', [first, second], element, separated
          ? '떨어진 원국 천간의 합입니다. 중간 자리의 생극과 쟁합을 합화 검토에 반영합니다.'
          : '합화는 월령의 지원과 목표 오행의 근·기세가 뒷받침되는지 별도로 검토합니다.');
      }
      for (const type of branchLinks(firstBranch, secondBranch)) {
        add(type === '형' && firstBranch === secondBranch ? '자형' : type, 'branch', [first, second]);
      }
    }
  }

  for (const [letters, element] of TRIADS) {
    const full = groupMembers(entries, letters);
    for (const involved of full) add('삼합', 'branch', involved, element);
    for (const end of [0, 2]) {
      const partialLetters = end === 0 ? letters.slice(0, 2) : letters.slice(1);
      const omitted = letters[end === 0 ? 2 : 0];
      for (const involved of groupMembers(entries, partialLetters)) {
        const scope = relationScope(involved);
        if (full.some(group => relationScope(group) === scope && involved.every(entry => group.includes(entry)))) continue;
        add('반합', 'branch', involved, element, `${omitted}까지 들어오면 ${letters} 삼합의 구성 여부를 다시 확인합니다.`);
      }
    }
  }
  for (const [letters, element] of SEASONAL_GROUPS) {
    for (const involved of groupMembers(entries, letters)) add('방합', 'branch', involved, element);
  }
  for (const letters of PENALTY_GROUPS) {
    for (const involved of groupMembers(entries, letters)) {
      add('형', 'branch', involved, null, '세 지지가 모두 모여 삼형의 구성을 이루며 각 지지 쌍의 형도 함께 확인할 수 있습니다.');
    }
  }

  return relations.filter(relation => !activeKeys || relation.members.some(member => activeKeys.includes(member.key)))
    .map(relation => {
      const competing = relations.filter(other => competes(relation, other)).map(({ id, type, letters }) => ({ id, type, letters }));
      const conditions = [...relation.conditions];
      if (competing.length && relation.level === 'stem') {
        conditions.push('같은 천간에 여러 합이 관여합니다. 각 자리의 거리와 기세를 비교해 쟁합 여부를 검토합니다.');
      }
      if (competing.length && relation.level === 'branch') {
        conditions.push('같은 지지에 다른 작용이 겹칩니다. 작용 사이의 완화·방해 여부는 월령과 운의 시간 순서를 함께 확인합니다.');
      }
      return { ...relation, conditions, competing };
    });
}

module.exports = { detectRelations };
