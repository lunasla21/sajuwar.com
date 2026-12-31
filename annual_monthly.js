const {getSolarTermsOfYear}=require('manseryeok');
const {proseIssue}=require('./annual_fact_lock');
const STEMS='甲乙丙丁戊己庚辛壬癸',BRANCHES='子丑寅卯辰巳午未申酉戌亥';
const BOUNDARIES=['立春','驚蟄','淸明','立夏','芒種','小暑','立秋','白露','寒露','立冬','大雪','小寒','立春'];
const LABELS={year:'년주',month:'월주',day:'일주',hour:'시주'};
const PAIRS=[['六合',['子丑','寅亥','卯戌','辰酉','巳申','午未']],['冲',['子午','丑未','寅申','卯酉','辰戌','巳亥']],['害',['子未','丑午','寅巳','卯辰','申亥','酉戌']],['破',['子酉','卯午','辰丑','未戌','寅亥','巳申']]];
const SEASONS=['봄','봄','봄','여름','여름','여름','가을','가을','가을','겨울','겨울','겨울'];
function kst(date){
 const shifted=new Date(new Date(date).getTime()+9*3600000).toISOString();
 return shifted.slice(0,10)+' '+shifted.slice(11,16);
}
function solarMonthWindows(year,terms=getSolarTermsOfYear){
 if(!Number.isInteger(year)||year<1900||year>2099)throw Error('지원하지 않는 연도');
 const thisYear=terms(year),nextYear=terms(year+1);
 const boundaries=BOUNDARIES.map((hanja,i)=>(i<11?thisYear:nextYear).find(t=>t.hanja===hanja));
 if(boundaries.some((t,i)=>!t||!(t.date instanceof Date)||!Number.isFinite(+t.date)||(i>0&&+t.date<=+boundaries[i-1].date)))throw Error('절입 시각 확인 실패');
 const yearStem=(year-4)%10, firstStem=(2*(yearStem%5)+2)%10;
 return boundaries.slice(0,12).map((term,i)=>{
  const end=boundaries[i+1],stem=STEMS[(firstStem+i)%10],branch=BRANCHES[(i+2)%12];
  return {id:'M'+String(i+1).padStart(2,'0'),index:i+1,ganji:stem+branch,stem,branch,season:SEASONS[i],startTerm:term.name,endTerm:end.name,
   startAt:term.date.toISOString(),endAt:end.date.toISOString(),startKst:kst(term.date),endKst:kst(end.date),civilMonth:kst(term.date).slice(0,7)};
 });
}
function buildMonthlyFacts({year,pillars,daewoon,annual,timeUnknown,hiddenStems,getTenGod}){
 if(!pillars?.day||!STEMS.includes(pillars.day[0]))throw Error('일간 계산 확인 실패');
 const dayStem=pillars.day[0],natal=Object.entries(LABELS).filter(([key])=>!(key==='hour'&&timeUnknown)).map(([key,label])=>({key,label,ganji:pillars[key]})).filter(x=>x.ganji?.length===2&&BRANCHES.includes(x.ganji[1]));
 const items=natal.flatMap(p=>(hiddenStems[p.ganji[1]]||[]).map(stem=>({id:p.key+'-'+stem,stem,label:p.label+' '+p.ganji[1]+' 지장간 '+stem+' ('+getTenGod(dayStem,stem)+')'})));
 const god=stem=>getTenGod(dayStem,stem);
 return solarMonthWindows(year).map(m=>{
  const hidden=(hiddenStems[m.branch]||[]).map(stem=>({stem,tenGod:god(stem)}));
  const visible=new Set([m.stem,...hidden.map(h=>h.stem)]);
  const weapons=items.filter(item=>visible.has(item.stem));
  const yearStem=annual?.ganji?.[0],yearBranch=annual?.ganji?.[1];
  const civilYear=Number(m.civilMonth.slice(0,4));
  const endYear=Number(m.endKst.slice(0,4));
  const cycles=timeUnknown?[]:(daewoon?.list||[]).filter(d=>d.startYear<=endYear&&d.endYear>=civilYear).map(d=>({ganji:d.ganji,startYear:d.startYear,endYear:d.endYear,stemTenGod:god(d.ganji[0])}));
  const exactCycle=cycles.length===1&&!cycles.some(d=>d.startYear===civilYear||d.startYear===endYear)?cycles[0]:null;
  // Exact transfer dates are not available; report the candidates, not a fabricated boundary.
  const cycleLabel=timeUnknown?'출생시간 미상: 대운 판단 제외':exactCycle?exactCycle.ganji+' 대운 ('+exactCycle.startYear+'~'+exactCycle.endYear+'년)':cycles.length?cycles.map(d=>d.ganji+' '+d.startYear+'~'+d.endYear+'년').join(' / ')+' · 교운일 미확정':'대운 구간 확인 필요';
  const facts=[{id:'month-stem',label:'일간 '+dayStem+' 기준 월간 '+m.stem+' = '+god(m.stem)+' · '+monthStemRelation(dayStem,m.stem)},
   {id:'month-hidden',label:'월지 '+m.branch+' 지장간 '+hidden.map(h=>h.stem+'('+h.tenGod+')').join('·')},
   {id:'annual-stem',label:'세운 '+annual.ganji+' · 세운 천간 '+yearStem+'('+god(yearStem)+')과 월간 '+m.stem+'('+god(m.stem)+')의 연결'}];
  function compare(target,key,label){
   if(!target||!BRANCHES.includes(target))return;
   if(m.branch===target)facts.push({id:key+'-repeat',label:'월지 '+m.branch+'와 '+label+' '+target+' 반복'});
   for(const [relation,pairs] of PAIRS)if(pairs.includes(m.branch+target)||pairs.includes(target+m.branch))facts.push({id:key+'-'+relation,label:'월지 '+m.branch+'와 '+label+' '+target+' '+relation});
  }
  natal.forEach(p=>compare(p.ganji[1],p.key,p.label));
  compare(yearBranch,'annual','세운');
  if(exactCycle)compare(exactCycle.ganji[1],'cycle','대운');
  for(const weapon of weapons)facts.push({id:'weapon-'+weapon.id,label:weapon.label+'와 월운에 같은 글자 확인 · 발동 조건 별도 판단'});
  return {...m,stemTenGod:god(m.stem),stemRelation:monthStemRelation(dayStem,m.stem),hidden,cycleLabel,cycles,annualGanji:annual.ganji,facts,weapons};
 });
}
const BODY_FIELDS=['analysis','weapon_explanation','opportunity','caution','action'];
// Guard unambiguous paired relationship claims even if expressed in Hangul.
function monthlyProseIssue(value,f){
 for(const line of value.split(/[.!?。\n]/u)){
  if(/(?:월간.*일간|일간.*월간)/.test(line)){
   if(/상생/.test(line)&&!f.stemRelation?.includes('생함'))return '월간과 일간 생극 불일치';
   if(/상극/.test(line)&&!f.stemRelation?.includes('극함'))return '월간과 일간 생극 불일치';
  }
  for(const m of line.matchAll(/([자축인묘진사오미신유술해])\s*(?:와|과|·|및)\s*([자축인묘진사오미신유술해])\s*(?:의)?\s*(육합|충|해|파)(?=\s|[,.·]|$)/g)){
   const reads='자축인묘진사오미신유술해',a=BRANCHES[reads.indexOf(m[1])],b=BRANCHES[reads.indexOf(m[2])],kind={육합:'六合',충:'冲',해:'害',파:'破'}[m[3]];
   const valid=f.facts.some(x=>x.label.includes('월지 '+f.branch)&&x.label.includes(kind)&&x.label.includes(a)&&x.label.includes(b));
   if(!valid)return '월지 관계 불일치';
  }
 }
 return '';
}
function validateMonthly(raw,facts,{allowPartial=false,locked=false}={}){
 let parsed;try{parsed=typeof raw==='string'?JSON.parse(raw):raw;}catch{return null;}
 if(!parsed||!Array.isArray(parsed.months)||parsed.months.length!==facts.length||(!allowPartial&&facts.length!==12)||facts.length<1||facts.length>12)return null;
 const already=new Set(),seenBody=new Set(),results=[];
 for(const v of parsed.months){
  const f=facts.find(m=>m.id===v?.id),source=f?.facts.find(s=>s.id===v.source_id),weapon=f?.weapons.find(w=>w.id===v.weapon_id);
  if(!f||already.has(f.id)||!source||(!weapon&&v.weapon_id!=='none'))return null;
  const prose={};
  for(const k of BODY_FIELDS){
   const value=typeof v[k]==='string'?v[k].trim():'';
   // The server carries exact characters/dates; avoid conflicting model labels and fixed predictions.
   if(value.replace(/\s/g,'').length<24||value.length>650||/\p{Script=Han}|\b20\d{2}\b|반드시\s*(?:성공|부자|돈을 벌)|맞아요|그렇죠|직접 해금 확정/u.test(value)||(!locked&&/무조건|확정적으로/.test(value))||seenBody.has(value)||monthlyProseIssue(value,f)||(locked&&proseIssue(value,{min:24,max:650})))return null;
   seenBody.add(value);prose[k]=value;
  }
  already.add(f.id);results.push({...f,source:source.label,weapon:weapon?weapon.label:'직접 연결 근거 부족 · 외부 월운과 준비 조건 중심',...prose});
 }
 return results.sort((a,b)=>a.index-b.index);
}
const HAN_READINGS=Object.fromEntries([...STEMS,...BRANCHES,...'木火土金水六合冲害破刑'].map((c,i)=>[c,([...('갑을병정무기경신임계'),...('자축인묘진사오미신유술해'),...('목화토금수육합충해파형')])[i]]));
const koreanOnly=value=>String(value||'').replace(/\p{Script=Han}/gu,c=>HAN_READINGS[c]||'');
const alias=(prefix,i)=>prefix+String(i+1).padStart(2,'0');
function monthContract(facts){
 const properties={},input=[];
 for(const f of facts){
  const sources=f.facts.map((x,i)=>({id:alias('S',i),label:koreanOnly(x.label)}));
  const weapons=f.weapons.map((x,i)=>({id:alias('W',i),label:koreanOnly(x.label)}));
  properties[f.id]={type:'object',additionalProperties:false,required:['source_id','weapon_id',...BODY_FIELDS],properties:{
   source_id:{type:'string',enum:sources.map(x=>x.id),description:'이 달에 제공된 S번호 하나'},
   weapon_id:{type:'string',enum:['none',...weapons.map(x=>x.id)],description:'이 달에 제공된 W번호 또는 직접 근거 부족 시 none'},
   ...Object.fromEntries(BODY_FIELDS.map(k=>[k,{type:'string',description:'한국어로만 작성. 한자 또는 연도나 간지 문자, 근거 없는 명리관계 단정 금지. 각 항목 공백 제외 24자 이상.'}]))
  }};
  input.push({id:f.id,period:f.civilMonth,ganji:koreanOnly(f.ganji),season:f.season,stemTenGod:f.stemTenGod,cycle:koreanOnly(f.cycleLabel),annualGanji:koreanOnly(f.annualGanji),sources,weapons});
 }
 return {input,responseFormat:{type:'json_schema',json_schema:{name:'annual_monthly_verified',strict:true,schema:{type:'object',additionalProperties:false,required:['months'],properties:{months:{type:'object',additionalProperties:false,required:facts.map(f=>f.id),properties}}}}}};
}
function decodeMonthlyContract(raw,facts,options={}){
 let obj;try{obj=typeof raw==='string'?JSON.parse(raw):raw;}catch{return null;}
 const map=obj?.months;
 if(!map||typeof map!=='object'||Array.isArray(map)||Object.keys(map).length!==facts.length)return null;
 const months=[];
 for(const f of facts){
  const x=map[f.id];if(!x)return null;
  const source=f.facts.find((_,i)=>alias('S',i)===x.source_id),weapon=f.weapons.find((_,i)=>alias('W',i)===x.weapon_id);
  if(!source||(!weapon&&x.weapon_id!=='none'))return null;
  months.push({...x,id:f.id,source_id:source.id,weapon_id:weapon?weapon.id:'none'});
 }
 return validateMonthly({months},facts,options);
}
function monthStemRelation(day,month){
 const els=['목','화','토','금','수'],a=Math.floor(STEMS.indexOf(day)/2),b=Math.floor(STEMS.indexOf(month)/2);
 if(a<0||b<0)return '';
 if(a===b)return '같은 오행 '+els[a];
 if((a+1)%5===b)return '일간('+els[a]+')이 월간('+els[b]+')을 생함';
 if((b+1)%5===a)return '월간('+els[b]+')이 일간('+els[a]+')을 생함';
 if((a+2)%5===b)return '일간('+els[a]+')이 월간('+els[b]+')을 극함';
 if((b+2)%5===a)return '월간('+els[b]+')이 일간('+els[a]+')을 극함';
 return '';
}
async function generateMonthly({client,facts,guidance,natalContext,allowPartial=false,retryHint="",locked=false}){
 const contract=monthContract(facts);
 const body={...(locked?{model:'gpt-6.2-sol',reasoning_effort:'medium',max_completion_tokens:6000}:{model:'gpt-4.1-mini',temperature:0.35,max_tokens:allowPartial?4500:10000}),response_format:contract.responseFormat,messages:[
  {role:'system',content:'SAJUWAR 명리 상담가. 원국은 전장, 지장간은 개인의 무기, 대운은 발휘 조건, 세운·월운은 행동 타이밍. 실제 계산 자료의 오행·월령·통근·십성·합충을 근거로, 개인의 현실 선택을 구체화한다. 성과 확정, 가상 생애 사건, 의료 진단, 투자 지시, 공포 금지. '+guidance},
  {role:'system',content:'출력 형식과 사실 규칙은 다른 문체 지침보다 우선한다. 각 월 객체 키 및 선택 코드는 JSON 스키마의 열거값만 사용할 수 있다. 설명은 한국어로만 쓰고 한자나 연도/간지 표기를 반복하지 않는다. 서버가 주는 정확한 근거를 따르고, 합충형파나 생극 관계를 새로 주장하지 않는다. 근거가 부족하면 조건부로 설명한다.'},
  {role:'user',content:facts.length+'개 월 키가 고정된 JSON 객체를 작성한다. 매 월 source_id는 그 월의 S번호만, weapon_id는 그 월의 W번호 또는 none만 선택한다. analysis는 선택된 근거의 현실 의미, weapon_explanation은 발휘의 조건, opportunity는 재물·직업·관계 중 구체적인 기회, caution은 제약과 조절, action은 실제 검증 가능한 행동과 완료 기준으로 서로 다르게 작성한다. 정확한 간지와 십성, 절입 시각, 원국 관계는 서버가 이미 표시한다. 본문에서는 한자·간지·연도를 반복하거나 새로운 합충·파·해 생극 관계를 단정하지 말고 선택한 근거의 작용을 생활 언어로 설명한다. 단순 동일 글자만으로 무기 발동을 확정하지 않는다. 각 항목 공백 제외 24자 이상, 650자 이하. 출생시간 미상은 시주·대운 제외.\n'+(locked?'각 항목에 서버 고정 근거를 반복하지 말고 명리 전문 용어, 한자, 정확한 연도, 천간·지지·십성·오행의 합충·생극 계산 자체를 쓰지 않는다. 근거의 현실적인 작용, 생활 속 조건, 선택과 행동만 설명한다. 각 항목은 공백 제외 70~120자 목표로 실질적인 상황과 행동을 충분히 설명한다. 단일 문단만 작성한다.\n':'')+retryHint+'\n[원국 자료]\n'+koreanOnly(natalContext)+'\n[검증 월운 자료]\n'+JSON.stringify(contract.input)}
 ]};
 const completion=await client.chat.completions.create(body,{timeout:locked?180000:120000,maxRetries:0});
 const choice=completion.choices?.[0];
 if(!choice||choice.finish_reason!=='stop')throw Error('월별 분석 응답 미완료');
 const months=decodeMonthlyContract(choice.message?.content,facts,{allowPartial,locked});
 if(!months)throw Error('월별 분석 필수 내용 검수 실패');
 return months;
}
function monthParagraphs(m){
 return [m.civilMonth.slice(0,4)+'년 '+Number(m.civilMonth.slice(5))+'월 · '+m.ganji+'월 ('+m.startTerm+'부터 '+m.endTerm+' 직전)',
 '기간(한국 표준시): '+m.startKst+' ~ '+m.endKst+' 전',
 '월운 계산: 월간 '+m.stem+'('+m.stemTenGod+') · 월지 '+m.branch+' · 지장간 '+m.hidden.map(h=>h.stem+'('+h.tenGod+')').join('·')+' · 세운 '+m.annualGanji+' · '+m.cycleLabel,
 '핵심 근거: '+m.source,
 '전장 분석: '+m.analysis,
 '숨은 무기: '+m.weapon+'\n'+m.weapon_explanation,
 '기회: '+m.opportunity,'주의점: '+m.caution,'이달의 실행 전략: '+m.action];
}
function appendMonthlyReport(report,months,year){
 const existing=String(report||'').trim();
 const numbers=Array.from(existing.matchAll(/^\s*(?:#{1,6}\s*)?(?:\*\*)?(\d{1,2})[.)、]\s*\S/gm),m=>Number(m[1]));
 const chapter=Math.max(13,...numbers)+1;
 if(!existing||chapter>99||months.length!==12)throw Error('월별 리포트 결합 실패');
 const content=months.map(m=>monthParagraphs(m).join('\n\n')).join('\n\n');
 return {result:existing+'\n\n'+chapter+'. '+year+'년 12개월 월별 전선 전략\n입춘부터 다음 입춘 직전까지, 양력 달력월이 아닌 절입 시각(한국 표준시)을 기준으로 분석합니다. 각 구간의 마지막 시각은 다음 월운 시작입니다.\n\n'+content,annual_monthly:{version:'solar-month-v1',year,chapter,months}};
}
function annualBaseIssue(report,ctx){
 const raw=String(report||'');
 const headings=Array.from(raw.matchAll(/^\s*(?:#{1,6}\s*)?(?:\*\*)?(\d{1,2})[.)、]\s*\S/gm),m=>Number(m[1]));
 if(![1,2,3,4,5,6,7,8,9,10,11,12,13].every(n=>headings.includes(n)))return '연간 필수 장 누락';
 return annualNarrativeIssue(raw,ctx);
}
function annualNarrativeIssue(report,{year,pillars,daewoon,getTenGod}){
 const raw=String(report||'');
 for(const m of raw.matchAll(/(19\d{2}|20\d{2})년\s*(?:의\s*)?([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])\s*(?:년|세운)/g)){
  const y=Number(m[1]),actual=STEMS[(y-4)%10]+BRANCHES[(y-4)%12];if(m[2]!==actual)return '세운 간지 불일치';
 }
 for(const m of raw.matchAll(/([甲乙丙丁戊己庚辛壬癸])\s*(?:[木火土金水목화토금수])?\s*(?:은|는|이|가|[:：=])?\s*\(?\s*(비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인)/g)){
  if(getTenGod(pillars.day[0],m[1])!==m[2])return '십성 불일치';
 }
 const positions={년주:'year',연주:'year',월주:'month',일주:'day',시주:'hour'};
 for(const m of raw.matchAll(/(년주|연주|월주|일주|시주)\s*(?:은|는|이|가|[:：])?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])/g)){
  if(pillars[positions[m[1]]]!==m[2])return '원국 위치 간지 불일치';
 }
 const el='목화토금수',hanEl={木:'목',火:'화',土:'토',金:'금',水:'수'};
 for(const m of raw.matchAll(/([목화토금수木火土金水])\s*(생|극)\s*([목화토금수木火土金水])/g)){
  const a=el.indexOf(hanEl[m[1]]||m[1]),b=el.indexOf(hanEl[m[3]]||m[3]);if((a+(m[2]==='생'?1:2))%5!==b)return '오행 생극 방향 불일치';
 }
 const current=(daewoon?.list||[]).filter(c=>year>=c.startYear&&year<=c.endYear);
 if(current.length===1&&!current.some(c=>c.startYear===year))for(const m of raw.matchAll(/현재\s*대운(?:은|는|이|가|[:：])?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])/g)){
  if(m[1]!==current[0].ganji)return '현재 대운 간지 불일치';
 }
 return '';
}
module.exports={annualBaseIssue,annualNarrativeIssue,solarMonthWindows,buildMonthlyFacts,validateMonthly,generateMonthly,appendMonthlyReport,monthParagraphs,monthContract,decodeMonthlyContract,monthStemRelation,monthlyProseIssue};
