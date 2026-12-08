// Bounded preview: day-stem archetype plus actual month and day-branch roles.
const TYPES = {
  甲: ['개척형 전략가', '방향을 세우는 추진력', '새로운 길을 열고 목표를 향해 나아가는 힘을 상징합니다. 오늘 시작할 일 하나를 정해보세요.'],
  乙: ['유연형 전략가', '상황에 맞추는 적응력', '환경을 살피며 방법을 바꾸는 힘을 상징합니다. 막힌 일에는 다른 접근 하나를 적어보세요.'],
  丙: ['확장형 전략가', '생각을 드러내는 표현력', '생각과 에너지를 밖으로 전하는 힘을 상징합니다. 전달하고 싶은 생각 하나를 짧게 정리해보세요.'],
  丁: ['집중형 전략가', '작은 신호를 읽는 관찰력', '세부를 살피고 필요한 곳에 집중하는 힘을 상징합니다. 오늘 중요한 한 가지에 시간을 배정해보세요.'],
  戊: ['기반형 전략가', '중심을 지키는 지속력', '흔들리는 상황에서도 기준을 세우는 힘을 상징합니다. 계속 지킬 생활 기준 하나를 골라보세요.'],
  己: ['조율형 전략가', '현실을 다듬는 조정력', '여러 조건을 살피고 실행 가능한 형태로 다듬는 힘을 상징합니다. 복잡한 일을 작은 단계로 나눠보세요.'],
  庚: ['돌파형 전략가', '기준을 세우는 결단력', '불필요한 것을 정리하고 방향을 선택하는 힘을 상징합니다. 미뤄둔 일의 판단 기준을 먼저 적어보세요.'],
  辛: ['정밀형 전략가', '완성도를 높이는 분별력', '작은 차이를 구별하고 기준을 다듬는 힘을 상징합니다. 오늘은 중요한 결과물 한 가지를 점검해보세요.'],
  壬: ['탐색형 전략가', '넓게 연결하는 사고력', '흐름을 탐색하며 여러 가능성을 연결하는 힘을 상징합니다. 선택지 두 개의 차이를 비교해보세요.'],
  癸: ['통찰형 전략가', '맥락을 읽는 섬세함', '작은 단서에서 상황의 맥락을 살피는 힘을 상징합니다. 떠오른 생각 하나를 기록해 구체화해보세요.'],
};
const ELEMENTS = {甲:'목',乙:'목',丙:'화',丁:'화',戊:'토',己:'토',庚:'금',辛:'금',壬:'수',癸:'수',寅:'목',卯:'목',巳:'화',午:'화',辰:'토',戌:'토',丑:'토',未:'토',申:'금',酉:'금',亥:'수',子:'수'};
const SEASONS = {寅:'초봄',卯:'봄',辰:'늦봄',巳:'초여름',午:'여름',未:'늦여름',申:'초가을',酉:'가을',戌:'늦가을',亥:'초겨울',子:'겨울',丑:'늦겨울'};
const IMAGES = {甲:'큰 나무',乙:'풀과 꽃',丙:'태양',丁:'등불',戊:'산과 대지',己:'밭과 흙',庚:'단단한 쇠',辛:'정교한 금속',壬:'큰 물',癸:'비와 이슬'};
const SEASON_POWER = {寅:'목',卯:'목',辰:'토',巳:'화',午:'화',未:'토',申:'금',酉:'금',戌:'토',亥:'수',子:'수',丑:'토'};
function buildFreePreview({ name, pillars, timeUnknown = false, calendarType = 'solar' }) {
  const stem = String(pillars.day || '')[0], branch = String(pillars.month || '')[1];
  const [baseType, weapon, baseSummary] = TYPES[stem] || ['탐색 중인 전략가', '', '입력 정보를 확인해 주세요.'];
  const counts = {목:0,화:0,토:0,금:0,수:0};
  for(const key of (timeUnknown ? ['year','month','day'] : ['year','month','day','hour'])) for(const ch of String(pillars[key]||'')) if(ELEMENTS[ch]) counts[ELEMENTS[ch]]++;
  const total = Object.values(counts).reduce((a,b)=>a+b,0);
  const max = Math.max(...Object.values(counts));
  const dominant = Object.keys(counts).filter(k=>counts[k]===max && max>0).join('·');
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
  const strategies = ['기준과 협력의 균형을 살펴보세요.','생각을 실제 결과물로 연결할 방법을 살펴보세요.','시간과 자원을 어디에 배치할지 점검해보세요.','책임과 외부 요구에 대응하는 방식을 점검해보세요.','배움과 지원을 실제 행동으로 연결해보세요.'];
  const monthRole = relation(branch), dayRole = relation(dayBranch);
  const type = monthRole < 0 ? baseType : season + ' · ' + roles[monthRole] + '형 ' + baseType;
  const summary = baseSummary + (dayRole < 0 ? '' : ' 일지 '+dayBranch+'의 오행 관계에서는 '+roles[dayRole]+'이 해석의 단서입니다. '+strategies[dayRole]);
  const profileKey = ['hour','day','month','year'].map(k=>k==='hour'&&timeUnknown?'미상':pillars[k]||'미상').join(' / ');

  const basis = `월지 ${branch||'미상'}의 ${season} 환경에서 일간 ${stem||'미상'}은 ${image}의 물상으로 읽습니다. 계절의 중심 기운은 ${SEASON_POWER[branch]||'미확인'}이며, 표면에서 많이 나타나는 오행은 ${dominant||'미확인'}입니다. 두 기준이 항상 같은 것은 아닙니다.`;
  const battle = `원국은 오행이 서로 생하고 제어하는 전쟁터입니다. ${absent ? '표면에 나타나지 않는 '+absent+' 기운도 지장간에 존재할 수 있습니다.' : '다섯 오행이 모두 표면에 나타나지만 각 기운의 실제 역할은 다릅니다.'} 개수만으로 강약이나 필요한 무기를 확정하지 않습니다.`;
  const questions = ['내 사주에서 반드시 살려야 하는 글자는 무엇일까?', '나에게 맞는 재물·직업·인연의 방향은 무엇일까?', '현재 대운은 내 전장에 어떤 환경을 만드는가?'];
  return {access_level:'preview',preview:{type,baseType,weapon,summary,basis,battle,stem,season,image,counts,total,questions,profileKey,monthRole:roles[monthRole]||null,dayRole:roles[dayRole]||null},result:[basis,battle,summary].join('\n'),pillars:{...pillars,...(timeUnknown?{hour:'미상'}:{})},timeUnknown,calendarType,upgrade:{product_id:'premium_report',amount:1000,url:'/payment.html?product=premium_report'}};
}
module.exports = { buildFreePreview };
