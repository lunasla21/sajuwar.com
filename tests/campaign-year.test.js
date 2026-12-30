const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'sajuwar-campaign-'));
process.env.SAJUWAR_DATA_DIR=dataDir;process.env.OPENAI_API_KEY='test-only-no-real-key';process.env.SAJUWAR_ORDER_WEBHOOK_URL='';
const realFetch=global.fetch,requests=[];
global.fetch=async(input,init)=>{
 const url=new URL(typeof input==='string'?input:input.url||String(input));
 if(url.hostname==='api.openai.com'){
  const body=JSON.parse(init.body);requests.push(body);
  return new Response(JSON.stringify({id:'mock',object:'chat.completion',created:0,model:'gpt-4.1-mini',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'모의 연간 전선 전략서'}}]}),{status:200,headers:{'content-type':'application/json'}});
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
 const o=await run(old,previousProfile);assert.equal(o.campaign_year,2026);assert.equal(o.sewoon.list[0].ganji,'丙午');assert.equal(requests.length,2);
 assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:fresh.id}).response.campaign_year,2027);
 assert.equal(orders.getReportCache({user_id:user.user.id,product_id:'premium_ai_report',order_id:old.id}).response.campaign_year,2026);
 const html=await (await realFetch(origin+'/')).text();assert.match(html,/2027년 작전 열기/);assert.doesNotMatch(html,/2026 작전 열기|2026 YEARLY CAMPAIGN|2026 연간 전선 전략서/);
});
