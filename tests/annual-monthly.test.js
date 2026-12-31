const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const annual=require('../annual_monthly'),view=require('../battlefield-report');
const pillars={year:'戊辰',month:'己丑',day:'丁酉',hour:'壬寅'};
const hiddenStems={子:['癸'],丑:['己','癸','辛'],寅:['甲','丙','戊'],卯:['乙'],辰:['戊','乙','癸'],巳:['丙','戊','庚'],午:['丁','己'],未:['己','丁','乙'],申:['庚','壬','戊'],酉:['辛'],戌:['戊','辛','丁'],亥:['壬','甲']};
const getTenGod=(d,s)=>({甲:'정인',乙:'편인',丙:'겁재',丁:'비견',戊:'상관',己:'식신',庚:'정재',辛:'편재',壬:'정관',癸:'편관'})[s];
const facts=annual.buildMonthlyFacts({year:2027,pillars,daewoon:{list:[{ganji:'癸酉',startYear:2021,endYear:2030}]},annual:{ganji:'丁未'},timeUnknown:false,hiddenStems,getTenGod});
test('actual 12 solar months match calendar minute data within one minute; never treat Jan 1 as 입춘',()=>{
 const windows=annual.solarMonthWindows(2027);
 assert.deepEqual(windows.map(w=>w.ganji),'壬寅 癸卯 甲辰 乙巳 丙午 丁未 戊申 己酉 庚戌 辛亥 壬子 癸丑'.split(' '));
 const official=['2027-02-04 10:46','2027-03-06 04:40','2027-04-05 09:17','2027-05-06 02:25','2027-06-06 06:26','2027-07-07 16:37','2027-08-08 02:27','2027-09-08 05:28','2027-10-08 21:17','2027-11-08 00:39','2027-12-07 17:38','2028-01-06 04:55'];
 for(let i=0;i<12;i++){assert.ok(Math.abs(Date.parse(windows[i].startKst.replace(' ','T')+':00+09:00')-Date.parse(official[i].replace(' ','T')+':00+09:00'))<=60000);if(i)assert.equal(windows[i-1].endAt,windows[i].startAt);}
 assert.equal(windows[11].endKst,'2028-02-04 16:31');
 assert.equal(annual.solarMonthWindows(2026)[0].ganji,'庚寅');
});
test('computed native evidence, candidate weapon and unknown birth time safeguards',()=>{
 assert.equal(facts[0].stemTenGod,'정관');assert.ok(facts.some(m=>m.facts.some(f=>f.label.includes('冲'))));assert.ok(facts[0].weapons.every(w=>[facts[0].stem,...facts[0].hidden.map(h=>h.stem)].includes(w.stem)));
 const unknown=annual.buildMonthlyFacts({year:2027,pillars:{...pillars,hour:'미상'},daewoon:{list:[{ganji:'癸酉',startYear:2021,endYear:2030}]},annual:{ganji:'丁未'},timeUnknown:true,hiddenStems,getTenGod});
 assert.ok(unknown.every(m=>m.cycles.length===0&&m.facts.every(f=>!f.id.startsWith('hour'))&&m.weapons.every(w=>!w.id.startsWith('hour'))));
});
const fields=['analysis','weapon_explanation','opportunity','caution','action'];
function fixture(){return {months:facts.map((f,i)=>({id:f.id,source_id:f.facts[0].id,weapon_id:f.weapons[0]?.id||'none',...Object.fromEntries(fields.map((k,j)=>[k,'테스트 '+(i+1)+'월 '+(j+1)+'번째 항목으로 월마다 검증을 위한 서로 다른 충분한 길이의 문장을 작성합니다.']))}))}}
test('schema rejects missing/duplicate/invalid month, fabricated source, weapon and advice; 12 cards are complete',()=>{
 let sample=fixture();assert.equal(annual.validateMonthly(sample,facts).length,12);
 sample.months.pop();assert.equal(annual.validateMonthly(sample,facts),null);
 sample=fixture();sample.months[0].source_id='made-up';assert.equal(annual.validateMonthly(sample,facts),null);
 sample=fixture();sample.months[0].weapon_id='hour-癸';assert.equal(annual.validateMonthly(sample,facts),null);
 sample=fixture();sample.months[1].id=sample.months[0].id;assert.equal(annual.validateMonthly(sample,facts),null);
 sample=fixture();sample.months[0].action='무조건 돈이 된다는 문장을 만들고 개인의 결실을 확정적으로 단정합니다.';assert.equal(annual.validateMonthly(sample,facts),null);
 sample=fixture();sample.months[0].opportunity='짧다';assert.equal(annual.validateMonthly(sample,facts),null);
});
test('the full text and web/PDF paragraph path retain all 12 months and the original base',()=>{
 const months=annual.validateMonthly(fixture(),facts);
 const old=Array.from({length:13},(_,i)=>i+1+'. 제목 '+(i+1)+'\n원문 유지 '+(i+1)).join('\n\n');
 const data={...annual.appendMonthlyReport(old,months,2027),product_id:'premium_ai_report',campaign_year:2027,pillars};
 assert.ok(data.result.startsWith(old+'\n\n'));assert.equal(view.parseReport(data.result).chapters.length,14);
 const container={innerHTML:'',classList:{add(){}},querySelectorAll(){return []},querySelector(){return null}};
 view.render(container,data);assert.equal((container.innerHTML.match(/class="annual-month-card"/g)||[]).length,12);
 for(const m of months){assert.ok(data.result.includes(m.startKst));assert.ok(container.innerHTML.includes(m.startKst));assert.ok(container.innerHTML.includes(m.action));}
 const html=fs.readFileSync(path.join(__dirname,'../report-view.html'),'utf8');assert.match(html,/chapter\.querySelectorAll\("\.chapter-prose p"\)/);assert.match(html,/연간 심층 전략 무료 보강/);
 view.render(container,{...data,product_id:'master_intelligence_report'});assert.doesNotMatch(container.innerHTML,/class="annual-month-card"/);
});

test('closed monthly schema binds each selected source and weapon to its own month',()=>{
 const contract=annual.monthContract(facts);
 const m=contract.responseFormat.json_schema.schema.properties.months;
 assert.deepEqual(m.required,facts.map(f=>f.id));
 assert.equal(m.additionalProperties,false);
 const value={months:Object.fromEntries(contract.input.map((f,i)=>[f.id,{source_id:f.sources[0].id,weapon_id:f.weapons[0]?.id||'none',...Object.fromEntries(fields.map((k,j)=>[k,'검증용 '+(i+1)+'번째 월 '+(j+1)+'번째 항목의 충분한 길이로 실제 내용을 설명하는 모의 문장입니다.']))}]))};
 assert.ok(annual.decodeMonthlyContract(value,facts));
 value.months.M01.source_id='M01';assert.equal(annual.decodeMonthlyContract(value,facts),null);
 value.months.M01.source_id='S01';delete value.months.M12;assert.equal(annual.decodeMonthlyContract(value,facts),null);
 for(const month of contract.input)for(const fact of month.sources)assert.doesNotMatch(fact.label,/\p{Script=Han}/u);
 assert.match(annual.monthStemRelation('庚','丙'),/월간\(화\)이 일간\(금\)을 극함/);
});
test('base validation rejects wrong annual ganji and explicit wrong current cycle or ten-god',()=>{
 const base=Array.from({length:13},(_,i)=>i+1+'. 제목 '+(i+1)+'\n원문 '+(i+1)).join('\n\n');
 const ctx={year:2027,pillars,daewoon:{list:[{ganji:'癸酉',startYear:2021,endYear:2030}]},getTenGod};
 assert.equal(annual.annualBaseIssue(base+'\n2027년 丁未 세운',ctx),'');
 assert.match(annual.annualBaseIssue(base+'\n2036년 丁未 세운',ctx),/세운 간지 불일치/);
 assert.match(annual.annualBaseIssue(base+'\n현재 대운은 甲辰',ctx),/현재 대운 간지 불일치/);
 assert.match(annual.annualBaseIssue(base+'\n辛(정관)',ctx),/십성 불일치/);
});

test('monthly prose catches unambiguous incorrect Hangul relation claims',()=>{
 const f={stemRelation:'월간(화)이 일간(금)을 극함',branch:'戌',facts:[{label:'월지 戌와 일주 辰 冲'}]};
 assert.equal(annual.monthlyProseIssue('월간 병화와 일간 경금은 상생 관계로 돕습니다.',f),'월간과 일간 생극 불일치');
 assert.equal(annual.monthlyProseIssue('사와 술의 충 관계를 주의합니다.',f),'월지 관계 불일치');
 assert.equal(annual.monthlyProseIssue('진과 술의 충 관계를 조심합니다.',f),'');
});
