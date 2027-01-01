const assert=require("node:assert/strict"),fs=require("node:fs"),{after,before,test}=require("node:test");
const dir=fs.mkdtempSync("/tmp/compat-ai-route-"),admin="local-test-only";
Object.assign(process.env,{SAJUWAR_DATA_DIR:dir,SAJUWAR_ADMIN_KEY:admin,SAJUWAR_BANK_NAME:"QA",SAJUWAR_BANK_ACCOUNT:"00000000",SAJUWAR_BANK_HOLDER:"QA",SAJUWAR_ORDER_WEBHOOK_URL:"",OPENAI_API_KEY:"test-fake-key-not-real",SAJUWAR_COMPATIBILITY_AI_ENABLED:"true"});
const {FIELDS,LEVELS}=require("../compatibility_ai");
let calls=0,serial=0;
const sentence="구체적인 상황에서는 각자가 원하는 도움과 책임 범위를 직접 확인하고 공동의 대응 계획을 기록한 뒤 실천 결과를 조정합니다. 서로 다른 환경에 적응하기 위한 선택지를 검토하면서 일방적으로 부담을 맡기는 방식 대신 상호 존중을 유지합니다.";
const makePart=id=>Object.fromEntries(FIELDS.map((k,i)=>[k,(i===0?"첫 번째 사람은 역할을 살피고 두 번째 사람은 의견을 정리합니다. ":"")+Array.from({length:4},()=>sentence.split(". ").map(s=>"검수용 qa"+(++serial).toString(36)+"의 상황에서 "+s.replace(/\.$/,"")+".").join(" ")).join(" ")]));
const openaiPath=require.resolve("openai");require("openai");
require.cache[openaiPath].exports=class MockOpenAI{constructor(){this.chat={completions:{create:async body=>{calls++;const ids=body.response_format.json_schema.schema.properties.sections.required;await new Promise(r=>setTimeout(r,10));return{choices:[{finish_reason:"stop",message:{content:JSON.stringify({sections:Object.fromEntries(ids.map(id=>[id,makePart(id)]))})}}]};}}};}};
const {app}=require("../server");
let origin,server;
before(async()=>{server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));origin="http://127.0.0.1:"+server.address().port;});
after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections();});fs.rmSync(dir,{recursive:true,force:true});});
async function req(route,{token,body,adminAction=false}={}){
 const response=await fetch(origin+route,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(adminAction?{"X-Sajuwar-Admin-Key":admin}:{})},body:body?JSON.stringify(body):undefined});
 let data;try{data=await response.json();}catch{}return {status:response.status,data,cache:response.headers.get("cache-control")};
}
async function signup(name){const r=await req("/api/auth/signup",{body:{name,email:name+"@example.com",phone:"01012345678",password:"test-password"}});assert.equal(r.status,200);return r.data.token;}
const profile={relationshipType:"사업 궁합",people:[{name:"테스트 A",birth:"2000-05-02",time:"14:00",gender:"male",calendarType:"solar"},{name:"테스트 B",birth:"2000-05-11",time:"14:00",gender:"female",calendarType:"solar"}]};
test("all paid SKUs generate in account-scoped jobs, same-order cache, old route and prices remain",async()=>{
 const buyer=await signup("compatowner"),other=await signup("compatother");
 for(const product_id of Object.keys(LEVELS)){
  const purchase=await req("/api/orders/bank-transfer",{token:buyer,body:{product_id,compatibility_profile:profile,terms_accepted:true}});assert.equal(purchase.status,200);
  const order_id=purchase.data.order.id,body={product_id,order_id},query="?"+new URLSearchParams(body);
  assert.equal((await req("/api/compatibility/ai"+query)).status,401);
  assert.equal((await req("/api/compatibility/ai"+query,{token:other})).status,403);
  assert.equal((await req("/api/compatibility/ai",{token:buyer,body})).status,403);
  await req("/api/admin/orders/"+order_id+"/confirm",{body:{},adminAction:true});
  const initial=await req("/api/compatibility/ai"+query,{token:buyer});assert.equal(initial.data.state,"idle");assert.match(initial.cache,/no-store/);
  const previous=calls;
  const start=await req("/api/compatibility/ai",{token:buyer,body:{...body,profile:{relationshipType:"결혼 궁합"}}});assert.equal(start.status,202);
  assert.equal((await req("/api/compatibility/ai",{token:buyer,body})).data.state,"running");
  let r;for(let i=0;i<250;i++){r=await req("/api/compatibility/ai"+query,{token:buyer});if(r.data.state!=="running")break;await new Promise(r=>setTimeout(r,10));}
  assert.equal(r.data.state,"done",JSON.stringify(r.data));assert.equal(r.data.report.verified_count,LEVELS[product_id].chapters+LEVELS[product_id].years);
  assert.equal(r.data.report.relationshipType,"사업 궁합");assert.equal(r.data.report.people[0].name,"테스트 A");assert.equal(r.data.report.product.id,product_id);
  const count=calls;assert.ok(count>previous);
  assert.equal((await req("/api/compatibility/ai",{token:buyer,body})).data.state,"done");assert.equal(calls,count);
  const legacy=await req("/api/compatibility/report"+query,{token:buyer});assert.equal(legacy.status,200);assert.equal(legacy.data.analysis_revision,undefined);
  await req("/api/admin/orders/"+order_id+"/revoke",{body:{},adminAction:true});assert.equal((await req("/api/compatibility/ai"+query,{token:buyer})).status,403);
 }
 for(const route of ["/compatibility_ai.js","/compatibility_ai_routes.js","/data/compatibility-ai/sample.json"]){const r=await fetch(origin+route);assert.equal(r.status,404);}
});
