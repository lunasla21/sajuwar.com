const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {next,chartContext,topics}=require('../consultation-intake');
const {parseQuestion,validateAnswer}=require('../consultation_answer');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sajuwar-consultation-'));
process.env.SAJUWAR_DATA_DIR=dir;process.env.SAJUWAR_ADMIN_KEY='fake-test-key';process.env.SAJUWAR_CONSULTATION_TEST_ENABLED='true';process.env.OPENAI_API_KEY='fake-not-real';
const realFetch=global.fetch;let requests=[];
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
  const req=JSON.parse(init.body);requests.push(req);
  const data=JSON.parse(req.messages[1].content);
  const content=JSON.stringify({basis:data.evidence[1].source,reading:'현재 원국에서 확인한 아이템을 선택의 기준으로 삼되, 실제 능력을 사용할 환경이 있는지를 함께 살펴보는 것이 좋겠습니다.',reality:'새로운 사업을 준비하면서 비용과 시간을 얼마나 감당할 수 있는지 아직 확인이 필요합니다. 현재 상황부터 차근차근 구분해 보세요.',strategy:'현재 일을 유지하며 작게 시험하는 방법과 시간을 확보해 준비하는 방법을 비교해 보세요. 손실을 감당할 수 있는 범위를 먼저 정합니다.',mission:'오늘은 목표에 필요한 조건과 현재 갖춘 자원을 각각 적어 보고, 부담 없이 시험 가능한 활동을 직접 일정에 넣어 보세요.'});
  return new Response(JSON.stringify({id:'mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content}}]}),{status:200,headers:{'content-type':'application/json'}});
 }
 if(url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('External network blocked: '+url.hostname);
};
const {app}=require('../server');let server,origin;
before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));origin='http://127.0.0.1:'+server.address().port});
after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dir,{recursive:true,force:true})});
const q={topic:'money',concern:'새로운 사업을 준비할까요?',choice:'사업 방향을 고민해요',profile:{name:'DO-NOT-SEND-NAME',birth:'1997-09-01',time:'04:10',timeUnknown:true,gender:'male',calendarType:'solar',pillars:{day:'甲子'}}};
test('free guided dialogue distinguishes topics, checks choice, handles safety before upsell',()=>{
 for(const [topic,t] of Object.entries(topics)){assert.equal(next(topic,'고민입니다').ask,t.ask);assert.equal(next(topic,'고민입니다',t.options[1]).summary,t.label+' · '+t.options[1]);assert.ok(next(topic,'고민입니다','invalid').error);}
 assert.ok(next('money','죽고 싶어요').safe);assert.ok(next('other','').error);assert.ok(next('career','x'.repeat(501)).error);
 assert.deepEqual(chartContext({day:'甲子',month:'unknown'},{cards:[{stage:'item',title:'아이템',source:'일지 子 속 癸'}]}),{day:'甲子',month:'',item:'아이템',source:'일지 子 속 癸'});
});
test('private input validates date/time and strips names and spoofed pillars',()=>{
 assert.deepEqual(parseQuestion(q).profile,{birth:'1997-09-01',time:'12:00',timeUnknown:true,gender:'male',calendarType:'solar'});
 assert.equal(parseQuestion({...q,profile:{...q.profile,birth:'2001-02-29'}}),null);
 assert.equal(parseQuestion({...q,concern:'자살하고 싶어요'}),null);
 assert.equal(validateAnswer({basis:'fake'}, {cards:[{}, {source:'실제'}]},''),null);
});
async function post(body,key){const r=await realFetch(origin+'/api/consultation/preview-answer',{method:'POST',headers:{'content-type':'application/json',...(key?{'x-sajuwar-admin-key':key}:{})},body:JSON.stringify(body)});return [r.status,await r.json()];}
test('actual HTTP route denies unauthenticated/invalid calls, builds real calculated evidence with mock AI only, single test cap',async()=>{
 assert.equal((await post(q))[0],403);assert.equal((await post(q,'wrong'))[0],403);
 assert.equal((await post({...q,concern:'자살하고 싶어요'},'fake-test-key'))[0],400);assert.equal(requests.length,0);
 const [status,result]=await post(q,'fake-test-key');assert.equal(status,200);assert.equal(result.chargedCredits,0);assert.equal(result.mode,'admin-test');assert.equal(requests.length,1);
 const input=JSON.parse(requests[0].messages[1].content);assert.equal(input.timeUnknown,true);assert.equal(input.concern,q.concern);assert.equal(result.answer.basis,input.evidence[1].source);assert.match(input.evidence[2].source,/대운 미확정/);
 assert.doesNotMatch(JSON.stringify(requests[0]),/DO-NOT-SEND-NAME|04:10/);assert.equal(requests[0].max_tokens,1200);
 assert.equal((await post(q,'fake-test-key'))[0],429);assert.equal(requests.length,1);
 const source=await realFetch(origin+'/consultation_answer.js');assert.equal(source.status,404);
});
test('actual UI handler flow: question, clarification, summary, locked checkout, reset and no text execution',()=>{
 class Node{constructor(){this.children=[];this.handlers={};this.dataset={};this.textContent='';this.value='';this.hidden=false;}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}addEventListener(k,v){this.handlers[k]=v;}setAttribute(k,v){this[k]=v;}click(){this.handlers.click?.({preventDefault(){}});}}
 const ids=['swConsultLog','swConsultQuestion','swConsultOptions','swConsultSummary','swConsultLock','swConsultForm','swConsultChart','swConsultError','swConsultReset'];
 const nodes=Object.fromEntries(ids.map(id=>[id,new Node()]));
 const buttons=Object.keys(topics).map(topic=>Object.assign(new Node(),{dataset:{topic}}));
 const host={querySelector:s=>nodes[s.slice(1)],querySelectorAll:()=>buttons};
 global.document={createElement:()=>new Node()};
 try{
 const {mount}=require('../consultation-intake'),ui=mount(host);
 ui.reset({day:'甲子',month:'丙寅'},{cards:[{stage:'item',title:'아이템',source:'일지 子 속 癸'}]},'1');
 buttons[0].click();nodes.swConsultQuestion.value='새 사업을 고민하고 있어요 <img onerror=alert(1)>';
 nodes.swConsultForm.handlers.submit({preventDefault(){}});
 assert.equal(nodes.swConsultLog.children[1].textContent,'새 사업을 고민하고 있어요 <img onerror=alert(1)>');
 assert.equal(nodes.swConsultOptions.children.length,3);
 nodes.swConsultOptions.children[1].click();assert.equal(nodes.swConsultSummary.hidden,false);assert.equal(nodes.swConsultLock.hidden,false);
 ui.reset({day:'甲子',month:'丙寅'},{cards:[{stage:'item',title:'아이템',source:'일지 子 속 癸'}]},'1');
 assert.equal(nodes.swConsultSummary.hidden,false); // Deep AI refresh does not interrupt a conversation.
 ui.reset({day:'乙丑',month:'丁卯'},null,'2');assert.equal(nodes.swConsultSummary.hidden,true);assert.equal(nodes.swConsultLock.hidden,true);assert.equal(nodes.swConsultLog.children.length,1);
 nodes.swConsultQuestion.value='자살하고 싶어요';nodes.swConsultForm.handlers.submit({preventDefault(){}});
 assert.equal(nodes.swConsultLock.hidden,true);assert.match(nodes.swConsultLog.children.at(-1).textContent,/긴급전화/);
 nodes.swConsultReset.click();assert.equal(nodes.swConsultLog.children.length,1);
 }finally{delete global.document;}
});
