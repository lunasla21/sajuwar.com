const fs=require('fs'),path=require('path'),crypto=require('crypto');
const annual=require('./annual_monthly');
const lock=require('./annual_fact_lock');
const REVISION='annual-fact-locked-v3';
const TOTAL=25;
const MIN_CHARS=2000;
const chapters=[
 ['전체 총평','대상 세운의 전체적인 작용과 원국의 조건. 올해의 핵심 질문, 가장 활용할 기회와 제약을 제시한다.'],
 ['원국 전장 분석','월령, 통근, 투간, 조후와 전체 생극 관계를 실제 원국의 위치별로 분석하고 세운의 환경 변화와 연결한다.'],
 ['일간 캐릭터 분석','일간의 계절 속 생존 조건과 천간 및 지지의 내외면을 구분한다. 고정 성격표가 아닌 실제 원국이 만든 장점과 제한, 올해 활용을 분석한다.'],
 ['오행 세력 분석','표면 오행 수와 월령·통근의 실제 세력을 구분하여 어떤 기운을 따르고 어떤 기운을 제어·설기할지 조건부 비교한다.'],
 ['지장간 아이템 분석','실제 지장간 글자·위치·십성의 개인 자원을 분석하고 대상 연도에서 준비·발휘·제어할 조건을 명시한다. 원국에 없는 자원을 타고난 무기로 만들지 않는다.'],
 ['대운 스위치 분석','대상 연도의 계산된 대운 후보를 기준으로 장기 환경과 올해의 연결을 분석한다. 교운일 미확정이면 경계 가능성, 출생시간 미상 시 대운 판단 제외.'],
 ['세운 타이밍 분석','올해의 정확한 세운과 현재 대운·원국의 상호 작용을 설명하고, 지장간과 연결되는 조건·기회·주의점과 행동 전략을 제시한다. 월운은 별도 분석하므로 추측 금지.'],
 ['재물운과 돈의 아이템','재성의 직접 수익·봉급과 물상적 재물을 구분한다. 돈을 만들고 지킬 조건, 올해 수익·지출 관리를 분석하되 투자 지시 금지.'],
 ['직업운·사업운·브랜드 전략','원국에 맞는 업무 환경과 역할, 올해 기술·고객·업무·사업의 구체적인 선택 조건을 비교한다. 실제 직업·사업 사실을 만들어내지 않는다.'],
 ['연애운과 관계 패턴','배우자궁과 육친의 실제 위치, 세운과의 관계를 설명하고 대화·협업·관계 선택에 적용한다. 결혼·이별 발생을 단정하지 않는다.'],
 ['건강운과 생활 관리','명리 물상의 생활 관리 관점만 제시하고 질환·의료 진단·약물 지시·사고 예측을 하지 않는다. 균형 잡힌 일상과 의료 전문가의 판단을 존중한다.'],
 ['개운 전략과 올해 행동 카드','원국 자원과 세운의 발동 조건에 맞는 실천 순서, 실행 대상·완료 기준·제약과 조절법을 개인별로 구체화한다.'],
 ['최종 전쟁 명령','검수된 앞 장의 핵심 판단을 모아 올해의 선택과 실행 계획을 요약한다. 새로운 사실을 끼워 넣거나 앞 장과 다른 간지·운을 만들지 않는다.']
].map(([title,instruction],i)=>({n:i+1,title:(i+1)+'. '+title,instruction,min:MIN_CHARS}));
const responseFormat={type:'json_schema',json_schema:{name:'annual_chapter_body',strict:true,schema:{type:'object',additionalProperties:false,required:['body'],properties:{body:{type:'string',description:'한국어로 공백 제외 2000자 이상. 정확한 근거와 현실 적용, 주의점 및 실행 계획을 충분한 문단으로 설명. 장 번호와 제목을 반복하지 않는다.'}}}}};
// Repeat decision rules, not entire private case reports or duplicate dataset prompts.
function buildAnnualRuleContext(sections={}){
 const clip=(s,n)=>String(s||'').trim().slice(0,n);
 const rule=r=>Object.fromEntries(['if','then','because','safety','exceptions','priority'].filter(k=>r?.[k]!=null).map(k=>[k,clip(typeof r[k]==='object'?JSON.stringify(r[k]):r[k],k==='then'?550:350)]));
 const jj=Array.isArray(sections.jjussam_method)?sections.jjussam_method:[];
 const ids=new Set(jj.map(r=>r.rule_id));
 const master=(Array.isArray(sections.master_rules)?sections.master_rules:[]).filter(r=>!ids.has(r.rule_id));
 const priority=(Array.isArray(sections.decision_priority)?sections.decision_priority:[]).map(r=>Object.fromEntries(['conflict_type','priority','reason','override_condition','exception'].filter(k=>r[k]!=null).map(k=>[k,clip(typeof r[k]==='object'?JSON.stringify(r[k]):r[k],350)])));
 const reviews=(Array.isArray(sections.review_dataset)?sections.review_dataset:[]).slice(-10).map(r=>Object.fromEntries(['decision_rule','correction_reason','review_note','reason','analysis_rule','priority'].filter(k=>r[k]!=null).map(k=>[k,clip(typeof r[k]==='object'?JSON.stringify(r[k]):r[k],350)]))).filter(r=>Object.keys(r).length);
 return [
  '[쭈쌤 판단 원칙]\n'+JSON.stringify(jj.map(rule)),
  '[선택 명리 규칙]\n'+JSON.stringify(master.map(rule)),
  '[판단 우선순위]\n'+JSON.stringify(priority),
  '[선택 상담 전략]\n'+clip(sections.consultation_strategy,1400),
  '[선택 행동 전략]\n'+clip(sections.action_strategy,1100),
  '[승인된 수정 원칙]\n'+JSON.stringify(reviews)
 ].join('\n\n');
}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function createCheckpointStore(dataDir){
 const dir=path.join(dataDir,'annual-checkpoints');
 const fileFor=key=>path.join(dir,sha(key)+'.json');
 const profileKey=(profile,year)=>sha(JSON.stringify([REVISION,year,...['name','birth','time','gender','calendarType','timeUnknown','birthCountry','birthRegion'].map(k=>profile[k]??null)]));
 function load(key,profile,year){
  const file=fileFor(key),fingerprint=profileKey(profile,year);
  try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(saved.fingerprint===fingerprint&&saved.parts&&typeof saved.parts==='object'&&Date.now()-saved.updated<7*86400000)return {...saved,file};}catch{}
  return {file,fingerprint,parts:{},updated:Date.now()};
 }
 function save(cp){if(!cp?.file)return;fs.mkdirSync(dir,{recursive:true,mode:0o700});cp.updated=Date.now();const tmp=cp.file+'.tmp';fs.writeFileSync(tmp,JSON.stringify({fingerprint:cp.fingerprint,parts:cp.parts,updated:cp.updated}),{encoding:'utf8',mode:0o600});fs.renameSync(tmp,cp.file);}
 function clear(cp){if(cp?.file)try{fs.unlinkSync(cp.file);}catch{}}
 return {load,save,clear};
}
function countParts(cp){let n=0;for(let i=1;i<=13;i++)if(cp?.parts['chapter-'+i]?.blocks&&typeof cp.parts['chapter-'+i].blocks==='object')n++;for(let i=0;i<3;i++)if(Array.isArray(cp?.parts['months-'+i]))n+=cp.parts['months-'+i].length;return Math.min(TOTAL,n);}
function specificNarrativeIssue(body,ctx){
 const pillars=ctx.pillars||{},names={년:'year',연:'year',월:'month',일:'day',시:'hour'};
 const stems='甲乙丙丁戊己庚辛壬癸',branches='子丑寅卯辰巳午未申酉戌亥';
 // Exact positional labels use a single stem or branch, never a two-character pillar.
 for(const m of body.matchAll(/(년|연|월|일|시)(간|지)\s*(?:은|는|이|가|[:：])?\s*([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])/g))return '천간·지지와 간지 위치 혼동';
 for(const m of body.matchAll(/(년|연|월|일|시)(간|지)\s*(?:은|는|이|가|[:：])?\s*([甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥])/g)){
  const g=pillars[names[m[1]]],i=m[2]==='간'?0:1;
  if(g&&m[3]!==g[i])return '원국 천간·지지 위치 불일치';
 }
 const birthMonth=pillars.month?.[1];
 for(const m of body.matchAll(/([子丑寅卯辰巳午未申酉戌亥])월(?:\s*\([^)]{0,12}\))?\s*(?:에\s*(?:태어|출생)|출생)/g)){
  if(birthMonth&&m[1]!==birthMonth)return '출생 월령 불일치';
 }
 for(const m of body.matchAll(/([甲乙丙丁戊己庚辛壬癸])\s*[목화토금수木火土金水]?(?:는|은)\s*(?:원국의\s*)?(?:일간\s*)?([甲乙丙丁戊己庚辛壬癸])\s*[목화토금수木火土金水]?(?:이|가)\s*(생|극)하는/g)){
  const target=Math.floor(stems.indexOf(m[1])/2),source=Math.floor(stems.indexOf(m[2])/2);
  if((source+(m[3]==='생'?1:2))%5!==target)return '천간 생극 주체·대상 반전';
 }
 if(/천간\s*합\s*\(\s*(?:同간|동간|동일\s*천간)/.test(body))return '동일 천간을 합으로 오인';
 return '';
}
function chapterIssue(body,spec,ctx){
 if(typeof body!=='string'||body.trim()==='')return '본문 없음';
 const factual=specificNarrativeIssue(body,ctx)||annual.annualNarrativeIssue(body,ctx);
 const length=body.replace(/\s/g,'').length;
 if(factual)return factual+(length<spec.min?' 및 공백 제외 최소 '+spec.min+'자 미달 ('+length+'자)':'');
 if(length<spec.min)return '공백 제외 최소 '+spec.min+'자 미달 ('+length+'자)';
 if(body.length>12000)return '본문 범위 초과';
 const lines=body.split(/\n+/).map(s=>s.trim()).filter(s=>s.replace(/\s/g,'').length>=70);
 if(lines.length<4)return '충분히 구분된 분석 문단 부족';
 const glyphs=new Set(Object.values(ctx.pillars||{}).flatMap(v=>[...String(v||'')]).filter(c=>/[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥]/.test(c)));
 const referenced=[...glyphs].filter(c=>body.includes(c));
 if(referenced.length<2||!/원국|일간|월령|지장간|대운|세운|십성|오행/.test(body))return '실제 원국 명리 근거 설명 부족';
 if(/^\s*(?:#{1,6}\s*)?(?:\*\*)?\d{1,2}[.)、]\s*\S/m.test(body))return '장 제목 또는 번호 목록 반복';
 if(/맞아요|맞아\s*[,，.!]|그렇죠|무조건\s*(?:성공|부자|돈)|반드시\s*(?:성공|부자|돈을 벌|합격)|확정적으로\s*(?:결혼|성공|발생)/.test(body))return '금지 표현';
 return '';
}
function longParagraphs(body){return body.split(/\n\s*\n/).map(p=>p.replace(/\s/g,'')).filter(p=>p.length>=120);}
function verifiedCheckpointMonths(raw,facts){
 if(!Array.isArray(raw)||raw.length!==facts.length)return null;
 const converted=raw.map(x=>{
  const f=facts.find(m=>m.id===x.id);if(!f)return null;
  const source=f.facts.find(s=>s.label===x.source),weapon=f.weapons.find(w=>w.label===x.weapon);
  if(!source||(!weapon&&!String(x.weapon||'').startsWith('직접 연결 근거 부족')))return null;
  return {...x,source_id:source.id,weapon_id:weapon?.id||'none'};
 });
 if(converted.some(x=>!x))return null;
 return annual.validateMonthly({months:converted},facts,{allowPartial:true,locked:true});
}
async function generateDeepAnnual({client,year,ctx,common,monthlyFacts,monthlyGuidance,natalContext,checkpoint,persist,onProgress=()=>{},sanitize=x=>x}){
 const cp=checkpoint||{parts:{}},paragraphs=new Set(),outputs=new Map();
 let regeneratedEarlier=false;
 function save(key,value){cp.parts[key]=value;if(persist)persist(cp);onProgress(countParts(cp));}
 const verifiedFacts=lock.buildFacts(ctx);
 const system=[
 '너는 SAJUWAR의 유료 연간 전선 전략서 전문 상담가다. 원국은 타고난 전장, 지장간은 가능성의 아이템, 대운은 발휘를 준비시키는 스위치, 세운은 행동할 타이밍이다. 사람은 도전하고 움직이며 선택할 때 기회를 활용할 수 있다.',
 '서버에서 각 소주제의 정확한 명리 근거를 이미 고정했고 독자에게 그대로 표시한다. 모델은 그 근거를 해석하는 역할만 한다. 명식, 간지, 십성, 월령, 오행의 생극, 합충, 실제 교운일 등 명리 계산 사실을 본문에서 다시 말하거나 번역해서 주장하지 않는다. 생활 언어로 근거가 시사하는 가능성과 조건, 맞춤 행동을 설명한다.',
 '건강 진단, 투자 매매 지시, 성과 보장, 공포 표현, 고객이 겪지 않은 사건 단정, 내부 자료명과 사례 출력 금지. 다른 장과 중복하지 말고 제시된 주제의 현실적 선택에 집중한다. 출생시간 미상인 경우 시주와 대운 해석 금지.',
 '각 슬롯의 JSON 키는 고정. 해석 200자 내외, 성립의 조건 100자 내외, 실행 계획 130자 내외, 주의와 대안 100자 내외. 공백 제외 100/55/70/45자 이상, 6개 슬롯 합계 공백 제외 최소 1800자. 구체적 생활·업무 사례와 반대 조건, 선택 기준, 실행의 완료를 실제로 측정할 방법을 포함한다. 제목, 번호, 한자 및 명리 전문 용어를 쓰지 않는다.'
 ].join('\n');
 async function write(spec,extra=''){
  const key='chapter-'+spec.n,saved=cp.parts[key],plan=lock.planChapter(verifiedFacts,spec.n);
  const accept=raw=>{const v=lock.validate(raw,plan,sanitize);if(!v.issue&&v.texts.some(p=>paragraphs.has(p)))return {issue:'다른 장과 해석 중복'};return v;};
  function commit(v){v.texts.forEach(p=>paragraphs.add(p));outputs.set(spec.n,v.body);return v.body;}
  const previous=accept(saved);
  if(!previous.issue)return commit(previous);
  if(saved){delete cp.parts[key];if(persist)persist(cp);onProgress(countParts(cp));}
  let feedback='';
  for(let attempt=0;attempt<2;attempt++){
   try{
    const response=await client.chat.completions.create({model:'gpt-4.1-mini',temperature:0.35,max_tokens:5500,response_format:lock.contract(plan),messages:[{role:'system',content:system},{role:'user',content:common+'\n[이번 장]\n'+spec.title+'\n'+spec.instruction+'\n'+extra+'\n'+feedback+'\n[고정 근거 슬롯]\n'+JSON.stringify(plan)}]},{timeout:120000,maxRetries:0});
    const choice=response.choices?.[0];if(choice?.finish_reason!=='stop'){feedback='이전 출력 미완료. 모든 슬롯을 다시 작성한다.';continue;}
    const v=accept(choice.message?.content);
    if(v.issue){feedback='이전 검수 실패: '+v.issue+'. 모든 슬롯의 정확한 생활 해석과 분량을 충족시킨다.';continue;}
    if(spec.n<13)regeneratedEarlier=true;save(key,v.parts);return commit(v);
   }catch(error){feedback='이전 응답 생성 또는 형식 오류. 모든 슬롯을 다시 작성한다.';}
  }
  throw Error('연간 챕터 '+spec.n+' 검수 미완료');
 }
 // Complete all members of a batch before releasing the job lock. Successful siblings are saved.
 for(let i=0;i<12;i+=3){const settled=await Promise.allSettled(chapters.slice(i,i+3).map(s=>write(s)));if(settled.some(x=>x.status==='rejected'))throw Error('일부 연간 챕터 검수 미완료');}
 const synopsis=chapters.slice(0,12).map(s=>s.title+'\n'+(outputs.get(s.n)||'').slice(0,240)).join('\n');
 if(regeneratedEarlier&&cp.parts["chapter-13"]){delete cp.parts["chapter-13"];if(persist)persist(cp);onProgress(countParts(cp));}
 await write(chapters[12],'[검수된 앞 장의 핵심 내용]\n'+synopsis);
 const base=chapters.map(s=>s.title+'\n'+outputs.get(s.n)).join('\n\n');
 if(outputs.size!==13||chapters.some(s=>!outputs.has(s.n)))throw Error('연간 본문 통합 검수 미완료');
 const groups=Array.from({length:3},(_,i)=>monthlyFacts.slice(i*4,(i+1)*4));
 if(monthlyFacts.length!==12)throw Error('월운 계산 12개월 미완료');
 async function monthGroup(facts,i){
  const key='months-'+i,saved=verifiedCheckpointMonths(cp.parts[key],facts);if(saved)return saved;
  if(cp.parts[key]){delete cp.parts[key];if(persist)persist(cp);onProgress(countParts(cp));}
  let last;
  for(let attempt=0;attempt<2;attempt++){
   try{
    const months=await annual.generateMonthly({client,facts,guidance:monthlyGuidance,natalContext,allowPartial:true,locked:true,retryHint:attempt?"이전 월별 응답이 필수 근거·한글 설명 검수를 통과하지 못했습니다. 이 그룹의 모든 월에 대해 확정 S/W 선택과 서로 다른 충분한 설명을 다시 작성하세요.":""});
    for(const m of months)for(const f of ['analysis','weapon_explanation','opportunity','caution','action'])m[f]=sanitize(m[f]);
    const verified=verifiedCheckpointMonths(months,facts);if(!verified)throw Error('월별 검수 실패');
    save(key,verified);return verified;
   }catch(e){last=e;}
  }
  throw Error('월별 검수 미완료');
 }
 const settled=await Promise.allSettled(groups.map(monthGroup));
 if(settled.some(x=>x.status==='rejected'))throw Error('일부 월별 전략 검수 미완료');
 const all=settled.flatMap(x=>x.value);
 const verified=verifiedCheckpointMonths(all,monthlyFacts);if(!verified||verified.length!==12){
  // Each group is otherwise verified. Clear the later duplicated group so a retry never reuses a failed combination indefinitely.
  const seen=new Set();for(let i=0;i<3;i++){const g=cp.parts['months-'+i]||[];const values=g.flatMap(m=>['analysis','weapon_explanation','opportunity','caution','action'].map(k=>m[k]));if(values.some(v=>seen.has(v))){delete cp.parts['months-'+i];if(persist)persist(cp);onProgress(countParts(cp));}else values.forEach(v=>seen.add(v));}
  throw Error('월별 통합 검수 미완료');
 }
 return {...annual.appendMonthlyReport(base,verified,year),analysis_revision:REVISION,verified_chapter_count:13};
}
module.exports={specificNarrativeIssue,REVISION,TOTAL,MIN_CHARS,chapters,responseFormat,buildAnnualRuleContext,createCheckpointStore,countParts,chapterIssue,generateDeepAnnual,verifiedCheckpointMonths};
