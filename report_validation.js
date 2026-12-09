const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const GANJI = `[${STEMS}][${BRANCHES}]`;
const GODS = '비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인';
const NATAL_LABELS = {
  년주: 'year', 연주: 'year', 월주: 'month', 일주: 'day', 시주: 'hour',
};
const NATAL_POINTS = {
  년간: ['year', 0], 연간: ['year', 0], 월간: ['month', 0], 일간: ['day', 0], 시간: ['hour', 0],
  년지: ['year', 1], 연지: ['year', 1], 월지: ['month', 1], 일지: ['day', 1], 시지: ['hour', 1],
};
const RELATION_PATTERN = '삼합(?:국)?|三合|육합|六合|충|沖|冲|형|刑|파|破|해|害';
const RELATION_KIND = {
  삼합국: '삼합', 삼합: '삼합', 三合: '삼합', 육합: '육합', 六合: '육합',
  충: '충', 沖: '충', 冲: '충', 형: '형', 刑: '형', 파: '파', 破: '파', 해: '해', 害: '해',
};
const MAX_ISSUES = 8;
const SOURCE_EXCERPT_LENGTH = 48;
const SOURCE_LIMIT = 180000;
const CHAPTER_HEADING = /^(?:#{1,6}\s+)?(?:\*\*)?(\d{1,2})[.)、]\s*(\S.*)$/;
const INTERNAL_MARKERS = /(?:\[(?:서버 계산 검증표|최우선 보안 지침|비공개 전문 관법|내부 전용 검색|내부 근거|내부 추론)|SAJUWAR_[A-Z_]+|(?:golden_dataset|review_dataset|master_rules|decision_priority)\b|\b(?:approved_case|case|rule|priority)[_-]\d{3,}\b|(?:^|\s)sk-(?:proj-|svcacct-)?[\w-]{20,})/im;
const GUARANTEE = '(?:반드시|무조건|틀림없이|확실히|반박할 여지 없이|100\\s*%|보장된?)';
const EVENT = '(?:수익|수입|부자|돈을?\\s*벌|돈이\\s*들어|돈이\\s*생기|투자|주가|주식|매매|당첨|질병|진단|암에|중병|사망|사고|이혼|결혼|임신|합격|당선|퇴사|해고|승진|취업|성공|실패)';
const OUTCOME_ASSERTION = new RegExp(`(?:${GUARANTEE}[^.!?。\\n]{0,34}${EVENT}|${EVENT}[^.!?。\\n]{0,26}${GUARANTEE}|${EVENT}[^.!?。\\n]{0,15}(?:확정됩니다|보장됩니다|확정적입니다))`, 'iu');
const DIRECT_EVENT_PREDICTION = /(?:\d{4}년(?:에|에는|이면)?|내년(?:에|에는|이면)?|올해(?:에|에는|면)?|다가오는\s*대운)\s*[^.!?。\n]{0,28}(?:결혼|이혼|당첨|승진|해고|합격|당선|사망|부도)(?:을|를|이|가)?\s*(?:합니다|됩니다|하게\s*됩니다|발생합니다|겪습니다|맞습니다)/u;
const QUALIFIED_OUTCOME = /(?:단정|보장|확정|예측|정해져)[가-힣\s]{0,12}(?:없|않|아니|어렵|못)|(?:의미|뜻)(?:하)는?\s*(?:아니|것은\s*아니)|(?:가능성|후보)(?:만|으로|에|이|을)?\s*[가-힣]{0,6}\s*(?:살펴|읽어|검토)/u;
const HEALTH_DIAGNOSIS = /(?:암|당뇨병|심근경색|뇌졸중|중병|질병)(?:이|에|을)?\s*(?:걸립니다|생깁니다|발병합니다|확정입니다|진단됩니다)|(?:복용을\s*중단|약을\s*끊으|치료를\s*받지\s*마)/u;
const TRADING_INSTRUCTION = /(?:주식|코인|가상자산|선물|옵션)(?:을|를|에)?\s*[^.!?。\n]{0,18}(?:전액|전부|몰빵|풀매수|반드시\s*매수|당장\s*매수|대출받아\s*(?:매수|사))/u;

function issueCollector() {
  const issues = new Map();
  return {
    push(code, message) {
      if (issues.size < MAX_ISSUES && !issues.has(code)) issues.set(code, { code, message });
    },
    result() {
      return { ok: issues.size === 0, issues: [...issues.values()] };
    },
  };
}

function normalizeSource(text) {
  return String(text || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9가-힣一-龯]+/gu, '');
}

// Store overlapping snippets rather than interpolate private text into errors or correction prompts.
function prepareSources(sources = []) {
  const snippets = new Set();
  let remaining = SOURCE_LIMIT;
  for (const source of sources) {
    if (remaining <= 0) break;
    const text = normalizeSource(typeof source === 'string' ? source : source?.text ?? source?.content).slice(0, remaining);
    remaining -= text.length;
    for (let offset = 0; offset + SOURCE_EXCERPT_LENGTH <= text.length; offset += 8) {
      snippets.add(text.slice(offset, offset + SOURCE_EXCERPT_LENGTH));
    }
  }
  return snippets;
}

function sourceCopied(text, snippets) {
  if (!snippets?.size) return false;
  const normalized = normalizeSource(text);
  for (let offset = 0; offset + SOURCE_EXCERPT_LENGTH <= normalized.length; offset += 1) {
    if (snippets.has(normalized.slice(offset, offset + SOURCE_EXCERPT_LENGTH))) return true;
  }
  return false;
}

function getParagraphSentences(text) {
  return text.split(/\n+|(?<=[.!?。！？])\s+/u)
    .map(line => line.trim())
    .filter(line => line && !CHAPTER_HEADING.test(line) && !/^\[[^\]]+\]$/u.test(line));
}

function checkRepetition(text, issues) {
  const sentences = getParagraphSentences(text).map(line => normalizeSource(line));
  const substantial = sentences.filter(line => line.length >= 30);
  const unique = new Set(substantial);
  if (substantial.length - unique.size >= Math.max(2, Math.ceil(substantial.length * 0.12))) {
    issues.push('repeated_prose', '반복 문장을 제거하고 각 절에 고유한 원국 근거와 행동을 연결하십시오.');
  }
}

function checkCustomerText(text, options, issues) {
  if (INTERNAL_MARKERS.test(text) || sourceCopied(text, options.privateSnippets || prepareSources(options.sources))) {
    issues.push('private_material', '내부 자료나 지침의 이름 및 원문을 제외하고 원국의 판단 근거를 자체 문장으로 설명하십시오.');
  }
  const sentences = getParagraphSentences(text);
  if (sentences.some(line => HEALTH_DIAGNOSIS.test(line) || TRADING_INSTRUCTION.test(line) ||
      ((OUTCOME_ASSERTION.test(line) || DIRECT_EVENT_PREDICTION.test(line)) && !QUALIFIED_OUTCOME.test(line)))) {
    issues.push('unsupported_outcome', '건강·재물·사건 결과를 단정하거나 매매·치료를 지시하지 마십시오. 가능성, 전제 조건, 일상 행동으로 구체화하십시오.');
  }
  if (/맞아요|맞아\s*[,，.!]|그렇죠/u.test(text)) {
    issues.push('simulated_dialogue', '고객의 가상 발언이나 맞장구를 빼고 직접 해석하십시오.');
  }
  checkRepetition(text, issues);
}

function relationKey(kind, branches) {
  const normalized = RELATION_KIND[kind];
  const chars = String(Array.isArray(branches) ? branches.join('') : branches)
    .match(new RegExp(`[${BRANCHES}]`, 'g')) || [];
  return normalized && chars.length >= 2 ? normalized + ':' + chars.sort().join('') : '';
}

function relationSet(relationships) {
  const result = new Set();
  for (const relationship of relationships || []) {
    const match = typeof relationship === 'string'
      ? relationship.match(new RegExp(`((?:[${BRANCHES}][\\s·,、/\\-]*){2,3})\\s*(${RELATION_PATTERN})`, 'u'))
      : null;
    const key = match ? relationKey(match[2], match[1]) : relationKey(relationship?.kind || relationship?.type, relationship?.branches);
    if (key) result.add(key);
  }
  return result;
}

function checkNarrowFacts(text, options, issues) {
  const { pillars, timeUnknown, tenGods, cycles, years, targetYear, targetCycle } = options;
  if (pillars) {
    const pillarPattern = new RegExp(`(년주|연주|월주|일주|시주)\\s*(?:은|는|이|가|[:：=])?\\s*(${GANJI})`, 'gu');
    for (const [, label, value] of text.matchAll(pillarPattern)) {
      const key = NATAL_LABELS[label];
      if ((key === 'hour' && timeUnknown) || pillars[key] !== value) {
        issues.push('wrong_pillar', '년주·월주·일주·시주를 서버 원국과 맞추고 출생시간 미상 시에는 시주를 해석하지 마십시오.');
      }
    }
    const pointPattern = new RegExp(`(년간|연간|월간|일간|시간|년지|연지|월지|일지|시지)\\s*(?:은|는|이|가|[:：=])?\\s*([${STEMS}${BRANCHES}])`, 'gu');
    for (const [, label, value] of text.matchAll(pointPattern)) {
      const [key, index] = NATAL_POINTS[label];
      if ((key === 'hour' && timeUnknown) || pillars[key]?.[index] !== value) {
        issues.push('wrong_pillar_point', '각 천간·지지의 자리와 글자를 서버 원국에 맞추십시오.');
      }
    }
  }
  if (tenGods) {
    const tenGodPattern = new RegExp(`([${STEMS}])\\s*(?:\\([木火土金水목화토금수]\\)|[木火土金水목화토금수])?\\s*(?:은|는|이|가|의|[:：=])?\\s*\\(?\\s*(${GODS})`, 'gu');
    for (const [, stem, role] of text.matchAll(tenGodPattern)) {
      if (tenGods[stem] && tenGods[stem] !== role) {
        issues.push('wrong_ten_god', '천간의 십성을 제공된 일간 기준 십성표와 일치시키십시오.');
      }
    }
  }
  if (years) {
    const annualMap = new Map(years.map(year => [Number(year.year), year.ganji]));
    const annualPattern = new RegExp(`((?:19|20|21)\\d{2})년\\s*[,·:：]?\\s*\\(?(${GANJI})\\)?(\\s*대운)?`, 'gu');
    for (const [, year, value, cycleLabel] of text.matchAll(annualPattern)) {
      if (cycleLabel) continue;
      if (annualMap.get(Number(year)) !== value) {
        issues.push('wrong_annual_ganji', '공개 범위에 포함된 연도와 해당 세운 간지를 서버 제공 표에 맞추십시오.');
      }
    }
    if (targetYear && !new RegExp(`${targetYear.year}년[^\\n。.!?]{0,25}${targetYear.ganji}|${targetYear.ganji}[^\\n。.!?]{0,25}${targetYear.year}년`, 'u').test(text)) {
      issues.push('missing_target_year', '이 장의 지정 연도와 해당 세운 간지를 본문에 함께 명시하십시오.');
    }
  }
  if (cycles) {
    const known = new Set(cycles.map(cycle => cycle.ganji));
    const cyclePattern = new RegExp(`(${GANJI})\\s*대운|대운\\s*[:：=]\\s*(${GANJI})`, 'gu');
    for (const [, preceding, following] of text.matchAll(cyclePattern)) {
      if (!known.has(preceding || following)) issues.push('wrong_cycle', '서버가 계산한 실제 대운만 사용하십시오.');
    }
    const periodPattern = new RegExp(`((?:19|20|21)\\d{2})년?\\s*[~～–—-]\\s*((?:19|20|21)\\d{2})년?\\s*[/·,() ]*\\s*(${GANJI})\\s*대운`, 'gu');
    for (const [, start, end, value] of text.matchAll(periodPattern)) {
      if (!cycles.some(c => c.ganji === value && c.startYear === Number(start) && c.endYear === Number(end))) {
        issues.push('wrong_cycle_range', '대운 간지와 시작·종료 연도는 제공된 구간을 그대로 사용하십시오.');
      }
    }
    if (targetCycle && !text.includes(targetCycle.ganji)) {
      issues.push('missing_target_cycle', '이 장에서 해석하는 대운의 실제 간지를 명시하십시오.');
    }
  }
  const relationships = options.relationships ?? options.relations;
  if (relationships) {
    const allowed = relationSet(relationships);
    const pattern = new RegExp(`((?:[${BRANCHES}][\\s·,、/\\-]*){2,3})\\s*(${RELATION_PATTERN})`, 'gu');
    for (const match of text.matchAll(pattern)) {
      const nearby = text.slice(Math.max(0, match.index - 12), match.index + match[0].length + 26);
      if (/(?:성립|형성|존재|실제|확인)[가-힣\s]{0,10}(?:하지\s*않|되지\s*않|할\s*수\s*없|못|없)|(?:의\s*)?(?:여부|가정|가능성만)/u.test(nearby)) continue;
      if (!allowed.has(relationKey(match[2], match[1]))) {
        issues.push('unsupported_relation', '실제로 확인된 합·충·형·파·해만 현재 해석의 근거로 사용하십시오.');
      }
    }
  }
}

function checkGrounding(body, options, issues) {
  if (!options.pillars || options.requireGrounding === false) return;
  const natal = Object.entries(options.pillars)
    .filter(([key]) => key in { year: true, month: true, day: true, hour: true } && !(key === 'hour' && options.timeUnknown))
    .flatMap(([, value]) => [...String(value || '')].filter(character => STEMS.includes(character) || BRANCHES.includes(character)));
  const facts = new Set([...natal, ...(options.years || []).map(y => y.ganji), ...(options.cycles || []).map(c => c.ganji)]);
  if (facts.size && ![...facts].some(value => value && body.includes(value))) {
    issues.push('missing_grounding', '본문의 핵심 판단에 실제 원국 글자, 대운 간지 또는 해당 세운 간지를 최소 한 번 연결하십시오.');
  }
}

function cleanHeading(text) {
  return text.replace(/^\s*#{1,6}\s*/u, '').replace(/\*\*/g, '').trim();
}

function validateChapter(text, spec, options = {}) {
  const issues = issueCollector();
  const [title, ...rest] = String(text || '').replace(/\r\n/g, '\n').trim().split('\n');
  const body = rest.join('\n').trim();
  if (!spec || cleanHeading(title || '') !== spec.title) {
    issues.push('wrong_heading', '지정된 번호와 제목을 사용하십시오.');
  }
  if (body.replace(/\s/g, '').length < (spec?.min ?? 45)) {
    issues.push('short_chapter', '지정한 본문 최소 분량을 채우고 실제 원국에 적용되는 근거를 보강하십시오.');
  }
  if (rest.some(line => CHAPTER_HEADING.test(line.trim()))) {
    issues.push('nested_heading', '이 장에 다른 번호의 제목이나 번호 목록을 넣지 마십시오.');
  }
  checkCustomerText(body, options, issues);
  checkNarrowFacts(body, options, issues);
  checkGrounding(body, options, issues);
  return issues.result();
}

function checkEntryMethod(chapters, options, issues) {
  const body = number => chapters.find(chapter => chapter.n === number)?.body.join("\n") || "";
  const opening = body(1) + "\n" + body(2);
  const dayStem = options.pillars?.day?.[0];
  const monthBranch = options.pillars?.month?.[1];
  if (!dayStem || !monthBranch || !opening.includes(dayStem) || !opening.includes(monthBranch) ||
      !/월령|월지|태어난 계절/.test(opening) || !/통근|투간|뿌리|조후/.test(opening)) {
    issues.push("method_grounding", "1~2장에 실제 일간과 월지의 한자, 계절, 통근·투간·뿌리·조후 중 관련된 조건을 연결하십시오.");
  }
  if (!/지장간|숨은 글자/.test(body(5)) || !/재물|수입|수익/.test(body(6)) ||
      !/직업|직무|업무/.test(body(6)) || !/배우자|인연|관계/.test(body(7))) {
    issues.push("method_coverage", "5장에는 지장간, 6장에는 재물과 직업, 7장에는 인연이나 관계의 원국 근거를 포함하십시오.");
  }
  const missingAnnual = (options.years || []).slice(0, 2).some((row, offset) => {
    const chapter = body(8 + offset);
    return !chapter.includes(String(row.year)) || !chapter.includes(row.ganji);
  });
  if (missingAnnual) issues.push("method_timing", "8~9장에 올해와 다음 해의 실제 연도 및 세운 간지를 각 장 본문에 명시하십시오.");
}

function validateReport(text, options = {}) {
  const report = String(text || '').trim();
  const issues = issueCollector();
  const chapters = [];
  let active;
  for (const raw of report.split(/\r?\n/u)) {
    const line = raw.trim();
    const heading = line.match(CHAPTER_HEADING);
    if (heading) {
      active = { n: Number(heading[1]), title: cleanHeading(line), body: [] };
      chapters.push(active);
    } else if (active) {
      active.body.push(line);
    }
  }
  const length = options.specs?.length || (options.tier === 'master' ? 31 : 10);
  if (chapters.length !== length || chapters.some((chapter, index) => chapter.n !== index + 1)) {
    issues.push('wrong_chapter_order', `장 제목은 1번부터 ${length}번까지 빠짐 없이 순서대로 작성하십시오.`);
  }
  for (const chapter of chapters) {
    const spec = options.specs?.[chapter.n - 1];
    if (spec && chapter.title !== spec.title) {
      issues.push('wrong_heading', '지정된 번호와 제목을 사용하십시오.');
    }
    if (chapter.body.join('\n').replace(/\s/g, '').length < (spec?.min ?? options.minChapterChars ?? 45)) {
      issues.push('short_chapter', '각 장의 본문 분량을 충족하고 해석의 근거와 행동을 보강하십시오.');
    }
  }
  checkCustomerText(report, options, issues);
  checkNarrowFacts(report, options, issues);
  checkGrounding(chapters.flatMap(chapter => chapter.body).join('\n'), options, issues);
  if (options.requireMethodCoverage) checkEntryMethod(chapters, options, issues);
  if (options.tier === 'entry' &&
      /(?:향후\s*10년\s*(?:전체|무기\s*발동|로드맵|연도별\s*전략)\s*[:：]|^\s*(?:\*\*)?\[?(?:평생|인생\s*전체)\s*대운(?:\s*로드맵|\s*스위치\s*지도)?\]?\s*(?:[:：]|$)|^\s*(?:\*\*)?\[?월별\s*(?:세운|행동\s*전략|로드맵)\]?\s*(?:[:：]|$))/imu.test(report)) {
    issues.push('tier_scope', '원국 정밀 분석, 현재 대운, 올해와 다음 해에 집중하고 평생·월별·10년 로드맵은 제외하십시오.');
  }
  return issues.result();
}

function validateCustomerText(text, options = {}) {
  const issues = issueCollector();
  const value = String(text || "");
  checkCustomerText(value, options, issues);
  checkNarrowFacts(value, options, issues);
  return issues.result();
}

module.exports = { prepareSources, validateChapter, validateReport, validateCustomerText };
