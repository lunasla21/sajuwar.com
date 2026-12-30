// Free tasting report. Only the computed natal chart, one item and one solar year
// are exposed. Exact locations and matches are calculated here, never invented by AI.
const S='甲乙丙丁戊己庚辛壬癸', B='子丑寅卯辰巳午未申酉戌亥';
const EL=['목','화','토','금','수'];
const stemEl=s=>EL[Math.floor(S.indexOf(s)/2)];
const SK={甲:'갑목',乙:'을목',丙:'병화',丁:'정화',戊:'무토',己:'기토',庚:'경금',辛:'신금',壬:'임수',癸:'계수'};
const P={year:'년지',month:'월지',day:'일지',hour:'시지'};
const TOP={비견:['자기 기준','독자 프로젝트나 역할','내 이름으로 끝낼 수 있는 일을 하나 정하기'],겁재:['동료와 경쟁','협업·역할 분담','협업의 역할과 보상 기준을 먼저 정하기'],식신:['기술과 생산','교육·제작·기술 서비스','잘하는 일을 반복할 수 있는 결과물 하나로 만들기'],상관:['표현과 개선','기획·콘텐츠·문제 해결','기존 방식 하나를 개선해 실제 전후 결과로 보여주기'],편재:['외부 시장과 기회','영업·유통·거래 확대','새 시장에 작은 규모로 제안하고 반응과 비용을 확인하기'],정재:['구체적 성과와 축적','수입 관리·계약·정산','실제 수입과 비용을 정리하고 반복 가능한 수익 구조 만들기'],편관:['큰 책임과 도전','프로젝트 책임·새로운 난도','도전하고 싶은 과제의 요구 조건과 감당할 범위를 확인하기'],정관:['공식적인 역할과 책임','자격·조직·계약','맡고 싶은 역할의 자격과 필요한 절차를 확인하기'],편인:['특수 지식과 관찰력','연구·전문 기술·새 방법','기존 경험과 새로운 전문 지식을 하나의 실험으로 연결하기'],정인:['학습과 기반','교육·지원·전문성','앞으로 쓸 지식과 도움을 구체적인 작업에 연결하기']};
const FEATURE={甲:'뿌리와 성장 방향',乙:'환경을 연결하는 유연함',丙:'에너지를 밖으로 드러내는 힘',丁:'한곳을 집중해 밝히는 힘',戊:'기반을 조성하는 힘',己:'자원을 길러내는 힘',庚:'정리하고 결단하는 힘',辛:'차이를 발견하고 다듬는 힘',壬:'흐름을 넓히고 연결하는 힘',癸:'스며들어 변화의 단서를 읽는 힘'};
const SEASON={寅:'초봄, 추위가 남아 있는 성장의 시기',卯:'봄, 목의 성장력이 왕성한 시기',辰:'늦봄, 목에서 여름으로 넘어가는 습한 토의 시기',巳:'초여름, 화기가 커지는 시기',午:'한여름, 화가 강한 시기',未:'늦여름, 남은 열과 토의 시기',申:'초가을, 금이 힘을 얻고 열기가 물러나는 시기',酉:'가을, 금의 수렴과 결실이 두드러지는 시기',戌:'늦가을, 건조한 토와 금의 여운이 남는 시기',亥:'초겨울, 수가 움직이고 냉기가 시작되는 시기',子:'한겨울, 수와 냉기가 짙은 시기',丑:'늦겨울, 찬 토 안에 기운을 품는 시기'};
const PAIRS=[['子','午','충'],['丑','未','충'],['寅','申','충'],['卯','酉','충'],['辰','戌','충'],['巳','亥','충'],['子','丑','육합'],['寅','亥','육합'],['卯','戌','육합'],['辰','酉','육합'],['巳','申','육합'],['午','未','육합']];
const valid=x=>typeof x==='string'&&x.length===2&&S.includes(x[0])&&B.includes(x[1]);
const roleGroup=g=>g?.includes('재')&&g!=='겁재'?'wealth':g==='식신'||g==='상관'?'output':g==='편관'||g==='정관'?'authority':g==='편인'||g==='정인'?'support':'self';
function relation(a,b){if(a===b)return '반복';return PAIRS.find(([x,y])=>(a===x&&b===y)||(a===y&&b===x))?.[2]||'';}
const BRIDGE={
 self:{self:'자기 기준과 함께 움직일 사람의 균형을 잡는 일이 중요합니다.',output:'혼자 키운 실력을 직접 만들어 보여줄 때 자기 기준이 결과물로 드러납니다.',wealth:'독립적인 판단을 실질적인 거래와 수입으로 연결하려면 공동 자원과 자기 몫의 구분이 중요합니다.',authority:'스스로 정한 기준과 조직에서 주어진 책임을 조율해야 능력이 오래 쓰입니다.',support:'자기 방식만 고집하기보다 부족한 기술을 배우고 도움을 받아들일 때 활동 범위가 넓어질 수 있습니다.'},
 output:{self:'기술을 쓰는 과정에서 자기 기준과 협업의 역할을 명확히 해야 완성도를 지킬 수 있습니다.',output:'하나의 분야에서 꾸준히 만들고, 기존 결과를 더 나은 방식으로 고치는 과정에 주목합니다.',wealth:'기술이나 콘텐츠가 실제 시장의 수요를 만나면서 성과로 이어지는 식상생재의 경로를 읽을 수 있습니다.',authority:'표현하거나 개선하고 싶은 요구와 역할·규칙이 부딪칠 수 있어 결과의 전문성과 절차를 함께 챙기는 전략이 좋습니다.',support:'만들고 표현하는 과정과 배움 사이의 균형이 중요합니다. 배운 것 가운데 실제 결과에 쓸 것을 선별해 보세요.'},
 wealth:{self:'시장이나 거래의 기회가 생겨도 본인의 몫과 공동 지출을 먼저 구분하는 것이 중요합니다.',output:'시장 반응만 좇기보다 어떤 상품과 서비스를 꾸준히 만들어 낼지 정하는 것이 수익을 지탱하는 기반입니다.',wealth:'외부 기회와 현실적인 수입은 구별해야 합니다. 새 거래를 열되 비용과 반복 수익을 살피는 전략입니다.',authority:'거래와 성과가 공식 역할이나 계약과 연결되는 재생관의 경로를 살필 수 있습니다.',support:'수입을 쫓는 방향과 배우고 준비하는 방향이 엇갈릴 수 있습니다. 자원과 공부를 어디에 투자해야 할지 구분해 보는 게 좋습니다.'},
 authority:{self:'책임을 피하기보다 내가 감당할 수 있는 범위를 정해야 자신의 능력을 온전히 사용할 수 있습니다.',output:'요구받는 역할과 자기 표현이 어긋날 때도 개선한 결과를 근거로 보여준다면 문제 해결의 길을 찾을 수 있습니다.',wealth:'맡은 책임이 실제 성과와 이어지도록 역할, 계약, 보상의 기준을 분명히 하는 것이 중요합니다.',authority:'공식적인 역할과 큰 과제가 겹치면 책임의 범위가 넓어질 수 있습니다. 원하는 역할과 무리한 부담을 가려보세요.',support:'어려운 역할을 맡는 과정에서 지식과 능력을 쌓는 관인상생의 경로를 살필 수 있습니다.'},
 support:{self:'배운 지식을 자기 판단 기준으로 소화할 때 외부 도움에만 의존하지 않고 독립적으로 움직일 수 있습니다.',output:'배운 내용을 실제 기술이나 작품으로 완성하는 것에 주목합니다. 지식의 양보다 쓰임이 중요해지는 구조입니다.',wealth:'배우고 쌓은 기반을 시장의 수요와 연결하는 과정이 필요합니다. 학습에 쓴 시간과 결과의 현실적인 쓰임을 함께 보세요.',authority:'전문성과 학습을 책임 있는 역할에 적용할 때 어떤 환경에서 실력을 인정받을 수 있는지 살펴볼 만합니다.',support:'전문 지식과 꾸준한 학습은 보급선입니다. 학습에만 머물지 말고 어떤 현장에서 써먹을지를 정해 보세요.'}
};
const THEMES={output:'실력을 결과물로 만드는',wealth:'자원을 현실 성과로 바꾸는',authority:'책임을 성장의 기회로 쓰는',support:'배운 것을 실력으로 바꾸는',self:'자기 기준을 지켜 나가는'};
const ITEMS={비견:'독립의 방패',겁재:'동맹의 깃발',식신:'생산의 공방',상관:'돌파의 화살',편재:'기회의 교역로',정재:'축적의 금고',편관:'도전의 전술서',정관:'질서의 인장',편인:'특수 전략서',정인:'지식의 보급창'};
function roleLink(a,b){return BRIDGE[roleGroup(a)][roleGroup(b)];}
function buildFreeBattleStory({pillars,timeUnknown=false,cycle=null,annual,hiddenStems,getTenGod}){
  if(!valid(pillars?.day)||!valid(pillars?.month)||!valid(annual?.ganji)||!Number.isInteger(annual.year))return null;
  const rows=(timeUnknown?['year','month','day']:['year','month','day','hour']).filter(k=>valid(pillars[k])).map(k=>({k,s:pillars[k][0],b:pillars[k][1]}));
  const ds=pillars.day[0], db=pillars.day[1], mb=pillars.month[1], ms=pillars.month[0];
  const role=s=>getTenGod(ds,s);
  const hidden=b=>hiddenStems[b]||[];
  const hiddenItems=rows.flatMap(r=>hidden(r.b).map(s=>({s,g:role(s),b:r.b,k:r.k,exposed:rows.some(x=>x.s===s)}))).filter(x=>TOP[x.g]);
  const candidate=hiddenItems.filter(x=>!x.exposed);
  const a=annual.ganji, c=!timeUnknown&&valid(cycle?.ganji)?cycle.ganji:null;
  const match=(ganji,item)=>!ganji?'':ganji[0]===item.s?'천간':hidden(ganji[1]).includes(item.s)?'지장간':'';
  const candidates=(candidate.length?candidate:hiddenItems).filter(x=>x.g!=='비견'||!(candidate.length?candidate:hiddenItems).some(y=>y.g!=='비견'));
  const rank=x=>(match(a,x)==='천간'?12:match(a,x)==='지장간'?7:0)+(match(c,x)==='천간'?5:match(c,x)==='지장간'?3:0)+(relation(a[1],x.b)?2:0)+(x.k==='month'?2:x.k==='day'?1:0);
  const item=[...candidates].sort((a,b)=>rank(b)-rank(a))[0];
  if(!item)return null;
  const it=TOP[item.g], mp=hidden(mb)[0], mg=role(mp), mrole=role(ms);
  if(!TOP[mg]||!TOP[mrole])return null;
  const roots=rows.filter(x=>hidden(x.b).some(s=>stemEl(s)===stemEl(ds))).map(x=>P[x.k]+' '+x.b);
  const season=SEASON[mb];
  const place=P[item.k]+' '+item.b;
  const itemSource=place+' 속 '+item.s+' '+item.g;
  const mroot=roots.length?'일간과 같은 오행이 '+roots.join('·')+'의 지장간에 있어, 겉글자 개수와 별개로 버틸 뿌리를 읽을 수 있습니다.':'확인된 지장간에 같은 오행의 뿌리는 없어, 계절과 일간을 돕는 기운을 먼저 살펴야 합니다.';
  const stageTitle=roleGroup(mrole)==='output'&&roleGroup(mg)==='wealth'?'실력으로 시장의 문을 여는 전장':THEMES[roleGroup(mrole)]+' 전장';
  const stageBody=SK[ds]+'의 전장은 '+season+'부터 시작됩니다. 월간은 '+ms+'('+mrole+'), 월지 '+mb+'의 본기는 '+mp+'('+mg+')입니다. '+mroot+' '+roleLink(mrole,mg);
  const itemTitle=ITEMS[item.g]+' · '+item.g+' 아이템';
  const itemBody='이번에 주목할 아이템은 '+itemSource+'입니다. 이 아이템의 쓰임은 '+it[0]+'입니다. '+(item.exposed?'같은 글자가 천간에도 드러나 있는 자원입니다.':'같은 글자가 천간에 직접 드러나지 않아, 상황과 운이 맞을 때 그 쓰임을 찾아볼 수 있습니다.')+' 월간 '+ms+'('+mrole+')의 역할과 함께 읽어봅니다. '+roleLink(mrole,item.g)+' 실제 활용의 단서는 '+it[1]+'입니다.';
  const cm=match(c,item), am=match(a,item), ar=relation(a[1],item.b);
  const ctext=c?(cycle.startYear===annual.year?'해당 해는 '+c+' 대운으로 넘어가는 연도에 해당해 정확한 교체 시점을 구분해야 합니다. ':'해당 연도의 장기 환경은 '+c+' 대운입니다. ')+(cm==='천간'?'대운 천간에도 '+item.s+'('+item.g+')가 나타나는 점이 장기적인 작동 단서입니다. ':cm==='지장간'?'대운 지지 '+c[1]+'의 지장간에서도 '+item.s+'('+item.g+')를 확인할 수 있습니다. ':c[0]+'('+role(c[0])+')의 주제인 '+TOP[role(c[0])][0]+'과 함께 읽습니다. '):'출생시간 또는 대운 범위가 불확실해 대운 스위치는 확정하지 않고 확인된 세운만 읽습니다. ';
  const ytext=am==='천간'?annual.year+'년 세운 천간에서 '+item.s+'('+item.g+')를 만납니다. 원국에 품고 있던 아이템과 같은 글자가 밖으로 드러나는 것이 핵심 단서입니다. ':am==='지장간'?'세운 지지 '+a[1]+'의 지장간에서도 '+item.s+'('+item.g+')를 확인할 수 있어 같은 자원이 연운에 반복됩니다. ':annual.year+'년 '+a+'의 천간은 '+a[0]+'('+role(a[0])+')입니다. 선택한 아이템과 같은 글자가 세운에 직접 나타나지 않아 이미 발동했다고 단정하지 않습니다. ';
  const rtext=ar==='충'?'세운 '+a[1]+' ↔ '+place+'의 충으로 익숙한 활동 방식이나 환경의 변화도 검토할 단서가 생깁니다. ':ar==='육합'?'세운 '+a[1]+' ↔ '+place+'의 육합 관계에서도 연결 조건을 살펴볼 수 있습니다. ':ar==='반복'?place+'의 글자가 세운 지지에 반복되는 점도 눈여겨봅니다. ':'';
  const cards=[
    {stage:'terrain',label:'01 · 타고난 전장',title:stageTitle,source:pillars.day+' 일주 · 월주 '+pillars.month+' · '+ms+' '+mrole+' / '+mp+' '+mg,body:stageBody},
    {stage:'item',label:'02 · 숨은 아이템',title:itemTitle,source:itemSource,body:itemBody},
    {stage:'timing',label:'03 · 운의 스위치와 타이밍',title:annual.year+'년 '+a+' · '+(am?'아이템이 다시 눈에 띄는 해':'아이템을 준비하는 전략'),source:(c?c+' 대운(연도 기준) · ':'대운 미확정 · ')+annual.year+'년 '+a+' · '+itemSource,body:ctext+ytext+rtext+'현실에서는 '+it[2]+' 같은 작은 실행부터 시도해 보세요. 운의 조건은 기회에 대한 해석이지 결과의 보장은 아닙니다.'}
  ];
  return {title:SK[ds]+'의 전장 · '+ITEMS[item.g],hook:'기본 무기는 '+FEATURE[ds]+'입니다. 하지만 태어난 계절에서 만나는 세력과 그 안에 품은 재능은 사람마다 다릅니다. '+place+' 안에서 발견한 '+item.s+'('+item.g+') 아이템을 어떤 타이밍에 써볼 수 있을까요?',cards,mission:{title:'아이템을 행동으로 바꾸기',body:'오늘의 첫 행동: '+it[2]+'. 실제로 이미 경험한 일이나 지금 준비 중인 일과 대조해 보세요.'},next:{title:'내 원국에는 또 어떤 아이템이 숨어 있을까?',body:'이번은 한 가지 아이템과 한 해의 맛보기입니다. 원국 전체의 지장간과 대운의 변화, 재물·직업·관계의 구체적인 전략은 심층 원국 리포트에서 이어서 확인하세요.'}};
}
function appendConsultationScenes(base,raw){
  // AI can add a short illustrative scene, not rewrite verified statements, invent
  // identities, dates, chart characters or actual events. Reject the whole add-on
  // if its format is invalid; the deterministic report remains complete.
  if(!Array.isArray(raw?.scenes)||raw.scenes.length!==base.cards.length)return null;
  const forbidden=/[\p{Script=Han}\d]|무조건|반드시|확실히|틀림없이|보장|대박|가난|사망|질병|이혼|결혼할|부자가|당신은 과거|이미 겪었|실제로 겪었|수익.*확정|투자.*추천/iu;
  if(!raw.scenes.every(s=>typeof s==='string'&&s.trim().length>=20&&s.trim().length<=100&&!forbidden.test(s)&&!/[<>]/.test(s)))return null;
  return {...base,cards:base.cards.map((card,i)=>({...card,body:card.body+'\n\n'+raw.scenes[i].trim()}))};
}
module.exports={buildFreeBattleStory,appendConsultationScenes};

// Bring back the original judgment order, not full private historical reports.
function boundedFreeReasoningContext(sections={},guidance={}){
  const clip=(value,n)=>String(value||'').trim().slice(0,n);
  const selectRule=r=>({if:r.if,then:r.then,because:r.because,safety:r.safety,priority:r.priority});
  const jj=Array.isArray(sections.jjussam_method)?sections.jjussam_method:[];
  const ids=new Set(jj.map(r=>r.rule_id));
  const master=(Array.isArray(sections.master_rules)?sections.master_rules:[]).filter(r=>!ids.has(r.rule_id));
  const priorities=(Array.isArray(sections.decision_priority)?sections.decision_priority:[]).map(r=>({conflict:r.conflict_type,priority:r.priority,reason:r.reason,exception:r.exception,override:r.override_condition}));
  // No raw case records, names, file names, rule IDs, review comments or full timeline.
  const blocks=[
    ['비공개 저자 관법 (판단 순서)',clip(guidance.master,1800)],
    ['쭈쌤 방식 핵심 규칙',clip(JSON.stringify(jj.slice(0,6).map(selectRule)),1650)],
    ['선택한 일반 명리 규칙',clip(JSON.stringify(master.slice(0,6).map(selectRule)),1650)],
    ['해석이 충돌할 때의 판단 우선순위',clip(JSON.stringify(priorities.slice(0,5)),1300)],
    ['선택 사례의 상담 및 행동 전략',clip(sections.consultation_strategy,400)+'\n'+clip(sections.action_strategy,300)],
    ['선택 사례의 문체 참고 (인물/사건/문장을 복사하지 말 것)',clip(sections.language_style,400)],
    ['재구성 풀이 기준',clip(guidance.reconstructed,500)],
    ['비공개 보조 기준',clip(guidance.private,500)]
  ];
  return blocks.filter(([,value])=>value.trim()&&value!=='[]').map(([label,value])=>'['+label+']\n'+value).join('\n\n');
}
function applyFreeReasoningInsights(base,raw,internalContext=''){
  if(!Array.isArray(raw?.insights)||raw.insights.length!==base.cards.length)return null;
  const themes=['비견','겁재','식신','상관','편재','정재','편관','정관','편인','정인'];
  const forbidden=/[\p{Script=Han}\d]|무조건|반드시|확실히|틀림없이|보장|대박|가난|사망|질병|이혼|결혼할|부자가|당신은 과거|실제로 겪었|이미 겪었|수익.*확정|투자.*추천|자료집|데이터셋|비공개|내부\s*(규칙|지침|자료)|현명역학원|명령어|시스템 프롬프트/iu;
  const seen=new Set();
  for(let i=0;i<base.cards.length;i++){
    const card=base.cards[i],v=raw.insights[i];
    if(!v||v.basis!==card.source||typeof v.paragraph!=='string')return null;
    const p=v.paragraph.trim();
    if(p.length<45||p.length>180||forbidden.test(p)||/[<>]/.test(p)||seen.has(p)||!/(때문|그래서|조건|연결|전환|활용|뒷받침|맞물|이어|따라|만나|반대로|오히려|다면|라면)/u.test(p))return null;
    if(themes.some(g=>p.includes(g)&&!((card.source+' '+card.body).includes(g))))return null;
    if(base.cards.some(c=>c.source.includes('대운 미확정'))&&/시주|대운/.test(p))return null;
    if(card.body.includes(p))return null;
    const clean=x=>String(x).replace(/\s+/g,'');
    const cp=clean(p),ci=clean(internalContext);
    for(let j=0;j<=cp.length-24;j++)if(ci.includes(cp.slice(j,j+24)))return null;
    seen.add(p);
  }
  return {...base,cards:base.cards.map((card,i)=>({...card,body:card.body+'\n\n'+raw.insights[i].paragraph.trim()}))};
}
module.exports.boundedFreeReasoningContext=boundedFreeReasoningContext;
module.exports.applyFreeReasoningInsights=applyFreeReasoningInsights;
