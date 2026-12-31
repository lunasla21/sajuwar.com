const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'sajuwar-campaign-'));
process.env.SAJUWAR_DATA_DIR=dataDir;process.env.OPENAI_API_KEY='test-only-no-real-key';process.env.SAJUWAR_ORDER_WEBHOOK_URL='';
const realFetch=global.fetch,requests=[];
const fields=['analysis','weapon_explanation','opportunity','caution','action'];
let omitMonth=false;
const mockMonthly=facts=>({months:Object.fromEntries(facts.slice(0,omitMonth?11:12).map((m,i)=>[m.id,{source_id:m.sources[0].id,weapon_id:m.weapons[0]?.id||'none',...Object.fromEntries(fields.map((k,j)=>[k,'모의 검증 '+(i+1)+'번째 달 '+(j+1)+'번째 항목입니다. 해당 월의 조건에 맞추어 실제 상담 내용을 작성할 자리를 구분합니다.']))}]))});
const mockBase=Array.from({length:13},(_,i)=>(i+1)+'. 기존 연간 원문 '+(i+1)+'\n기존 연간 분석 모의 본문 '+(i+1)).join('\n\n');
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
  const body=JSON.parse(init.body);requests.push(body);
  return new Response(JSON.stringify({id:'mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:body.response_format?JSON.stringify(mockMonthly(JSON.parse(body.messages.at(-1).content.split('[검증 월운 자료]\n')[1]))):mockBase}}]}),{status:200,headers:{'content-type':'application/json'}});
 }
 if(url.hostname==='127.0.0.1')return realFetch(input,init);
 throw Error('Unexpected external call');
};
const {app}=require('../server'),{createOrderStore,PRODUCTS}=require('../order_store'),{createUserStore}=require('../user_store');
test('new 2027 annual campaign is server-owned; old 2026 order and cached year stay intact; report generation uses correct target',async t=>{
 const api=app.listen(0,'127.0.0.1');await new Promise(r=>api.once('listening',r));const origin='http://127.0.0.1:'+api.address().port;
 t.after(async()=>{await new Promise(r=>{api.close(r);api.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dataDir,{recursive:true,force:true})});
 const catalog=await (await realFetch(origin+'/api/products')).json();assert.equal(catalog.products.find(x=>x.id==='premium_ai_report').campaign_year,2027);assert.equal(PRODUCTS.premium_ai_report.amount,9900);
 const orders=createOrderStore(dataDir),users=createUserStore(dataDir);
 const user=users.signup({name:'Annual QA',email:'annual@example.test',phone:'01012345678',password:'test-password'});
 const profile={name:'Annual QA',birth:'1990-01-01',time:'12:00',gender:'female',calendarType:'solar'};
 const payload={user_id:user.user.id,name:user.user.name,email:user.user.email,phone:user.user.phone,product_id:'premium_ai_report',report_profile:profile,amount:9900,campaign_year:1900};
 const fresh=orders.createBankTransferOrder(payload);assert.equal(fresh.campaign_year,2027);
 orders.activatePurchase(fresh);
 const previousProfile={...profile,name:'Legacy QA',birth:'1990-01-02'};
 const old=orders.createBankTransferOrder({...payload,report_profile:previousProfile});orders.updateOrder(old.id,o=>{const {campaign_year,...rest}=o;return {...rest,ordered_at:'2026-12-20T12:00:00Z'}});
 orders.activatePurchase(orders.findOrder(old.id));assert.equal(orders.findOrder(old.id).campaign_year,undefined);
 async function run(order,profile){const response=await realFetch(origin+'/analyze',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+user.token},body:JSON.stringify({...profile,paidReport:true,product_id:'premium_ai_report',order_id:order.id,campaign_year:2099})});assert.equal(response.status,200);return response.json();}
 const n=await run(fresh,profile);assert.equal(n.campaign_year,2027);assert.equal(n.sewoon.list[0].ganji,'丁未');assert.match(requests[0].messages.at(-1).content,/2027년 연간 전선 전략서: 丁未/);assert.match(requests[0].messages.at(-1).content,/입춘부터 다음 입춘 전까지/);
 const o=await run(old,previousProfile);assert.equal(o.campaign_year,2026);assert.equal(o.sewoon.list[0].ganji,'丙午');assert.equal(requests.length,3);assert.equal(n.annual_monthly.months.length,12);assert.equal(n.annual_monthly.months[0].ganji,'壬寅');assert.equal(n.annual_monthly.months.at(-1).ganji,'癸丑');assert.equal(n.annual_monthly.months[0].startKst,'2027-02-04 10:46');assert.equal(n.annual_monthly.months.at(-1).endKst,'2028-02-04 16:31');assert.equal(o.annual_monthly,undefined);assert.match(n.result,/14\. 2027년 12개월 월별 전선 전략/);
 const reOpened=await run(fresh,profile);assert.equal(requests.length,3);assert.deepEqual(reOpened.annual_monthly,n.annual_monthly);
 assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:fresh.id}).response.campaign_year,2027);
 assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:old.id}).response.campaign_year,2026);
 const upgradeProfile={...profile,name:'Cached QA',birth:'1990-01-03'};
 const upgrade=orders.createBankTransferOrder({...payload,report_profile:upgradeProfile});orders.activatePurchase(upgrade);
 orders.ensureReportProfileAccess({user_id:user.user.id,product_id:'premium_ai_report',order_id:upgrade.id,profile:upgradeProfile});
 const existing={result:mockBase,product_id:'premium_ai_report',campaign_year:2027,calculator_version:'manseryeok-2.0.0',pillars:n.pillars,daewoon:n.daewoon,sewoon:n.sewoon};
 orders.saveReportCache({user_id:user.user.id,product_id:'premium_ai_report',profile:upgradeProfile,response:existing});
 omitMonth=true;
 const failed=await realFetch(origin+'/analyze',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+user.token},body:JSON.stringify({...upgradeProfile,paidReport:true,product_id:'premium_ai_report',order_id:upgrade.id})});
 assert.equal(failed.status,503);assert.equal(requests.length,4);assert.deepEqual(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:upgrade.id}).response,existing);
 omitMonth=false;const updated=await run(upgrade,upgradeProfile);assert.equal(requests.length,5);assert.ok(updated.result.startsWith(mockBase+'\n\n'));assert.equal(updated.annual_monthly.months.length,12);
 assert.deepEqual(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:upgrade.id}).response,updated);
 const denied=await realFetch(origin+'/analyze',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+user.token},body:JSON.stringify({...upgradeProfile,name:'Other profile',paidReport:true,product_id:'premium_ai_report',order_id:upgrade.id})});assert.equal(denied.status,403);assert.equal(requests.length,5);
 const pendingProfile={...profile,name:'Pending QA',birth:'1990-01-04'};
 const pending=orders.createBankTransferOrder({...payload,report_profile:pendingProfile});orders.activatePurchase(pending);
 omitMonth=true;const pendingFailure=await realFetch(origin+'/analyze',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+user.token},body:JSON.stringify({...pendingProfile,paidReport:true,product_id:'premium_ai_report',order_id:pending.id})});assert.equal(pendingFailure.status,503);assert.equal(requests.length,7);assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:pending.id}),null);
 omitMonth=false;const resumed=await run(pending,pendingProfile);assert.equal(requests.length,8);assert.ok(requests.at(-1).response_format);assert.equal(resumed.annual_monthly.months.length,12);
 const html=await (await realFetch(origin+'/')).text();assert.match(html,/2027년 작전 열기/);assert.doesNotMatch(html,/2026 작전 열기|2026 YEARLY CAMPAIGN|2026 연간 전선 전략서/);
});
