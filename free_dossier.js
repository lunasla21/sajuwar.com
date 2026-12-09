const WEAPONS = {
  甲: {
    title: '길 없는 지도의 개척자',
    hook: '막막한 일에 첫발을 떼면, 뒤따라올 길이 생깁니다.',
    mission: { title: '지도에 첫 칸 그리기', body: '미뤄온 일 하나를 고르세요. 오늘 10분 안에 끝낼 첫 행동을 한 줄로 적고 바로 해보세요.' },
    next: '새 길을 열 때와 한 길을 깊게 팔 때, 내 원국은 어디에 힘을 실을까?',
  },
  乙: {
    title: '막다른 길의 우회 설계자',
    hook: '정면이 막히면 길, 사람, 순서를 다시 연결합니다.',
    mission: { title: '우회로 한 개 찾기', body: '막힌 작업 하나를 떠올리세요. 도와줄 사람 한 명이나 바꿔볼 순서 하나를 골라 시도해 보세요.' },
    next: '어떤 역할에서는 유연함이 무기가 되고, 어디에서는 내 기준을 세워야 할까?',
  },
  丙: {
    title: '판을 밝히는 봉화',
    hook: '흩어진 생각을 모아, 사람들이 움직일 이유를 보여주는 무기.',
    mission: { title: '10초짜리 봉화 올리기', body: '미뤄둔 제안 하나를 골라 10초만 녹음해 보세요. 다시 듣고 가장 먼저 꺼내고 싶은 한 문장을 남겨보세요.' },
    next: '내 봉화는 사람을 모을 때 밝을까, 혼자 만든 결과물을 세상에 내놓을 때 밝을까?',
  },
  丁: {
    title: '안갯속의 한 점 등불',
    hook: '복잡한 판에서 딱 한 곳을 비추면, 다음에 손댈 곳이 보입니다.',
    mission: { title: '딱 한 곳만 비추기', body: '신경 쓰이는 일에서 작은 걸림돌 하나를 골라보세요. 그 부분만 고치고 전후를 비교해 보세요.' },
    next: '작은 신호를 읽는 힘이 어떤 일에서 성과로 이어질까?',
  },
  戊: {
    title: '흔들리는 판의 거점',
    hook: '일이 흔들릴 때, 모두가 돌아올 기준을 세우는 무기.',
    mission: { title: '돌아올 기준 하나 세우기', body: '흐트러지기 쉬운 일 하나를 고르세요. 바쁜 날에도 지킬 최소 기준을 한 줄로 정해보세요.' },
    next: '버티는 힘을 어디에 쓰고, 어떤 기준은 바꿔야 내 일이 풀릴까?',
  },
  己: {
    title: '뒤엉킨 판을 짜는 작업대',
    hook: '사람과 시간, 재료가 흩어져 있을 때 손에 잡히는 순서를 만듭니다.',
    mission: { title: '복잡한 일 세 칸으로 나누기', body: '엉킨 일 하나를 ‘지금 할 일’, ‘도움받을 일’, ‘나중에 할 일’로 나눠 적어보세요.' },
    next: '정리하는 힘을 어떤 일에 써야 관리가 성과로 돌아올까?',
  },
  庚: {
    title: '갈림길을 정리하는 칼날',
    hook: '선택지가 쌓일수록, 남길 것부터 고르는 힘이 드러납니다.',
    mission: { title: '선택지를 한 칸 비우기', body: '미뤄둔 결정 하나에 꼭 필요한 기준을 정해보세요. 그 기준에 맞지 않는 선택지 하나를 지워보세요.' },
    next: '내 결단력은 어떤 역할에서 힘을 쓰고, 어디서 한 번 더 검토해야 할까?',
  },
  辛: {
    title: '한 끗을 잡는 정밀 렌즈',
    hook: '비슷해 보이는 두 가지 사이에서, 완성도를 가르는 차이를 찾아냅니다.',
    mission: { title: '한 끗만 고치기', body: '이미 만든 결과물 하나를 열어보세요. 읽는 사람이 가장 먼저 볼 한 줄만 골라 다듬어보세요.' },
    next: '정밀함이 내 경쟁력이 되는 일과 속도를 우선할 일을 어떻게 구분할까?',
  },
  壬: {
    title: '지도 밖을 읽는 나침반',
    hook: '사람과 정보의 흐름을 잇고, 눈앞에 없던 선택지를 찾습니다.',
    mission: { title: '두 항로를 나란히 놓기', body: '선택지 두 개에 필요한 시간과 도움받을 사람을 적어보세요. 더 쉽게 확인할 수 있는 쪽부터 알아보세요.' },
    next: '넓게 탐색할 때와 한 방향에 자원을 모을 때, 내 원국에는 어떤 차이가 있을까?',
  },
  癸: {
    title: '작은 신호를 줍는 정찰병',
    hook: '흘려듣기 쉬운 말 한마디에서, 아직 드러나지 않은 맥락을 읽습니다.',
    mission: { title: '작은 신호 하나 확인하기', body: '요즘 자꾸 눈에 밟히는 단서 하나를 적고, 그 해석이 맞는지 확인할 질문을 만들어보세요.' },
    next: '내가 읽은 단서를 돈과 일에서 검증 가능한 강점으로 바꾸려면?',
  },
};


const STEMS='甲乙丙丁戊己庚辛壬癸';
const ELS=['목','화','토','금','수'];
const stemEl=s=>ELS[Math.floor(STEMS.indexOf(s)/2)];
const H={子:'癸',丑:'己癸辛',寅:'甲丙戊',卯:'乙',辰:'戊乙癸',巳:'丙戊庚',午:'丁己',未:'己丁乙',申:'庚壬戊',酉:'辛',戌:'戊辛丁',亥:'壬甲'};
const SEASON={寅:'봄',卯:'봄',辰:'늦봄',巳:'여름',午:'여름',未:'늦여름',申:'가을',酉:'가을',戌:'늦가을',亥:'겨울',子:'겨울',丑:'늦겨울'};
const NAMES={甲:'갑목',乙:'을목',丙:'병화',丁:'정화',戊:'무토',己:'기토',庚:'경금',辛:'신금',壬:'임수',癸:'계수'};
const WEAPON={甲:'개척의 창',乙:'연결의 활',丙:'태양의 봉화',丁:'정밀 조준등',戊:'불굴의 성벽',己:'보급 설계도',庚:'결단의 검',辛:'세공의 칼날',壬:'물길의 지휘권',癸:'침투의 나침반'};
const MATERIAL={
甲:['큰 나무는 뿌리를 내릴 땅과 뻗어갈 공간이 중요합니다.','장기적인 목표를 정하고 자원을 모아 하나의 성과를 키우는 방식'],
乙:['풀과 덩굴은 지지대와 환경에 따라 성장 경로가 달라집니다.','관계와 정보를 연결하고 막힌 경로를 우회하는 방식'],
丙:['태양은 주변을 밝히지만 과도한 열은 오히려 자원을 소모합니다.','성과를 공개하고 사람에게 방향과 동기를 전달하는 방식'],
丁:['등불은 연료와 바람의 조건에 따라 지속력이 달라집니다.','작은 차이를 읽어 전문 지식과 표현으로 전환하는 방식'],
戊:['큰 땅은 생명과 자원을 품지만 굳거나 메마르면 순환이 어려워집니다.','기반과 체계를 만들고 책임을 장기간 유지하는 방식'],
己:['밭은 수분과 온도, 경작하는 방식에 따라 생산력이 달라집니다.','흩어진 자원과 일정을 관리해 반복 가능한 성과를 만드는 방식'],
庚:['단단한 금속은 단련과 쓰임에 따라 도구가 됩니다.','기준을 세워 문제를 해결하고 기술이나 구조로 결과를 만드는 방식'],
辛:['정교한 금속은 손질과 세밀한 환경이 가치를 좌우합니다.','품질과 차이를 구별하고 정밀한 결과로 신뢰를 얻는 방식'],
壬:['큰 물은 흐를 통로와 방향을 잡아주는 경계가 필요합니다.','정보와 사람, 시장의 흐름을 연결해 새로운 경로를 만드는 방식'],
癸:['비와 이슬은 적절한 온도와 흡수할 대상이 있어야 쓰임이 생깁니다.','작은 정보와 변화의 신호를 읽어 필요한 곳에 전달하는 방식']};
const GOD={
비견:['독립의 방패','자기 기준과 동료','독립적인 판단과 협업의 균형'],
겁재:['동맹의 깃발','경쟁과 공동 자원','공동 지출과 역할의 경계'],
식신:['생산의 공방','꾸준한 생산과 기술','기술을 반복 가능한 상품이나 서비스로 만드는 일'],
상관:['돌파의 화살','표현과 개선','기존 방식의 개선안을 검증된 결과로 보여주는 일'],
편재:['기회의 교역로','외부 거래와 자원','새 거래처나 수익 경로의 비용과 조건 확인'],
정재:['축적의 금고','정기 수입과 관리','가격, 비용, 수입을 기록하는 일'],
편관:['압박의 전술서','긴장과 도전','어려운 과제의 범위와 책임을 명확히 하는 일'],
정관:['질서의 인장','역할과 책임','계약과 절차, 신뢰를 기반으로 성과를 쌓는 일'],
편인:['특수 전략서','전문 지식과 관찰','차별화된 지식을 실제 결과에 연결하는 일'],
정인:['지원의 보급창','학습과 보호','자격과 학습, 지원 체계를 활용하는 일']};
function god(a,b){if(!STEMS.includes(a)||!STEMS.includes(b)||!a||!b)return '';const d=(ELS.indexOf(stemEl(b))-ELS.indexOf(stemEl(a))+5)%5;return [['비견','겁재'],['식신','상관'],['편재','정재'],['편관','정관'],['편인','정인']][d][STEMS.indexOf(a)%2===STEMS.indexOf(b)%2?0:1];}
const CLASH=[['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']];
const JOIN=[['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']];
const EQUIPMENT = {
  비견: { title: '기준을 맞추는 깃발', body: '같은 목표를 가진 사람과 각자 책임질 구역을 맞추는 데 써보세요.' },
  겁재: { title: '내 몫을 표시하는 말뚝', body: '역할이 겹칠 때 기여와 몫의 경계를 말로 정해두는 데 써보세요.' },
  식신: { title: '차곡차곡 채우는 작업대', body: '작은 결과물을 반복해 쌓을 때 손에 익는 재능으로 읽어요.' },
  상관: { title: '빈틈을 짚는 렌즈', body: '잘 안 돌아가는 방식의 이유를 찾아 다른 방법을 제시할 때 꺼내보세요.' },
  편재: { title: '보급로를 잇는 지도', body: '한정된 시간에 여러 자원과 사람을 연결할 경로부터 살펴보세요.' },
  정재: { title: '잔량까지 적는 장부', body: '이미 가진 시간과 자원을 계산해 오래 유지하는 데 써보세요.' },
  편관: { title: '우선순위를 알리는 신호기', body: '요구가 한꺼번에 몰리면 먼저 대응할 것과 미뤄도 될 것을 가르는 데 써보세요.' },
  정관: { title: '선 긋는 작전표', body: '맡을 수 있는 범위와 지켜야 할 약속을 정리할 때 꺼내보세요.' },
  편인: { title: '다른 각도를 보는 프리즘', body: '막힌 문제를 익숙한 분야 밖의 사례나 관점에서 다시 살펴보세요.' },
  정인: { title: '길을 확인하는 교범', body: '전에 익힌 방법이나 믿을 만한 조언에서 다음 행동의 단서를 찾아보세요.' },
};

const POSITIONS = { day: '일', month: '월', year: '연', hour: '시' };

function buildEquipment({ pillars, timeUnknown, chartSymbols }) {
  if (!chartSymbols?.tenGods || !chartSymbols.hiddenStems) return [];

  const { tenGods, hiddenStems } = chartSymbols;
  const positions = timeUnknown ? ['month', 'year'] : ['month', 'year', 'hour'];
  const visible = [pillars.day?.[0], ...positions.map(position => pillars[position]?.[0])];
  const supportingPosition = positions.find(position => EQUIPMENT[tenGods[pillars[position]?.[0]]]);
  const hiddenCandidates = ['day', ...positions].flatMap(position => {
    const branch = pillars[position]?.[1];
    if (!branch) return [];
    const candidates = hiddenStems[position] || hiddenStems[branch] || [];
    return candidates.map(candidate => {
      const stem = typeof candidate === 'string' ? candidate : candidate.stem;
      return { position, branch, stem, role: tenGods[stem] };
    }).filter(candidate => EQUIPMENT[candidate.role]);
  });
  const hidden = hiddenCandidates.find(candidate => !visible.includes(candidate.stem)) || hiddenCandidates[0];
  const equipment = [];

  if (supportingPosition) {
    const stem = pillars[supportingPosition][0];
    const role = tenGods[stem];
    equipment.push({
      label: '보조 장비',
      ...EQUIPMENT[role],
      source: `${POSITIONS[supportingPosition]}간 ${stem} · ${role}`,
    });
  }
  if (hidden) {
    equipment.push({
      label: '히든 아이템',
      ...EQUIPMENT[hidden.role],
      source: `${POSITIONS[hidden.position]}지 ${hidden.branch} 속 ${hidden.stem} · ${hidden.role}`,
    });
  }

  return equipment;
}

function buildFreeDossier({stem,branch,dayBranch,pillars={},timeUnknown=false,sewoon=[],chartSymbols}){
 const roleFor = target => chartSymbols?.tenGods?.[target] || god(stem, target);
 const hiddenFor = ({k,b}) => chartSymbols?.hiddenStems?.[k]?.map(item => item.stem) || [...H[b]];
 if(!MATERIAL[stem]||!H[branch]||!H[dayBranch])return undefined;
 const keys=timeUnknown?['day','month','year']:['hour','day','month','year'];
 const labels={hour:'시주',day:'일주',month:'월주',year:'년주'};
 const rows=keys.map(k=>({k,s:pillars[k]?.[0],b:pillars[k]?.[1]})).filter(x=>H[x.b]&&STEMS.includes(x.s||'?'));
 const monthMain=H[branch][0], mg=roleFor(monthMain), dg=roleFor(H[dayBranch][0]);
 const roots=rows.filter(x=>hiddenFor(x).some(s=>stemEl(s)===stemEl(stem))).map(x=>labels[x.k]+' '+x.b);
 const revealed=rows.filter(x=>x.k!=='day').map(x=>({s:x.s,g:roleFor(x.s),loc:labels[x.k]}));
 const hidden=rows.flatMap(x=>hiddenFor(x).map(s=>({s,g:roleFor(s),loc:labels[x.k]+' '+x.b})));
 const items=hidden.filter(x=>!rows.some(r=>r.s===x.s)&&x.g).sort((a,b)=>(b.loc.startsWith('월주')?1:0)-(a.loc.startsWith('월주')?1:0));
 const item=items[0]||hidden.find(x=>x.g!=='비견')||hidden[0];
 const pairs=[];for(const [list,label] of [[CLASH,'충'],[JOIN,'육합']])for(const [a,b] of list)if(rows.some(x=>x.b===a)&&rows.some(x=>x.b===b))pairs.push({a,b,label});
 const money= revealed.filter(x=>['정재','편재'].includes(x.g));const moneyHidden=hidden.filter(x=>['정재','편재'].includes(x.g));
 const output=revealed.find(x=>['식신','상관'].includes(x.g))||hidden.find(x=>['식신','상관'].includes(x.g));
 const career=revealed.find(x=>['정관','편관','정인','편인'].includes(x.g))||hidden.find(x=>['정관','편관','정인','편인'].includes(x.g));
 const year=sewoon.find(x=>x.year===2027)||sewoon[0];const yg=year?roleFor(year.ganji[0]):'';
 const yrPairs=year?[...CLASH.map(p=>[p,'충']),...JOIN.map(p=>[p,'육합'])].filter(([p])=>p.includes(year.ganji[1])&&rows.some(x=>x.b===p[1-p.indexOf(year.ganji[1])])).map(([p,l])=>p.join('')+l):[];
 const cards=[
 {label:'01 · 전장의 지형',title:SEASON[branch]+'의 '+NAMES[stem]+', '+GOD[mg][1]+'의 환경',source:'월주 '+pillars.month+' · 월지 본기 '+monthMain+' '+mg,body:MATERIAL[stem][0]+' 월지 '+branch+'의 본기 '+monthMain+'는 나에게 '+mg+'에 해당합니다. 태어난 환경에서는 '+GOD[mg][1]+'이 중요한 해석 단서가 됩니다. '+(roots.length?'같은 오행의 뿌리가 '+roots.join(', ')+'에 있으므로 일간의 기반을 함께 읽어야 합니다.':'확인된 지장간에 일간과 같은 오행의 뿌리가 보이지 않으므로 생조하는 글자와 계절 조건을 별도로 살펴야 합니다.')+' 이 조건만으로 신강·신약이나 용신을 단정할 수는 없습니다.'},
 {label:'02 · 나의 주무기',title:WEAPON[stem],source:'일간 '+stem+' · '+(revealed.map(x=>x.loc+' '+x.s+'('+x.g+')').join(' / ')||'천간'),body:MATERIAL[stem][1]+'이 이 일간의 상징적 강점입니다. '+(revealed.length?'겉에 드러난 '+revealed[0].s+'('+revealed[0].g+')는 '+GOD[revealed[0].g][1]+'이라는 별도의 활용 단서를 제공합니다. ':'')+'하지만 무기의 가치는 강함 자체보다 어떤 환경에서 쓰느냐에 따라 달라집니다.'},
 {label:'03 · 지장간 아이템 발견',title:item?GOD[item.g][0]:'숨은 아이템',source:item?item.loc+' 지장간 '+item.s+' · '+item.g:'지장간',body:item?item.loc+' 속 '+item.s+'는 '+item.g+'입니다. '+GOD[item.g][1]+'의 가능성을 상징하며, 현실에서는 '+GOD[item.g][2]+'을 점검할 만합니다. '+(items.length?'천간에 같은 글자가 드러나지 않아 평소에는 쓰임이 선명하지 않을 수 있습니다. ':'이미 드러난 글자와 연결되는지 함께 살펴야 합니다. ')+'어떤 대운과 세운에서 이 아이템이 실제로 쓰이는지는 별도 분석이 필요합니다.':'출생 정보 확인이 필요합니다.'},
 {label:'04 · 돈과 직업의 단서',title:money.length?'겉으로 드러난 재성':moneyHidden.length?'지장간 속 재성':'다른 경로에서 찾는 재물 구조',source:[...money,...moneyHidden].slice(0,4).map(x=>x.loc+' '+x.s+'('+x.g+')').join(' / ')||'확인된 원국 기준',body:(money.length?'천간에 '+money.map(x=>x.s+' '+x.g).join(', ')+'가 있습니다. 수입과 거래, 자원 관리가 드러난 해석 주제입니다.':moneyHidden.length?'재성은 지장간 '+moneyHidden.map(x=>x.s+'('+x.g+')').filter((x,i,a)=>a.indexOf(x)===i).join(', ')+'에서 확인됩니다. 수익 구조가 겉으로 바로 드러나지 않을 수 있습니다.':'확인된 원국에서 재성 글자가 보이지 않습니다. 이것이 재물복이 없다는 뜻은 아니며 식상이나 운의 흐름 등 다른 수익 경로를 살펴야 합니다.')+(output?' '+output.s+' '+output.g+'의 생산·표현 경로도 함께 읽을 만합니다.':'')+(career?' 직업에서는 '+career.s+' '+career.g+'의 '+GOD[career.g][1]+'을 함께 검토할 수 있습니다.':'')+' 재성이 있다고 반드시 부자가 되거나 특정 직업이 성공한다는 뜻은 아닙니다.'},
 {label:'05 · 관계와 전장의 변수',title:pairs.length?pairs.map(x=>x.a+x.b+x.label).join(' · '):'일지 '+dayBranch+'가 보여주는 관계의 단서',source:'일지 '+dayBranch+' 본기 '+H[dayBranch][0]+' '+dg,body:'일지는 가까운 관계와 생활 기반을 해석하는 자리입니다. 본기 '+H[dayBranch][0]+'('+dg+')는 '+GOD[dg][1]+'이라는 주제를 제시합니다. '+(pairs.length?'원국에서 '+pairs.map(x=>x.a+x.b+x.label).join(', ')+'의 글자 조합이 확인됩니다. 충은 변화나 긴장, 육합은 연결의 가능성을 읽는 단서이지만 이 조합만으로 이별이나 결혼을 단정하지 않습니다.':'확인된 지지에 완성된 육충·육합 쌍은 없습니다. 다른 관계와 운의 변화도 함께 보아야 합니다.')},
 ];
 if(year&&yg)cards.push({label:'06 · 다가오는 세운',title:year.year+'년 '+year.ganji+' · '+yg+'의 등장',source:year.ganji[0]+' '+yg+(yrPairs.length?' / '+yrPairs.join(' · '):''),body:year.ganji[0]+'는 '+NAMES[stem]+'에게 '+yg+'입니다. '+GOD[yg][1]+'을 살펴볼 해석 주제가 생깁니다. '+(yrPairs.length?'세운 지지와 원국 사이 '+yrPairs.join(', ')+'도 확인됩니다. ':'원국과 세운 지지의 뚜렷한 육충·육합은 확인되지 않습니다. ')+'실제 유리함과 실행 시기는 현재 대운 및 원국 전체와 함께 판단해야 합니다.'});
 return {title:NAMES[stem]+' 일간 · '+WEAPON[stem],hook:SEASON[branch]+'에 태어난 '+NAMES[stem]+'. '+GOD[mg][1]+'의 환경에서 '+MATERIAL[stem][1]+'이 주목되는 원국입니다. 당신의 전장에는 '+(item?item.g+'이라는 숨은 활용 단서':'여러 활용 단서')+'도 있습니다.',cards,equipment:buildEquipment({pillars,timeUnknown,chartSymbols}),mission:{title:'나의 무기를 현실에서 점검하기',body:GOD[mg][2]+'과 '+(item?GOD[item.g][2]:'나의 강점')+' 중 지금 상황에 맞는 하나를 선택해 점검해 보세요.'},next:{title:'내 무기는 언제 가장 강해질까?',body:'무료 정찰에서 확인한 '+(item?item.s+' '+item.g+' 아이템':'원국의 단서')+'의 발동 조건, 돈이 되는 방향, '+(year?year.year+'년':'앞으로의')+' 운을 활용할 구체적인 전략을 1,000원 원국 리포트에서 이어서 확인하세요.'}};
}
module.exports={buildFreeDossier};
