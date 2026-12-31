// Exact chart facts are emitted by the server. The model can only interpret fixed fact slots.
'use strict';
const STEMS='甲乙丙丁戊己庚辛壬癸',BRANCHES='子丑寅卯辰巳午未申酉戌亥';
const KEYS=['year','month','day','hour'],NAMES={year:'연주',month:'월주',day:'일주',hour:'시주'};
const ELEMENTS=['목','화','토','금','수'],BRANCH_EL='수토목목토화화토금금토수';
const SEASON='겨울 겨울 봄 봄 봄 여름 여름 여름 가을 가을 가을 겨울'.split(' ');
const PAIRS={육합:['子丑','寅亥','卯戌','辰酉','巳申','午未'],충:['子午','丑未','寅申','卯酉','辰戌','巳亥'],해:['子未','丑午','寅巳','卯辰','申亥','酉戌'],파:['子酉','卯午','辰丑','未戌','寅亥','巳申']};
const STEM_COMB=['甲己','乙庚','丙辛','丁壬','戊癸'];
const GODS=['비견','겁재','식신','상관','편재','정재','편관','정관','편인','정인'];
const stemEl=s=>ELEMENTS[Math.floor(STEMS.indexOf(s)/2)];
const pair=(list,a,b)=>list.includes(a+b)||list.includes(b+a);
function direction(a,b,aLabel,bLabel){
 const x=Math.floor(STEMS.indexOf(a)/2),y=Math.floor(STEMS.indexOf(b)/2);
 if(x===y)return aLabel+' '+a+'와 '+bLabel+' '+b+'는 같은 오행('+ELEMENTS[x]+')';
 if((x+1)%5===y)return aLabel+' '+a+'('+ELEMENTS[x]+')이 '+bLabel+' '+b+'('+ELEMENTS[y]+')을 생함';
 if((y+1)%5===x)return bLabel+' '+b+'('+ELEMENTS[y]+')이 '+aLabel+' '+a+'('+ELEMENTS[x]+')을 생함';
 if((x+2)%5===y)return aLabel+' '+a+'('+ELEMENTS[x]+')이 '+bLabel+' '+b+'('+ELEMENTS[y]+')을 극함';
 return bLabel+' '+b+'('+ELEMENTS[y]+')이 '+aLabel+' '+a+'('+ELEMENTS[x]+')을 극함';
}
function buildFacts({year,pillars,daewoon,timeUnknown,hiddenStems,getTenGod,annualGanji}){
 if(!Number.isInteger(year)||year<1900||year>2099||typeof getTenGod!=='function')throw Error('확정 명식 자료 없음');
 const expected=STEMS[(year-4)%10]+BRANCHES[(year-4)%12];
 if(annualGanji!==expected)throw Error('확정 세운 불일치');
 const natal=KEYS.filter(k=>k!=='hour'||!timeUnknown).map(k=>{
  const g=pillars?.[k];if(typeof g!=='string'||g.length!==2||!STEMS.includes(g[0])||!BRANCHES.includes(g[1]))throw Error('확정 원국 간지 누락');
  return {k,g,label:NAMES[k],stem:g[0],branch:g[1]};
 });
 const day=pillars.day[0],ms=pillars.month[1],fact=[],god=s=>{
  const v=getTenGod(day,s);if(!GODS.includes(v))throw Error('확정 십성 계산 오류');return v;
 };
 const add=(id,label,tags=[])=>{if(fact.some(f=>f.id===id))throw Error('근거 ID 중복');const f={id,label,tags};fact.push(f);return f;};
 const hidden=b=>{const v=hiddenStems?.[b];if(!Array.isArray(v)||!v.length||v.some(s=>!STEMS.includes(s)))throw Error('지장간 자료 누락');return v;};
 const hiddenDescription=b=>hidden(b).map(s=>s+'('+god(s)+')').join('·');
 const season=SEASON[BRANCHES.indexOf(ms)];
 add('season','출생 월주 '+pillars.month+' · 월지 '+ms+' · '+season+' 계절. 월령은 실제 월지 기준.',['season','natal','character','balance']);
 add('day','일간 '+day+'('+stemEl(day)+') · 일주 '+pillars.day+' · 일지 '+pillars.day[1]+'.',['natal','character','relationship','balance']);
 const raw=Object.fromEntries(ELEMENTS.map(e=>[e,0]));
 for(const p of natal){raw[stemEl(p.stem)]++;raw[BRANCH_EL[BRANCHES.indexOf(p.branch)]]++;}
 add('elements','표면 오행 개수('+natal.length*2+'글자): '+ELEMENTS.map(e=>e+' '+raw[e]).join(' · ')+'. 계절·통근·투간·조후는 별도 판단.',['balance','natal','character']);
 for(const p of natal){
  add('pillar-'+p.k,p.label+' '+p.g+' · 천간 '+p.stem+'('+god(p.stem)+') · 지지 '+p.branch+' · 지장간 '+hiddenDescription(p.branch)+'.',['natal',p.k,'hidden',god(p.stem)]);
  for(const h of hidden(p.branch)){
   const visible=natal.filter(q=>q.stem===h).map(q=>q.label+' 천간');
   add('item-'+p.k+'-'+h,p.label+' '+p.branch+' 지장간 '+h+'('+god(h)+') · '+(visible.length?'같은 글자 원국 표면에 확인: '+visible.join(', '):'같은 글자 원국 표면에 없음')+'.',['hidden',god(h),p.k, ...(h===day?['root']:[])]);
  }
  if(p.k!=='day')add('direction-'+p.k,direction(day,p.stem,'일간',p.label+' 천간')+'.',['balance','character','natal',god(p.stem)]);
 }
 const roots=natal.filter(p=>hidden(p.branch).includes(day)).map(p=>p.label+' '+p.branch);
 add('root','일간 '+day+'와 같은 글자의 원국 지장간 위치: '+(roots.length?roots.join('·'):'확인되지 않음')+'. 이것만으로 강약 확정 불가.',['root','balance','character','natal']);
 add('annual',year+'년 '+annualGanji+' 세운 · 천간 '+annualGanji[0]+'('+god(annualGanji[0])+') · 지지 '+annualGanji[1]+' · 지장간 '+hiddenDescription(annualGanji[1])+'.',['annual','timing',god(annualGanji[0])]);
 add('annual-direction',direction(day,annualGanji[0],'일간','세운 천간')+'.',['annual','timing','balance',god(annualGanji[0])]);
 function branchPairs(a,b,id,tag){
  if(a.branch===b.branch)add(id+'-repeat',a.label+' 지지 '+a.branch+'와 '+b.label+' 지지 '+b.branch+' 반복.',['relation',tag]);
  for(const [kind,patterns] of Object.entries(PAIRS))if(pair(patterns,a.branch,b.branch))add(id+'-'+kind,a.label+' 지지 '+a.branch+'와 '+b.label+' 지지 '+b.branch+' '+kind+' 관계.',['relation',tag]);
  if(pair(STEM_COMB,a.stem,b.stem))add(id+'-stem',a.label+' 천간 '+a.stem+'와 '+b.label+' 천간 '+b.stem+' 천간합 관계. 합화 성립은 별도 판단.',['relation',tag]);
 }
 for(let i=0;i<natal.length;i++)for(let j=i+1;j<natal.length;j++)branchPairs(natal[i],natal[j],'natal-'+natal[i].k+'-'+natal[j].k,'natal');
 const annual={label:'세운',stem:annualGanji[0],branch:annualGanji[1]};
 for(const p of natal)branchPairs(p,annual,'annual-'+p.k,'annual');
 const cycles=timeUnknown?[]:(daewoon?.list||[]).filter(c=>Number.isInteger(c.startYear)&&Number.isInteger(c.endYear)&&c.startYear<=year&&c.endYear>=year&&typeof c.ganji==='string'&&c.ganji.length===2&&STEMS.includes(c.ganji[0])&&BRANCHES.includes(c.ganji[1]));
 add('cycle',timeUnknown?'출생시간 미상: 시주와 대운 판단 제외.':cycles.length?'대상 연도 대운 계산 후보: '+cycles.map(c=>c.ganji+'('+c.startYear+'~'+c.endYear+'년, 천간 '+god(c.ganji[0])+')').join(' / ')+' · 정확한 교운일은 미확정.':'대상 연도 대운 후보 확인 불가.',['cycle','timing']);
 const definite=cycles.length===1&&cycles[0].startYear!==year?cycles[0]:null;
 if(definite){
  const cy={label:'대운',stem:definite.ganji[0],branch:definite.ganji[1]};
  add('cycle-direction',direction(day,cy.stem,'일간','대운 천간')+'.',['cycle','balance','timing',god(cy.stem)]);
  for(const p of natal)branchPairs(p,cy,'cycle-'+p.k,'cycle');
  branchPairs(cy,annual,'cycle-annual','timing');
 }
 // The mere presence of a matching stem is not proof of activation or a real-world event.
 const annualSet=new Set([annual.stem,...hidden(annual.branch)]),cycleSet=definite?new Set([definite.ganji[0],...hidden(definite.ganji[1])]):new Set();
 for(const p of natal)for(const stem of hidden(p.branch)){
  const a=annualSet.has(stem),c=cycleSet.has(stem);
  if(a||c)add('match-'+p.k+'-'+stem,p.label+' '+p.branch+' 지장간 '+stem+'('+god(stem)+') · '+[a?'해당 세운 천간 또는 지장간에서 같은 글자 확인':null,c?'대상 대운 천간 또는 지장간에서 같은 글자 확인':null].filter(Boolean).join(' · ')+'. 실제 발휘 여부는 상황과 조건에 따라 별도 판단.',['match','hidden','timing',god(stem)]);
 }
 const visibleGods=[...new Set(natal.filter(p=>p.k!=='day').map(p=>god(p.stem)))],insideGods=[...new Set(natal.flatMap(p=>hidden(p.branch).map(god)))];
 for(const [id,g] of Object.entries({wealth:['편재','정재'],work:['편관','정관'],expression:['식신','상관'],support:['편인','정인'],peers:['비견','겁재']})){
  const v=g.filter(x=>visibleGods.includes(x)),h=g.filter(x=>insideGods.includes(x));
  add('domain-'+id,'원국 '+g.join('·')+' 확인: 일간 자신을 제외한 표면 천간 '+(v.join('·')||'없음')+', 지장간 '+(h.join('·')||'없음')+'. 유무만으로 현실 결과를 단정하지 않음.',['domain',id,...g]);
 }
 return fact;
}
// A fixed topic-specific selection order; no model-selected chart facts.
const PLANS=[
 ['annual','timing','season','match','cycle','natal'],
 ['season','root','natal','balance','relation','hidden'],
 ['day','character','root','season','expression','natal'],
 ['elements','balance','root','season','annual','relation'],
 ['match','hidden','hidden','hidden','cycle','annual'],
 ['cycle','timing','match','cycle','annual','relation'],
 ['annual','annual','timing','match','cycle','relation'],
 ['wealth','wealth','편재','정재','match','annual'],
 ['work','expression','support','match','annual','cycle'],
 ['day','relationship','relation','work','peers','annual'],
 ['season','balance','root','annual','cycle','natal'],
 ['match','timing','support','expression','wealth','work'],
 ['annual','cycle','match','wealth','work','relationship']
];
const FOCUSES=['해당 판단의 핵심 의미','현실에서 나타날 수 있는 상황','기회를 살리는 전제 조건','막히기 쉬운 지점과 대안','구체적으로 점검하고 조절할 방법','실천 우선순위와 완료 기준'];
function planChapter(facts,n){
 const tags=PLANS[n-1];if(!tags)throw Error('장 정보 불일치');
 const used=new Set();
 return tags.map((tag,i)=>{
  const chosen=facts.find(f=>!used.has(f.id)&&f.id===tag)||facts.find(f=>!used.has(f.id)&&f.tags.includes(tag))||facts.find(f=>!used.has(f.id)&&['season','natal','annual','timing'].some(t=>f.tags.includes(t)));
  if(!chosen)throw Error('장별 근거 부족');
  used.add(chosen.id);return {slot:'B'+String(i+1).padStart(2,'0'),fact:chosen.id,label:chosen.label,focus:FOCUSES[i]};
 });
}
// No exact chart claims in generated prose, even if written in Hangul. Technical anchors
// are displayed next to each interpretation by the server instead.
const TECH=/\p{Script=Han}|\b(?:19|20)\d{2}\b|(?<![가-힣])(?:[갑을병정무기경신임계][자축인묘진사오미신유술해])(?:\s*(?:년|월|일|시|대운|세운|일주|월주|천간)|\s+지지)(?=$|[^가-힣]|(?:은|는|이|가|을|를|의|에|과|와|로|부터|까지|에서)(?:$|[^가-힣]))|(?<![가-힣])(?:갑목|을목|병화|정화|무토|기토|경금|신금|임수|계수)(?:은|는|이|가|을|를|의|\s)|(?:[자축인묘진사오미신유술해])월(?:에|의|은|는|\s)|오행|(?:[목화토금수])\s*(?:기운|오행|의\s*기운)|비견|겁재|식신|상관(?!없|이\s*없)|편재|정재|편관|정관|편인|정인|십성|천간|(?<![가-힣])지지(?!하|받|자|율)|월령|월간(?!\s*(?:목표|계획|예산|기록|검토|정산|평가|일정|수입|지출))|월지|일간|(?<![가-힣])일지|(?:원국|연주|월주|일주|시주)(?:의)?\s*(?:지지|일지)|(?:원국|연주|년주)(?:의)?\s*연간|(?<![가-힣0-9])년간|연지|년지|시간\s*(?:의\s*)?지장간|시지|지장간|육합|삼합|방합|반합|합화|합충|(?:^|[\s,])(?:육합|충|해|파)\s*관계|형파|생극|상극|상생|\b[목화토금수]\s*(?:생|극)\s*[목화토금수]|통근|투간|교운일|(?:을|를)\s*(?:극하|생하|생조하)|(?:에\s*의해|에게)\s*극을/u;
const BAD=/(?:무조건|확정적으로|반드시)\s*(?:성공|부자|돈을 벌|합격|결혼한다|이혼한다|발병한다|대박)|맞아요|그렇죠|내부\s*(?:자료|문서|출처)|(?:암|질환|질병)\s*(?:이|을|에)?\s*(?:발병|걸린|발생할)|약물\s*복용|투자\s*매수|\b(?:B|S|W)\d{2}\b/u;
const len=s=>s.replace(/\s/g,'').length;
function proseIssue(s,{min=30,max=900}={}){
 if(typeof s!=='string'||len(s.trim())<min||s.length>max)return '설명 분량 미달 또는 초과';
 if(TECH.test(s)||BAD.test(s))return '확정 근거 재작성 또는 금지 표현';
 if(/^[\s]*(?:#{1,6}\s*)?\d{1,2}[.)、]/m.test(s)||/[<>\r\n]/.test(s))return '번호·마크업 금지';
 return '';
}
const FIELDS={interpretation:100,condition:55,action:70,caution:45};
function contract(plan){
 const blk={type:'object',additionalProperties:false,required:Object.keys(FIELDS),properties:Object.fromEntries(Object.keys(FIELDS).map(k=>[k,{type:'string',description:'생활 언어: '+({interpretation:'근거를 해석하고 구체적 상황을 200자 내외로 설명',condition:'기회가 실제 성립할 조건을 설명',action:'측정 가능한 행동 계획 및 완료 기준',caution:'잘못된 선택의 위험 및 대안'}[k])+'; 간지·십성·생극 등 명리 계산 문구 금지'}]))};
 return {type:'json_schema',json_schema:{name:'annual_fact_locked_chapter',strict:true,schema:{type:'object',additionalProperties:false,required:['blocks'],properties:{blocks:{type:'object',additionalProperties:false,required:plan.map(p=>p.slot),properties:Object.fromEntries(plan.map(p=>[p.slot,blk]))}}}}};
}
function validate(raw,plan,sanitize=x=>x){
 let parsed;try{parsed=typeof raw==='string'?JSON.parse(raw):raw;}catch{return {issue:'JSON 형식 오류'};}
 const blocks=parsed?.blocks;
 if(!blocks||typeof blocks!=='object'||Array.isArray(blocks)||Object.keys(blocks).length!==plan.length||Object.keys(parsed).length!==1)return{issue:'고정 근거 슬롯 누락'};
 const parts={},seen=new Set();let total=0;
 for(const p of plan){
  const b=blocks[p.slot];if(!b||typeof b!=='object'||Object.keys(b).length!==Object.keys(FIELDS).length)return {issue:p.slot+' 설명 필드 누락'};
  parts[p.slot]={};
  for(const [k,min] of Object.entries(FIELDS)){
   if(typeof b[k]!=='string')return {issue:p.slot+' '+k+' 누락'};
   const val=String(sanitize(b[k])).trim();const issue=proseIssue(val,{min});
   if(issue)return {issue:p.slot+' '+k+' '+issue+' ('+len(val)+'자)'};
   const norm=val.replace(/\s/g,'');if(seen.has(norm))return {issue:'설명 중복'};seen.add(norm);total+=len(val);parts[p.slot][k]=val;
  }
 }
 const body=plan.map(p=>{const b=parts[p.slot];return '[판단 근거] '+p.label+'\n'+p.focus+': '+b.interpretation+'\n성립 조건: '+b.condition+'\n실행 계획: '+b.action+'\n주의와 대안: '+b.caution;}).join('\n\n');
 if(total<1800||len(body)<2000)return {issue:'장 분량 미달: AI 해석 '+total+'자, 전체 '+len(body)+'자'};
 return {issue:'',body,parts:{blocks:parts},texts:[...seen]};
}
module.exports={buildFacts,planChapter,contract,validate,proseIssue,direction};
