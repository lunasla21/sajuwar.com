const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs");
const ai=require("../compatibility_ai");
const {buildCompatibilityReport}=require("../compatibility_report");
const S="甲乙丙丁戊己庚辛壬癸",B="子丑寅卯辰巳午未申酉戌亥",E=["목","화","토","금","수"];
const stemElement=Object.fromEntries([...S].map((s,i)=>[s,E[Math.floor(i/2)]]));
function god(a,b){let i=S.indexOf(a),j=S.indexOf(b);return ["비견","겁재","식신","상관","편재","정재","편관","정관","편인","정인"][((Math.floor(j/2)-Math.floor(i/2)+5)%5)*2+(i%2===j%2?0:1)];}
const people=[{name:"가상개인정보A",gender:"male",pillars:{year:"庚辰",month:"庚辰",day:"庚申",hour:"癸未"}},{name:"가상개인정보B",gender:"female",pillars:{year:"庚辰",month:"辛巳",day:"己巳",hour:"辛未"}}];
const cycles=[[{label:"",list:[{startYear:2017,endYear:2026,ganji:"壬午"},{startYear:2027,endYear:2036,ganji:"癸未"},{startYear:2037,endYear:2046,ganji:"甲申"}]}],[{label:"",list:[{startYear:2022,endYear:2031,ganji:"戊寅"},{startYear:2032,endYear:2041,ganji:"丁丑"}]}]];
const makeYears=n=>Array.from({length:n},(_,i)=>{const year=2027+i,stem=S[(year-4)%10],branch=B[(year-4)%12];return {year,ganji:stem+branch,stem,branch};});
function context(productId,type="결혼 궁합",pp=people){const tier=ai.LEVELS[productId],years=makeYears(tier.years);return {people:pp,relationshipType:type,years,cycles,getTenGod:god,stemElement};}
function make(productId,type="결혼 궁합",pp=people){const ctx=context(productId,type,pp),e=ai.buildEvidence(ctx);return {ctx,e,plan:ai.buildPlan(productId,e)};}
let serial=0;
const words=["대화의 시작을 정하고 구체적인 상황에서 서로 어떤 도움을 기대하는지 확인합니다. 각자 선택할 영역의 기준을 직접 합의하고 실제 일정의 범위를 기록한 뒤 확인하는 시간을 따로 마련합니다. 서로 부담을 느끼는 상황에 대응할 기회를 점검하되 상대의 의사를 존중하며 선택권과 책임을 함께 논의합니다. 실천한 이후에는 각자의 경험과 필요한 지원을 점검하도록 합니다.","개별적으로 원하는 일정을 기록하고 공동 과제가 바뀔 때 상대에게 미리 알려야 할 내용을 구체화합니다. 실제 행동으로 확인할 항목을 정하고 서로에게 부담이 되는 조건이 발견되면 조정할 시간을 먼저 합의합니다. 두 사람이 편안하게 이야기할 수 있는 장소를 마련해 서로 요청과 대안을 나누어 확인합니다."];
function fakePart(id){return Object.fromEntries(ai.FIELDS.map((k,i)=>[k,(i===0?"첫 번째 사람과 두 번째 사람을 따로 비교합니다. ":"")+"검수 사례 "+("qa"+(++serial).toString(36))+"의 "+k+" "+(id.startsWith("Y")?"기간의 계획":"공동 과제")+"에 대해 "+Array.from({length:3},(_,j)=>words[i%2].split(". ").map((sentence,z)=>"검수 "+("qa"+(++serial).toString(36))+"의 기준 "+sentence.replace(/\.$/,"")+".").join(" ")).join(" ")]));}
function fakeClient({fail=false,capture=[]}={}){return {chat:{completions:{create:async body=>{capture.push(body);const ids=body.response_format.json_schema.schema.properties.sections.required;return{choices:[{finish_reason:"stop",message:{content:JSON.stringify({sections:Object.fromEntries(ids.map(id=>[id,fail?{}:fakePart(id)]))})}}],usage:{prompt_tokens:100,completion_tokens:100}};}}}};}
test("all 18 product/type combinations, facts pinned with exact 5/12/18 chapters and 0/5/10 years",()=>{
 for(const [id,tier] of Object.entries(ai.LEVELS))for(const type of Object.keys(ai.TYPES)){
  const {e,plan}=make(id,type);assert.equal(plan.filter(x=>!x.year).length,tier.chapters);assert.equal(plan.filter(x=>x.year).length,tier.years);
  assert.deepEqual(plan.filter(x=>x.year).map(x=>x.year),makeYears(tier.years).map(x=>x.year));
  assert.ok(plan.every(x=>x.anchors.length>=3&&x.anchors.every(a=>e.facts[a.id]===a.label)));
  assert.ok(!JSON.stringify(e).includes("가상개인정보"));
  assert.match(e.facts["pair-stems"],/정인.*상관/);assert.match(e.facts["pair-day"],/육합·형·파/);
  if(type==="사업 궁합"||type==="가족 궁합"||type==="인간관계 궁합"){assert.ok(!Object.keys(e.facts).some(k=>k.endsWith("-spouse")));assert.ok(!plan.some(x=>x.anchors.some(a=>a.id.endsWith("-spouse"))));}
 }
 const id="compatibility_union";assert.equal(new Set(Object.keys(ai.TYPES).map(type=>make(id,type).plan[0].title)).size,6);
});
test("annual actual year and both transition candidates, no false activation",()=>{
 const {e}=make("compatibility_union");
 assert.match(e.facts["Y2027-A"],/丁未/);assert.match(e.facts["Y2027-A"],/壬午.*癸未/);assert.match(e.facts["Y2027-A"],/교운일 미확정/);
 assert.match(e.facts["Y2032-B"],/戊寅.*丁丑/);assert.match(e.facts["Y2036-A"],/동일 글자의 실제 발동은 별도 판단/);
 assert.throws(()=>ai.buildEvidence({...context("compatibility_master"),years:[{year:2027,ganji:"丙午"}]}));
});
test("gender unspecified and two labels, relationship scope, no input names",()=>{
 const ctx=context("compatibility_union","사업 궁합",people.map(p=>({...p,gender:"unspecified"})));
 ctx.cycles=ctx.cycles.map(x=>[{...x[0],label:"전통 남성 기준 "},{...x[0],label:"전통 여성 기준 "}]);
 const e=ai.buildEvidence(ctx);assert.match(e.facts["Y2027-A"],/전통 남성 기준.*전통 여성 기준/);
 assert.doesNotMatch(JSON.stringify(e),/배우자성|가상개인정보/);
});
test("validation rejects technical claims, wrong type, too short, one-sided, guarantees, duplicate",()=>{
 const {plan}=make("compatibility_master","사업 궁합");
 const tier=ai.LEVELS.compatibility_master,p=plan[0];
 assert.equal(ai.validatePart(fakePart(p.id),p,tier,"사업 궁합"),"");
 for(const override of [{reading:"짧음"},{reading:fakePart(p.id).reading+" 丙午"},{reading:fakePart(p.id).reading+" 배우자와 결혼"},{reading:fakePart(p.id).reading+" 무조건 성공"},{reading:fakePart(p.id).reading.replace("첫 번째 사람과 두 번째 사람을 따로 비교합니다. ","")}])assert.ok(ai.validatePart({...fakePart(p.id),...override},p,tier,"사업 궁합"));
 const d=fakePart(p.id);d.action=d.condition;assert.ok(ai.validatePart(d,p,tier,"사업 궁합"));
});
test("actual mock generation for all tiers validates every output, unique sections and year strategies",async()=>{
 for(const id of Object.keys(ai.LEVELS)){
  const {ctx,e,plan}=make(id,"재회 궁합");const capture=[];const cp={parts:{},attempts:{}};
  const parts=await ai.generate({client:fakeClient({capture}),productId:id,evidence:e,plan,checkpoint:cp});
  assert.equal(Object.keys(parts).length,plan.length);
  assert.equal(Object.keys(ai.verifiedParts(cp,plan,id,ctx.relationshipType)).length,plan.length);
  assert.ok(capture.every(x=>x.model===ai.MODEL&&x.messages.every(m=>!m.content.includes("가상개인정보"))));
  const base=buildCompatibilityReport({...ctx,cycles:id==="compatibility_union"?ctx.cycles:null,product:{id,name:"검수",amount:1}}),r=ai.buildResult({base,plan,parts});
  assert.equal(r.verified_count,plan.length);assert.ok(r.sections.every(s=>s.paragraphs[0].startsWith("계산 근거")));
  assert.equal((r.timeline||[]).length,ai.LEVELS[id].years);
  console.log(id,"calls",capture.length,"prompt UTF8 bytes",capture.reduce((n,b)=>n+Buffer.byteLength(JSON.stringify(b)),0),"max completion tokens",capture.reduce((n,b)=>n+b.max_completion_tokens,0));
 }
});
test("verified checkpoint persists, duplicate generation is skipped, corrupted and cross-order cache ignored",async()=>{
 const id="compatibility_connection",{e,plan}=make(id);const dir=fs.mkdtempSync("/tmp/compat-ai-qa-"),store=ai.createStore(dir);
 try{
  const cp=store.load("owner","order",id,{same:1},2027);const c=[];cp.parts[plan[0].id]=fakePart(plan[0].id);
  await ai.generate({client:fakeClient({capture:c}),productId:id,evidence:e,plan,checkpoint:cp,persist:x=>store.save("owner","order",x)});
  assert.equal(Object.keys(cp.parts).length,5);assert.ok(!c.some(b=>b.response_format.json_schema.schema.properties.sections.required.includes(plan[0].id)));
  const saved=store.load("owner","order",id,{same:1},2027);const calls=[];
  await ai.generate({client:fakeClient({capture:calls}),productId:id,evidence:e,plan,checkpoint:saved});
  assert.equal(calls.length,0);
  for(const args of [["other","order",id,{same:1},2027],["owner","other",id,{same:1},2027],["owner","order",id,{different:1},2027]])assert.equal(Object.keys(store.load(...args).parts).length,0);
  saved.parts[plan[0].id].reading="잘못된 결과";
  assert.equal(Object.keys(ai.verifiedParts(saved,plan,id,e.relationshipType)).length,4);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("partial failures preserve successful earlier pieces and never return incomplete report",async()=>{
 const id="compatibility_connection",{e,plan}=make(id),cp={parts:{},attempts:{}};cp.parts[plan[0].id]=fakePart(plan[0].id);
 await assert.rejects(ai.generate({client:fakeClient({fail:true}),productId:id,evidence:e,plan,checkpoint:cp}),/미완료/);
 assert.equal(Object.keys(cp.parts).length,1);
 assert.throws(()=>ai.buildResult({base:{},plan,parts:cp.parts}),/미검수/);
 const count=cp.attempts[plan[1].id];assert.equal(count,2);
 const result=await ai.generate({client:fakeClient(),productId:id,evidence:e,plan,checkpoint:cp});assert.equal(Object.keys(result).length,5);
});
