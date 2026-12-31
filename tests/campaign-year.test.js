const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'sajuwar-deep-annual-'));
process.env.SAJUWAR_DATA_DIR=dataDir;process.env.OPENAI_API_KEY='test-only-mock';process.env.SAJUWAR_ORDER_WEBHOOK_URL='';
const realFetch=global.fetch,calls=[];
let failChapter=0,failMonth='',gate=null,gatePromise=null;
const fields=['analysis','weapon_explanation','opportunity','caution','action'];
const mockBase=Array.from({length:13},(_,i)=>(i+1)+'. 이전 연간 원문 '+(i+1)+'\n이전 연간 분석 '+(i+1)).join('\n\n');
function bodyFor(n,prompt){
 const plan=JSON.parse(prompt.split('[고정 근거 슬롯]\n')[1]);
 return {blocks:Object.fromEntries(plan.map((b,i)=>[b.slot,Object.fromEntries(['interpretation','condition','action','caution'].map((k,j)=>[k,n===failChapter?'짧은 오류':('테스트 장 '+n+' 검증 슬롯 '+(i+1)+' 항목 '+(j+1)+'에서는 생활 속 선택을 구체적으로 설명하고 조건과 현실 적용 및 완료 기준을 구분합니다. ').repeat(7)]))]))};
}
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
  const req=JSON.parse(init.body),prompt=req.messages.at(-1).content,kind=req.response_format?.json_schema?.name;
  let result;
  if(kind==='annual_fact_locked_chapter'){
   const n=Number(prompt.split('[이번 장]\n').at(-1).match(/^\d+/)[0]);
   calls.push({type:'chapter',n,prompt,model:req.model,effort:req.reasoning_effort,max:req.max_completion_tokens});
   if(gatePromise){const promise=gatePromise;gatePromise=null;await promise;}
   result=JSON.stringify(bodyFor(n,prompt));
  }else if(kind==='annual_monthly_verified'){
   const fact=JSON.parse(prompt.split('[검증 월운 자료]\n')[1]);const ids=fact.map(v=>v.id);
   calls.push({type:'months',ids,prompt,model:req.model,effort:req.reasoning_effort,max:req.max_completion_tokens});
   result=JSON.stringify({months:Object.fromEntries(fact.filter(m=>m.id!==failMonth).map(m=>[m.id,{source_id:m.sources[0].id,weapon_id:m.weapons[0]?.id||'none',...Object.fromEntries(fields.map((k,j)=>[k,'검증 '+m.id+'번째 월 '+(j+1)+'번째 항목으로 월마다 실제 근거와 행동을 구분하여 충분한 길이로 작성한 모의 문장입니다.']))}]))});
  }else{calls.push({type:'legacy',prompt});result=mockBase;}
  return new Response(JSON.stringify({id:'mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:result}}]}),{status:200,headers:{'content-type':'application/json'}});
 }
 if(url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('Unexpected external call');
};
const {app}=require('../server'),{createOrderStore,PRODUCTS}=require('../order_store'),{createUserStore}=require('../user_store'),deep=require('../annual_deep_report');
test('async annual 13 chapters + 12 months, idempotence, interrupted chapter/group resume, old cache and 2026 campaign preserved',async t=>{
 const api=app.listen(0,'127.0.0.1');await new Promise(r=>api.once('listening',r));const origin='http://127.0.0.1:'+api.address().port;
 t.after(async()=>{await new Promise(r=>{api.close(r);api.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dataDir,{recursive:true,force:true})});
 const orders=createOrderStore(dataDir),users=createUserStore(dataDir);
 const user=users.signup({name:'Annual QA',email:'annual@example.test',phone:'01012345678',password:'test-password'}),other=users.signup({name:'Other QA',email:'other@example.test',phone:'01012345679',password:'test-password'});
 const headers={'content-type':'application/json',authorization:'Bearer '+user.token};
 const profile={name:'Annual QA',birth:'1990-01-01',time:'12:00',gender:'female',calendarType:'solar',timeUnknown:false,birthCountry:'KR',birthRegion:'서울'};
 const payload={user_id:user.user.id,name:user.user.name,email:user.user.email,phone:user.user.phone,product_id:'premium_ai_report',report_profile:profile,amount:9900,campaign_year:1900};
 function create(p){const o=orders.createBankTransferOrder({...payload,report_profile:p});orders.activatePurchase(o);return o;}
 async function status(o,h=headers){const r=await realFetch(origin+'/api/annual-job?order_id='+o.id,{headers:h});return {status:r.status,data:await r.json()};}
 async function start(o,p){return realFetch(origin+'/api/annual-job',{method:'POST',headers,body:JSON.stringify({...p,order_id:o.id})});}
 async function wait(o){for(let i=0;i<300;i++){const s=await status(o);assert.equal(s.status,200);if(s.data.state!=='running')return s.data;await new Promise(r=>setTimeout(r,10));}throw Error('job timeout');}
 async function runDirect(o,p){const r=await realFetch(origin+'/analyze',{method:'POST',headers,body:JSON.stringify({...p,paidReport:true,product_id:'premium_ai_report',order_id:o.id,campaign_year:2099})});assert.equal(r.status,200);return r.json();}
 const fresh=create(profile);assert.equal(fresh.campaign_year,2027);assert.equal((await status(fresh)).data.state,'idle');
 const denied=await status(fresh,{'content-type':'application/json',authorization:'Bearer '+other.token});assert.equal(denied.status,403);
 gatePromise=new Promise(r=>gate=r);
 const first=await start(fresh,profile);assert.equal(first.status,202);assert.equal((await first.json()).total,25);
 const duplicate=await start(fresh,profile);assert.equal(duplicate.status,202);assert.equal((await duplicate.json()).state,'running');gate();
 const done=await wait(fresh);assert.equal(done.state,'done');assert.equal(done.completed,25);assert.equal(calls.filter(c=>c.type==='chapter').length,13);assert.equal(calls.filter(c=>c.type==='months').length,3);assert.ok(calls.every(c=>c.model==='gpt-6.2-sol'&&c.effort==='medium'&&c.max===(c.type==='chapter'?8000:6000)));
 const result=orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:fresh.id}).response;
 assert.equal(result.analysis_revision,deep.REVISION);assert.equal(result.verified_chapter_count,13);assert.equal((result.result.match(/\[판단 근거\]/g)||[]).length,78);assert.equal(result.campaign_year,2027);assert.equal(result.annual_monthly.months.length,12);assert.match(result.result,/14\. 2027년 12개월 월별 전선 전략/);assert.equal(result.annual_monthly.months[0].ganji,'壬寅');assert.equal(result.annual_monthly.months.at(-1).endKst,'2028-02-04 16:31');
 assert.match(calls[0].prompt,/2027년 丁未/);assert.equal((await runDirect(fresh,profile)).analysis_revision,deep.REVISION);assert.equal(calls.length,16);
 assert.equal((await start(fresh,profile)).status,200);assert.equal(calls.length,16);
 // Legacy campaign year is still derived from original order and uses the original generation path.
 const lp={...profile,name:'Legacy QA',birth:'1990-01-02'},legacy=orders.createBankTransferOrder({...payload,report_profile:lp});
 orders.updateOrder(legacy.id,o=>{const {campaign_year,...rest}=o;return {...rest,ordered_at:'2026-12-20T12:00:00Z'}});orders.activatePurchase(orders.findOrder(legacy.id));
 assert.equal((await status(legacy)).data.supported,false);
 const old=await runDirect(legacy,lp);assert.equal(old.campaign_year,2026);assert.equal(old.sewoon.list[0].ganji,'丙午');assert.equal(old.annual_monthly,undefined);assert.equal(calls.at(-1).type,'legacy');
 // Failed chapter saves good siblings; the next request only generates missing chapters.
 const p2={...profile,name:'Interrupted QA',birth:'1990-01-03'},o2=create(p2);let before=calls.length;failChapter=2;
 assert.equal((await start(o2,p2)).status,202);const failed=await wait(o2);assert.equal(failed.state,'failed');assert.equal(failed.completed,2);assert.deepEqual(calls.slice(before).map(c=>c.n).sort(),[1,2,2,3]);assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:o2.id}),null);
 const cp=deep.createCheckpointStore(dataDir).load(user.user.id+':'+o2.id,orders.getPurchase({user_id:user.user.id,product_id:'premium_ai_report',order_id:o2.id}).report_profile,2027);assert.equal(deep.countParts(cp),2);
 failChapter=0;before=calls.length;assert.equal((await start(o2,p2)).status,202);assert.equal((await wait(o2)).state,'done');assert.equal(calls.slice(before).filter(c=>c.type==='chapter').length,11);assert.ok(!calls.slice(before).some(c=>c.n===1||c.n===3));
 // Existing 2027 cache stays unchanged through a failed month group; retry only the failed group.
 const p3={...profile,name:'Cached QA',birth:'1990-01-04'},o3=create(p3),previous={result:mockBase,product_id:'premium_ai_report',campaign_year:2027,calculator_version:'manseryeok-2.0.0',pillars:result.pillars,daewoon:result.daewoon,sewoon:result.sewoon};
 orders.ensureReportProfileAccess({user_id:user.user.id,product_id:'premium_ai_report',order_id:o3.id,profile:p3});
 orders.saveReportCache({user_id:user.user.id,product_id:'premium_ai_report',profile:p3,response:previous});
 failMonth='M05';before=calls.length;assert.equal((await start(o3,p3)).status,202);const monthFailure=await wait(o3);assert.equal(monthFailure.state,'failed');assert.equal(monthFailure.completed,21);assert.equal(calls.slice(before).filter(c=>c.type==='chapter').length,13);assert.equal(calls.slice(before).filter(c=>c.type==='months').length,4);assert.deepEqual(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:o3.id}).response,previous);
 failMonth='';before=calls.length;assert.equal((await start(o3,p3)).status,202);assert.equal((await wait(o3)).state,'done');assert.equal(calls.length-before,1);assert.deepEqual(calls.at(-1).ids,['M05','M06','M07','M08']);
 const updated=orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:o3.id}).response;assert.equal(updated.analysis_revision,deep.REVISION);
 const wrong=await start(o3,{...p3,birth:'2000-01-01'});assert.equal(wrong.status,403); // wrong birth profile cannot regenerate a finished order
 const wrongOrder=await realFetch(origin+'/api/annual-job',{method:'POST',headers:{...headers,authorization:'Bearer '+other.token},body:JSON.stringify({...p3,order_id:o3.id})});assert.equal(wrongOrder.status,403);
 const catalog=await(await realFetch(origin+'/api/products')).json();assert.equal(catalog.products.find(x=>x.id==='premium_ai_report').amount,9900);assert.equal(PRODUCTS.premium_ai_report.campaign_year,2027);
});
