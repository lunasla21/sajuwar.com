const {getSolarTermsOfYear}=require('manseryeok');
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
  const facts=[{id:'month-stem',label:'일간 '+dayStem+' 기준 월간 '+m.stem+' = '+god(m.stem)},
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
  return {...m,stemTenGod:god(m.stem),hidden,cycleLabel,cycles,annualGanji:annual.ganji,facts,weapons};
 });
}
const BODY_FIELDS=['analysis','weapon_explanation','opportunity','caution','action'];
const schema={type:'json_schema',json_schema:{name:'annual_monthly_strategies',strict:true,schema:{type:'object',additionalProperties:false,required:['months'],properties:{months:{type:'array',items:{type:'object',additionalProperties:false,required:['id','source_id','weapon_id',...BODY_FIELDS],properties:Object.fromEntries(['id','source_id','weapon_id',...BODY_FIELDS].map(k=>[k,{type:'string'}]))}}}}}};
function validateMonthly(raw,facts){
 let parsed;try{parsed=typeof raw==='string'?JSON.parse(raw):raw;}catch{return null;}
 if(!parsed||!Array.isArray(parsed.months)||parsed.months.length!==facts.length||facts.length!==12)return null;
 const already=new Set(),seenBody=new Set(),results=[];
 for(const v of parsed.months){
  const f=facts.find(m=>m.id===v?.id),source=f?.facts.find(s=>s.id===v.source_id),weapon=f?.weapons.find(w=>w.id===v.weapon_id);
  if(!f||already.has(f.id)||!source||(!weapon&&v.weapon_id!=='none'))return null;
  const prose={};
  for(const k of BODY_FIELDS){
   const value=typeof v[k]==='string'?v[k].trim():'';
   // The server carries exact characters/dates; avoid conflicting model labels and fixed predictions.
   if(value.replace(/\s/g,'').length<24||value.length>650||/\p{Script=Han}|\b20\d{2}\b|무조건|반드시\s*(?:성공|부자|돈을 벌)|확정적으로|맞아요|그렇죠|직접 해금 확정/u.test(value)||seenBody.has(value))return null;
   seenBody.add(value);prose[k]=value;
  }
  already.add(f.id);results.push({...f,source:source.label,weapon:weapon?weapon.label:'직접 연결 근거 부족 · 외부 월운과 준비 조건 중심',...prose});
 }
 return results.sort((a,b)=>a.index-b.index);
}
async function generateMonthly({client,facts,guidance,natalContext}){
 const body={model:'gpt-4.1-mini',temperature:0.45,max_tokens:10000,response_format:schema,messages:[
  {role:'system',content:'SAJUWAR 명리 상담가. 원국은 전장, 지장간은 개인의 무기, 대운은 발휘 조건, 세운·월운은 행동 타이밍. 실제 계산 자료의 오행·월령·통근·십성·합충을 근거로, 개인의 현실 선택을 구체화한다. 성과 확정, 가상 생애 사건, 의료 진단, 투자 지시, 공포 금지. '+guidance},
  {role:'user',content:'아래 월운 12개 모두 별도 JSON 객체로 답변한다. id와 source_id는 해당 월에 제공된 실제 id, weapon_id는 해당 월 weapons의 id 또는 근거 부족 시 none. 단순 글자 일치만으로 지장간 발동을 단정하지 않는다. analysis는 선택 근거와 원국·대운·세운 간 연결, weapon_explanation은 활용 또는 준비 조건, opportunity는 재물·직업·관계 중 구체적인 기회, caution은 제약·위험과 조절 방법, action은 검증 가능한 실제 행동과 완료 기준. 각각 공백 제외 24자 이상, 650자 이하, 서로 다른 문단으로. 정확한 간지·절입일·십성은 서버가 별도 표기하므로 본문에는 한자나 4자리 연도 대신 자연스러운 한국어로 표현한다. 대운 교운일 미확정이면 단정하지 말고 출생시간 미상일 때는 시주와 대운 판단 제외. 근거 없이 없는 사실을 추가 금지.\n[원국 자료]\n'+natalContext+'\n[검증 월운 자료]\n'+JSON.stringify(facts)}
 ]};
 const completion=await client.chat.completions.create(body,{timeout:120000,maxRetries:0});
 const choice=completion.choices?.[0];
 if(!choice||choice.finish_reason!=='stop')throw Error('월별 분석 응답 미완료');
 const months=validateMonthly(choice.message?.content,facts);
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
module.exports={solarMonthWindows,buildMonthlyFacts,validateMonthly,generateMonthly,appendMonthlyReport,monthParagraphs,schema};
