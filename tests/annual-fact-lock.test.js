const {test}=require('node:test'),assert=require('node:assert/strict'),f=require('../annual_fact_lock');
const stems='甲乙丙丁戊己庚辛壬癸',gods='편재 정재 편관 정관 편인 정인 비견 겁재 식신 상관'.split(' ');
const hiddenStems={子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],巳:['丙','戊','庚'],午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲']};
const ctx={year:2027,annualGanji:'丁未',pillars:{year:'己巳',month:'丁丑',day:'庚辰',hour:'壬午'},daewoon:{list:[{ganji:'辛巳',startYear:2026,endYear:2035}]},hiddenStems,getTenGod:(_,s)=>gods[stems.indexOf(s)]};
function response(plan){return {blocks:Object.fromEntries(plan.map((b,i)=>[b.slot,Object.fromEntries(['interpretation','condition','action','caution'].map((k,j)=>[k,('가상 검증 '+(i+1)+'번째 내용 '+(j+1)+'번째 항목은 실제 생활에서 예상할 선택 조건과 행동을 나누고, 결과가 달라지는 전제와 보완 방법을 구체화합니다. ').repeat(7)]))]))}}
test('server facts lock exact birth month, hidden positions, directed relation, year/cycle and branch pair',()=>{
 const facts=f.buildFacts(ctx),at=id=>facts.find(x=>x.id===id)?.label;
 assert.match(at('season'),/월지 丑 · 겨울/);
 assert.match(at('annual-direction'),/세운 천간 丁\(화\)이 일간 庚\(금\)을 극함/);
 assert.match(at('item-day-乙'),/일주 辰 지장간 乙\(정재\)/);
 assert.match(at('item-month-辛'),/辛\(겁재\)/);
 assert.match(at('annual-month-충'),/월주 지지 丑와 세운 지지 未 충/);
 assert.match(at('annual-hour-육합'),/시주 지지 午와 세운 지지 未 육합/);
 assert.match(at('cycle'),/辛巳\(2026~2035년, 천간 겁재\)/);
 assert.ok(!facts.some(x=>x.id.includes('annual-month-stem')));
 assert.match(at('match-day-乙'),/같은 글자 확인/);
 for(let n=1;n<=13;n++){const p=f.planChapter(facts,n);assert.equal(p.length,6);assert.equal(new Set(p.map(x=>x.fact)).size,6);assert.ok(p.every(x=>facts.some(y=>y.id===x.fact&&y.label===x.label)));}
 assert.throws(()=>f.buildFacts({...ctx,annualGanji:'丙午'}),/세운 불일치/);
});
test('unknown hour and transition never produce fabricated natal hour or exact cycle relations',()=>{
 const unknown=f.buildFacts({...ctx,timeUnknown:true});
 assert.ok(!unknown.some(x=>x.id.includes('hour')));
 assert.match(unknown.find(x=>x.id==='cycle').label,/대운 판단 제외/);
 const edge=f.buildFacts({...ctx,daewoon:{list:[{ganji:'辛巳',startYear:2027,endYear:2036}]}});
 assert.match(edge.find(x=>x.id==='cycle').label,/교운일은 미확정/);
 assert.ok(!edge.some(x=>x.id==='cycle-direction'));
});
test('strict fixed slots, rejects model-calculated claims, short text and duplicate content; renders server fact',()=>{
 const p=f.planChapter(f.buildFacts(ctx),1),raw=response(p);
 const v=f.validate(raw,p);assert.equal(v.issue,'');assert.equal((v.body.match(/\[판단 근거\]/g)||[]).length,6);assert.ok(p.every(x=>v.body.includes(x.label)));assert.equal(v.texts.length,24);
 const before=structuredClone(raw);before.blocks.B01.interpretation+=' 정관은 일간을 생하는 역할이다.';assert.match(f.validate(before,p).issue,/금지/);
 const extra=structuredClone(raw);extra.blocks.B01.fact='wrong';assert.match(f.validate(extra,p).issue,/필드/);
 const short=structuredClone(raw);short.blocks.B01.action='짧음';assert.match(f.validate(short,p).issue,/분량/);
 const duplicate=structuredClone(raw);duplicate.blocks.B02.interpretation=duplicate.blocks.B01.interpretation;assert.match(f.validate(duplicate,p).issue,/중복/);
 assert.ok(f.proseIssue('辛은 비견과 겁재의 역할을 합니다. '.repeat(5)));
 assert.ok(f.proseIssue('월지 진월에 태어나 정재가 금을 극하는 구조입니다. '.repeat(5)));
 assert.ok(f.proseIssue('오화 지지와 정화 천간이 합을 이룹니다. '.repeat(5)));
 assert.equal(f.proseIssue('외부에서 맡기는 역할이 늘어날 가능성이 있으므로 협업의 경계를 먼저 정하고 업무를 문서에 남기세요.'),'');
});
test('all ten day stems and twelve birth branches create distinct verifiable fact slots, including missing hour',()=>{
 const branches='子丑寅卯辰巳午未申酉戌亥',ten=['비견','겁재','식신','상관','편재','정재','편관','정관','편인','정인'];
 function god(d,t){let x=stems.indexOf(d),y=stems.indexOf(t);return ten[2*((Math.floor(y/2)-Math.floor(x/2)+5)%5)+(x%2===y%2?0:1)];}
 for(const [i,d] of [...stems].entries())for(const [j,b] of [...branches].entries()){
  const c={...ctx,pillars:{year:'己巳',month:stems[j%10]+b,day:d+branches[i%12],hour:'壬午'},getTenGod:god,timeUnknown:(i+j)%2===0};
  const facts=f.buildFacts(c);assert.equal(new Set(facts.map(x=>x.id)).size,facts.length);
  assert.ok(facts.find(x=>x.id==='season').label.includes('월지 '+b));
  for(let n=1;n<=13;n++){const p=f.planChapter(facts,n);assert.equal(p.length,6);assert.equal(new Set(p.map(x=>x.fact)).size,6);}
  if(c.timeUnknown)assert.ok(!facts.some(x=>x.id.includes('hour')));
 }
});
test('annual web layout presents exact fact anchors separately and preserves the interpretation for PDF paragraph copy',()=>{
 const report=require('../battlefield-report'),p=f.planChapter(f.buildFacts(ctx),1),v=f.validate(response(p),p);
 assert.equal(v.issue,'');
 const parsed=report.parseReport('1. 검증 장\n'+v.body).chapters[0];
 const html=report.lockedChapterHTML(parsed,{analysis_revision:'annual-fact-sol-v4',product_id:'premium_ai_report'});
 assert.equal((html.match(/class="annual-fact-anchor"/g)||[]).length,6);
 assert.equal((html.match(/<p(?:>| )/g)||[]).length,30);
 assert.ok(html.includes('확정 근거 01'));
 assert.equal(report.lockedChapterHTML(parsed,{analysis_revision:'old',product_id:'premium_ai_report'}),null);
});

test('ordinary Korean verb endings do not trigger chart-term false positives',()=>{
 const prose='다음 조건이 나아지지 않는다면 기존 업무를 계속 맡을지, 범위를 줄일지 정합니다. 필요할 때는 무엇을 줄일지 먼저 살핀다.';
 assert.equal(f.proseIssue(prose),'');
 assert.ok(f.proseIssue('원국의 지지는 계산한 관계를 설명할 때 사용하는 용어입니다. '.repeat(5)));
 assert.ok(f.proseIssue('원국일지는 배우자 관계의 근거라고 판단합니다. '.repeat(5)));
 assert.ok(f.proseIssue('시주와 일지의 관계를 바탕으로 명리 근거를 해석합니다. '.repeat(5)));
});

test('stem and branch words are not matched inside ordinary Korean verbs and nouns',()=>{
 const prose='정해지지 않은 조건을 표시하고 기존에 책임진 일정을 해치지 않는지 확인합니다. 맡아서 끝낼 일이 무엇인지 정해지지 않았다면 미룬다.';
 assert.equal(f.proseIssue(prose),'');
 assert.ok(f.proseIssue('정미년의 변화와 경진일주 관계를 재차 해석하는 잘못된 설명입니다. '.repeat(3)));
 assert.ok(f.proseIssue('임진 일은 실제 인생의 특정 사건을 단정한다는 잘못된 설명입니다. '.repeat(3)));
 assert.ok(f.proseIssue('정해 지지 관계를 새로 주장하는 문구는 허용하지 않는다. '.repeat(3)));
});

test('nonfatalistic caution is accepted but unconditional positive guarantees stay blocked',()=>{
 const s='요구가 엄격한 자리를 무조건 피하거나 모든 일을 무조건 떠안는 것이 아니라, 내가 책임질 범위를 정하고 결과가 나아지는지 검토합니다.';
 assert.equal(f.proseIssue(s),'');
 assert.equal(f.proseIssue('연간 계획을 먼저 정리하고 월간 예산과 일정을 맞춰 본다. 무엇을 줄일지 정해지지 않았다면 조건을 확인한다.'),'');
 assert.ok(f.proseIssue('무조건 성공할 것입니다. 이 기회를 놓칠 수 없으므로 지금 바로 시작해야 합니다. '.repeat(3)));
 assert.ok(f.proseIssue('확정적으로 합격한다는 결과를 보장한다고 주장하는 문장입니다. '.repeat(3)));
});
