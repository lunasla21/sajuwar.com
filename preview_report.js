const { buildFreeDossier } = require('./free_dossier');
const { PRODUCTS } = require('./order_store');

// Bounded preview: day-stem archetype plus actual month and day-branch roles.
const TYPES = {
  甲: ['개척형 전략가', '방향을 세우는 추진력', '지도 끝에 길이 끊겼습니다. 목표를 정하고 첫 발자국을 남기는 힘이 이번 보고의 핵심입니다.'],
  乙: ['유연형 전략가', '상황에 맞추는 적응력', '정면 길이 막혔습니다. 지형을 살피고 쓸 수 있는 길과 사람을 다시 잇는 힘이 보입니다.'],
  丙: ['확장형 전략가', '생각을 드러내는 표현력', '봉화를 올릴 차례입니다. 머릿속에 있던 생각을 드러내고 멀리까지 전하는 힘이 보입니다.'],
  丁: ['집중형 전략가', '작은 신호를 읽는 관찰력', '어둠 속에 작은 신호가 잡혔습니다. 눈에 잘 띄지 않는 단서를 읽고 필요한 곳에 집중하는 힘이 보입니다.'],
  戊: ['기반형 전략가', '중심을 지키는 지속력', '전선이 흔들릴 때는 돌아올 거점이 필요합니다. 기준을 세우고 오래 지키는 힘이 보입니다.'],
  己: ['조율형 전략가', '현실을 다듬는 조정력', '보급품이 작업대 위에 흩어져 있습니다. 사람과 시간, 자원을 조율해 당장 움직일 계획으로 바꾸는 힘이 보입니다.'],
  庚: ['돌파형 전략가', '기준을 세우는 결단력', '갈림길입니다. 기준을 세워 불필요한 선택지를 걷어내고 방향을 정하는 힘이 보입니다.'],
  辛: ['정밀형 전략가', '완성도를 높이는 분별력', '장비 점검 중입니다. 얼핏 같은 두 부품에서 작은 차이를 찾아내고 완성도를 높이는 힘이 보입니다.'],
  壬: ['탐색형 전략가', '넓게 연결하는 사고력', '정찰 지도를 넓혀 봤습니다. 흩어진 정보와 사람의 흐름을 연결해 새 경로를 찾는 힘이 보입니다.'],
  癸: ['통찰형 전략가', '맥락을 읽는 섬세함', '교신 사이로 작은 신호가 들어왔습니다. 짧은 단서들을 모아 상황의 맥락을 읽는 힘이 보입니다.'],
};
const ELEMENTS = {甲:'목',乙:'목',丙:'화',丁:'화',戊:'토',己:'토',庚:'금',辛:'금',壬:'수',癸:'수',寅:'목',卯:'목',巳:'화',午:'화',辰:'토',戌:'토',丑:'토',未:'토',申:'금',酉:'금',亥:'수',子:'수'};
const SEASONS = {寅:'초봄',卯:'봄',辰:'늦봄',巳:'초여름',午:'여름',未:'늦여름',申:'초가을',酉:'가을',戌:'늦가을',亥:'초겨울',子:'겨울',丑:'늦겨울'};
const IMAGES = {甲:'큰 나무',乙:'풀과 꽃',丙:'태양',丁:'등불',戊:'산과 대지',己:'밭과 흙',庚:'단단한 쇠',辛:'정교한 금속',壬:'큰 물',癸:'비와 이슬'};
const SEASON_POWER = {寅:'목',卯:'목',辰:'토',巳:'화',午:'화',未:'토',申:'금',酉:'금',戌:'토',亥:'수',子:'수',丑:'토'};
function buildFreePreview({ name, pillars, timeUnknown = false, calendarType = 'solar', sewoon = [] }) {
  const stem = String(pillars.day || '')[0], branch = String(pillars.month || '')[1];
  const [baseType, weapon, baseSummary] = TYPES[stem] || ['탐색 중인 전략가', '', '일간 좌표를 확보하지 못했습니다. 출생 정보를 확인해 주십시오.'];
  const counts = {목:0,화:0,토:0,금:0,수:0};
  for(const key of (timeUnknown ? ['year','month','day'] : ['year','month','day','hour'])) for(const ch of String(pillars[key]||'')) if(ELEMENTS[ch]) counts[ELEMENTS[ch]]++;
  const total = Object.values(counts).reduce((a,b)=>a+b,0);
  const max = Math.max(...Object.values(counts));
  const leaders = Object.keys(counts).filter(k=>counts[k]===max && max>0);
  const dominant = leaders.join('·');
  const absent = Object.keys(counts).filter(k=>counts[k]===0).join('·');
  const season = SEASONS[branch] || '계절 미상';
  const image = IMAGES[stem] || '중심 기운';
  const cycle = ['목','화','토','금','수'];
  const dayBranch = String(pillars.day || '')[1];
  const relation = ch => {
    const a=cycle.indexOf(ELEMENTS[stem]), b=cycle.indexOf(ELEMENTS[ch]);
    return a<0||b<0 ? -1 : (b-a+5)%5;
  };
  const roles = ['자기기반','표현생산','자원운용','책임대응','학습지원'];
  const strategies = [
    '내 기준을 세우고 동료와 보조를 맞추는 데서 단서가 잡힙니다.',
    '생각을 밖으로 꺼내 손에 잡히는 결과물로 만드는 데서 단서가 잡힙니다.',
    '시간과 자원을 어디에 배치하느냐가 보급의 단서입니다.',
    '맡은 책임과 바깥의 요구에 어떻게 대응하느냐가 단서입니다.',
    '배움과 지원이 보급선입니다. 받아들인 지식과 도움을 현장에서 써볼 여지가 있습니다.',
  ];
  const monthRole = relation(branch), dayRole = relation(dayBranch);
  const type = monthRole < 0 ? baseType : season + ' · ' + roles[monthRole] + '형 ' + baseType;
  const summary = `지휘관님, 정찰 보고입니다. ${baseSummary}` + (dayRole < 0 ? '' : ` 일지 ${dayBranch}에서 추가 신호를 잡았습니다. ${strategies[dayRole]}`);
  const profileKey = ['hour','day','month','year'].map(k=>k==='hour'&&timeUnknown?'미상':pillars[k]||'미상').join(' / ');

  const terrain = SEASONS[branch] ? `월지 ${branch}, ${season} 전선입니다. 계절의 중심에는 ${SEASON_POWER[branch]} 기운이 있습니다.` : '월지 좌표가 흐려 계절 지형은 미확인입니다.';
  const core = IMAGES[stem] ? `지도 한가운데 일간 ${stem}. 상징은 ${image}입니다.` : '지도 중앙의 일간은 미확인입니다.';
  const basis = `${terrain} ${core}`;
  const surface = dominant ? `겉에 드러난 글자에서 가장 자주 포착된 오행은 ${dominant}입니다.` : '겉에 드러난 오행은 미확인입니다.';
  const underground = !total ? '' : absent ? ` 겉에 보이지 않는 ${absent} 기운은 지장간에 숨어 있을 수 있습니다.` : ' 다섯 오행이 모두 지도 위에 모습을 드러냈습니다.';
  const battle = `${surface} 오행은 서로 돕고 견제합니다.${underground} 실제 세력은 계절과 서로 얽힌 배치까지 겹쳐 읽어야 드러납니다.`;
  const questions = ['내 사주에서 반드시 살려야 하는 글자는 무엇일까?', '나에게 맞는 재물·직업·인연의 방향은 무엇일까?', '현재 대운은 내 전장에 어떤 환경을 만드는가?'];
  const dossier = buildFreeDossier({ stem, branch, season, monthRole, dayBranch, dayRole, counts, total, leaders, pillars, timeUnknown, sewoon });
  return {access_level:'preview',preview:{type,baseType,weapon,summary,basis,battle,stem,season,image,counts,total,questions,profileKey,monthRole:roles[monthRole]||null,dayRole:roles[dayRole]||null,dossier},result:dossier ? [dossier.hook,...dossier.cards.map(c=>c.title+'\n'+c.body)].join('\n\n') : [basis,battle,summary].join('\n'),pillars:{...pillars,...(timeUnknown?{hour:'미상'}:{})},timeUnknown,calendarType,upgrade:{product_id:'premium_report',amount:PRODUCTS.premium_report.amount,url:'/payment.html?product=premium_report'}};
}
module.exports = { buildFreePreview };
