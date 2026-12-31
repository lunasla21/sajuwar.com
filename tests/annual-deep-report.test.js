const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const deep=require('../annual_deep_report'),annual=require('../annual_monthly');
const pillars={year:'己巳',month:'丁丑',day:'庚辰',hour:'壬午'};
const dayGod=Object.fromEntries([...'甲乙丙丁戊己庚辛壬癸'].map((s,i)=>[s,'편재 정재 편관 정관 편인 정인 비견 겁재 식신 상관'.split(' ')[i]]));
const ctx={year:2027,pillars,daewoon:{list:[{ganji:'辛巳',startYear:2026,endYear:2035}]},getTenGod:(_,s)=>dayGod[s]};
const body=Array.from({length:6},(_,i)=>('검수 문단 '+(i+1)+'입니다. 원국 己巳와 庚辰의 주어진 생극 및 2027년 丁未 세운 조건에 따른 명리 해석, 생활에서 확인할 행동을 구분하여 설명합니다. ').repeat(12)).join('\n\n');
test('deep annual chapter rejects short, generic, repeated numbering and false birth/annual/ten-god/element facts',()=>{
 const spec=deep.chapters[0];assert.equal(deep.chapters.length,13);assert.equal(deep.MIN_CHARS,2000);assert.equal(deep.chapterIssue(body,spec,ctx),'');
 assert.match(deep.chapterIssue('짧다',spec,ctx),/분량|미달/);
 assert.match(deep.chapterIssue(body.replaceAll('己巳','').replaceAll('庚辰','').replaceAll('丁未','').replaceAll('원국','현실'),spec,ctx),/근거|미달/);
 assert.match(deep.chapterIssue(body+'\n1. 새 장',spec,ctx),/번호/);
 assert.match(deep.chapterIssue(body+'\n2036년 丁未 세운',spec,ctx),/세운 간지/);
 assert.match(deep.chapterIssue(body+'\n월주 甲子',spec,ctx),/원국 위치/);
 assert.match(deep.chapterIssue(body+'\n辛(정재)',spec,ctx),/십성/);
 assert.match(deep.chapterIssue(body+'\n화생금',spec,ctx),/생극 방향/);
 assert.match(deep.chapterIssue(body+'\n현재 대운은 庚辰',spec,ctx),/대운 간지/);
});
test('checkpoint is persistent and versioned by exact owner/order profile and year, never serves another order',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'annual-checkpoint-unit-'));try{
 const store=deep.createCheckpointStore(dir),profile={name:'가상',birth:'1990-01-15',time:'12:00',gender:'female',calendarType:'solar',timeUnknown:false,birthCountry:'KR',birthRegion:'서울'};
 const cp=store.load('account-a:order-1',profile,2027);cp.parts['chapter-1']={blocks:{B01:{interpretation:'test'}}};store.save(cp);
 const next=deep.createCheckpointStore(dir).load('account-a:order-1',profile,2027);assert.deepEqual(next.parts['chapter-1'],{blocks:{B01:{interpretation:'test'}}});assert.equal(deep.countParts(next),1);
 assert.equal(deep.countParts(store.load('account-b:order-1',profile,2027)),0);
 assert.equal(deep.countParts(store.load('account-a:order-2',profile,2027)),0);
 assert.equal(deep.countParts(store.load('account-a:order-1',{...profile,time:'13:00'},2027)),0);
 assert.equal(deep.countParts(store.load('account-a:order-1',profile,2028)),0);
 assert.equal(fs.statSync(cp.file).mode&0o777,0o600);store.clear(cp);assert.equal(fs.existsSync(cp.file),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('compact chapter context retains actual judgment rules instead of repeating raw private case records',()=>{
 const t=deep.buildAnnualRuleContext({jjussam_method:[{rule_id:'a',if:'월령 우선',then:'조건 판단',source:'PRIVATE_SOURCE'}],master_rules:[{rule_id:'a',if:'중복'},{rule_id:'b',if:'계절 기준',then:'통근 검토'}],decision_priority:[{reason:'실제 글자 우선'}],golden_dataset:[{content:'RAW_CASE_SECRET'}],consultation_strategy:'현실 선택과 명리 연결',action_strategy:'완료 기준'});
 assert.match(t,/월령 우선|조건 판단/);assert.match(t,/통근 검토/);assert.match(t,/완료 기준/);assert.doesNotMatch(t,/RAW_CASE_SECRET|PRIVATE_SOURCE|중복/);
});

test('actual-generation errors are rejected even if expanded past length requirement',()=>{
 const guard=deep.specificNarrativeIssue;
 assert.match(guard('일간 庚금은 겨울에서 초봄 사이에 해당하는 辰월에 태어났으며',ctx),/월령/);
 assert.match(guard('원국의 일간 庚금은 겨울 초입의 辰월(庚辰) 출생으로',ctx),/월령/);
 assert.match(guard('특히 월간 丁丑은 지장간에 己를 품는다',ctx),/위치/);
 assert.match(guard('丁화는 일간 庚금이 극하는 오행이다',ctx),/반전/);
 assert.match(guard('월간 丁화와 세운의 천간 합(同간丁)',ctx),/동일 천간/);
 assert.equal(guard('월간 丁화는 정관이며 월지 丑은 지장간을 품는다. 庚금은 丁화가 극하는 오행이다.',ctx),'');
 assert.equal(guard('丑월에 출생한 명식에서 2027년 辰월을 활용한다.',ctx),'');
});
