const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),crypto=require("node:crypto");
const webPush=require("web-push");
const {createAdminPush,parseSubscription}=require("../admin_push");
const subFor=(id)=>{const e=crypto.createECDH("prime256v1");e.generateKeys();return {endpoint:"https://web.push.apple.com/example-"+id,keys:{p256dh:e.getPublicKey().toString("base64url"),auth:crypto.randomBytes(16).toString("base64url")}}};
test("admin push allowlists endpoint, encrypts, sends each newly reported transfer once and survives restart",async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-push-test-"));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 let clock=Date.parse("2026-12-30T02:00:00Z"), orders=[], calls=[], fail=0;
 const mock={generateVAPIDKeys:webPush.generateVAPIDKeys,sendNotification:async(sub,payload,options)=>{
   // Real library constructs an encrypted Web Push request, but no network call.
   const req=webPush.generateRequestDetails(sub,payload,options);
   assert.equal(req.headers["Content-Encoding"],"aes128gcm");assert.ok(req.headers.Authorization.startsWith("vapid "));
   assert.equal(req.body.includes(Buffer.from("SENSITIVE")),false);
   calls.push({payload:JSON.parse(payload),topic:options.topic});
   if(fail)throw Object.assign(Error("mock failure"),{statusCode:fail});
   return {statusCode:201};
 }};
 function make(){return createAdminPush({dataDir:dir,listOrders:()=>orders,webPush:mock,now:()=>clock,logger:{error(){}}});}
 let m=make();
 const sub=subFor("1");
 assert.throws(()=>parseSubscription({...sub,endpoint:"https://127.0.0.1/internal"}),/지원/);
 assert.throws(()=>parseSubscription({...sub,endpoint:"https://web.push.apple.com.evil.test/path"}),/지원/);
 assert.throws(()=>parseSubscription({...sub,endpoint:"https://abc:xyz@web.push.apple.com/path"}),/지원/);
 const key=m.info().publicKey; const device=m.subscribe(sub).deviceId;
 assert.equal(m.subscribe(sub).deviceId,device);assert.equal(m.info().devices,1);
 clock+=1000;
 orders.push({id:"old",status:"입금대기",payment_method:"bank_transfer",deposit_marked_at:new Date(clock-5000).toISOString()});
 orders.push({id:"notreported",status:"입금대기",payment_method:"bank_transfer",deposit_marked_at:null});
 orders.push({id:"card",status:"입금대기",payment_method:"inicis",deposit_marked_at:new Date(clock).toISOString()});
 orders.push({id:"confirmed",status:"확인완료",payment_method:"bank_transfer",deposit_marked_at:new Date(clock).toISOString()});
 orders.push({id:"new",status:"입금대기",payment_method:"bank_transfer",deposit_marked_at:new Date(clock).toISOString(),user_name:"SENSITIVE",phone:"SENSITIVE",email:"SENSITIVE"});
 await Promise.all([m.flush(),m.flush()]);
 assert.equal(calls.length,1);assert.match(calls[0].payload.title,/입금 확인 요청/);
 assert.equal(JSON.stringify(calls[0]).includes("SENSITIVE"),false);
 assert.equal(JSON.stringify(calls[0]).includes('"new"'),false);
 m=make();assert.equal(m.info().publicKey,key);await m.flush();assert.equal(calls.length,1);
 clock+=1000;orders.push({id:"retry",status:"입금대기",payment_method:"bank_transfer",deposit_marked_at:new Date(clock).toISOString()});
 fail=503;await m.flush();assert.equal(calls.length,2);await m.flush();assert.equal(calls.length,2);
 clock+=61000;fail=0;await m.flush();assert.equal(calls.length,3);assert.equal(calls[1].topic,calls[2].topic);
 await m.test(device);assert.match(calls.at(-1).payload.title,/테스트/);await assert.rejects(m.test(device),/10초/);
 fail=410;clock+=1000;orders.push({id:"expired",status:"입금대기",payment_method:"bank_transfer",deposit_marked_at:new Date(clock).toISOString()});
 await m.flush();assert.equal(m.info().devices,0);
 const mode=fs.statSync(path.join(dir,".admin-push","state.json")).mode&0o777;
 assert.equal(mode,0o600);
});
test("production routes require header-only admin auth, expose no private push state and preserve order status",async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"sw-push-http-"));process.env.SAJUWAR_DATA_DIR=dir;process.env.SAJUWAR_ADMIN_KEY="synthetic-local-key";process.env.OPENAI_API_KEY="";
 process.env.SAJUWAR_BANK_NAME="test";process.env.SAJUWAR_BANK_ACCOUNT="000";process.env.SAJUWAR_BANK_HOLDER="test";
 const pushModule=require("../admin_push");const originalFactory=pushModule.createAdminPush;const delivered=[];
 pushModule.createAdminPush=options=>originalFactory({...options,webPush:{generateVAPIDKeys:webPush.generateVAPIDKeys,sendNotification:async(sub,payload,options)=>{webPush.generateRequestDetails(sub,payload,options);delivered.push(JSON.parse(payload));return {statusCode:201};}}});
 const {app}=require("../server");pushModule.createAdminPush=originalFactory;const server=app.listen(0,"127.0.0.1");await new Promise(r=>server.once("listening",r));
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});fs.rmSync(dir,{recursive:true,force:true})});
 const origin="http://127.0.0.1:"+server.address().port;
 const get=(p,headers={})=>fetch(origin+p,{headers});
 assert.equal((await get("/api/admin/push/info")).status,403);
 assert.equal((await get("/api/admin/push/info?adminKey=synthetic-local-key")).status,403);
 const header={"x-sajuwar-admin-key":"synthetic-local-key"};
 const r=await get("/api/admin/push/info",header);assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");
 const info=await r.json();assert.equal(info.pending,0);assert.equal(info.devices,0);assert.ok(info.publicKey);assert.equal(info.privateKey,undefined);
 for(const p of ["/admin-notify/","/admin-notify/sw.js","/admin-notify/manifest.webmanifest","/admin-notify/icon-180.png"]){assert.equal((await get(p)).status,200,p)}
 assert.equal((await get("/admin_push.js")).status,404);
 assert.equal((await get("/data/.admin-push/state.json")).status,404);
 const sub=subFor("unreachable");
 const post=(p,b,h={})=>fetch(origin+p,{method:"POST",headers:{"Content-Type":"application/json",...h},body:JSON.stringify(b)});
 assert.equal((await post("/api/admin/push/subscribe",sub)).status,403);
 assert.equal((await post("/api/admin/push/subscribe",{...sub,endpoint:"https://example.com/"},header)).status,400);
 // Simulated device; provider request is encrypted locally, never sent externally.
 assert.equal((await post("/api/admin/push/test",{deviceId:"notfound"},header)).status,404);
 const accepted=await post("/api/admin/push/subscribe",sub,header);assert.equal(accepted.status,200);
 const {deviceId}=await accepted.json();
 const {createUserStore}=require("../user_store");
 const user=createUserStore(dir).signup({name:"Local QA",email:"localqa@example.com",phone:"01000000000",password:"local-qa-password"});
 const auth={"Authorization":"Bearer "+user.token};
 const create=await post("/api/orders/bank-transfer",{product_id:"premium_report",terms_accepted:true,report_profile:{name:"Local QA",birth:"1990-01-01",time:"12:00",gender:"female",calendarType:"solar"}},auth);
 assert.equal(create.status,200);const {order}=await create.json();assert.equal(delivered.length,0);
 // The customer's payment report, not order creation, triggers the alert.
 const report=()=>post("/api/orders/"+order.id+"/deposit-complete",{depositor_name:"Local QA"},auth);
 const reported=await report();assert.equal(reported.status,200);assert.equal((await reported.json()).order.status,"입금대기");
 await new Promise(r=>setTimeout(r,30));assert.equal(delivered.length,1);assert.match(delivered[0].title,/입금 확인 요청/);
 assert.equal((await report()).status,200);await new Promise(r=>setTimeout(r,30));assert.equal(delivered.length,1);
 const count=await (await get("/api/admin/push/info",header)).json();assert.equal(count.pending,1);assert.equal(count.devices,1);
 assert.equal((await post("/api/admin/push/test",{deviceId},header)).status,200);assert.equal(delivered.length,2);
 assert.equal((await post("/api/admin/push/unsubscribe",{deviceId},header)).status,200);
 assert.equal((await (await get("/api/admin/push/info",header)).json()).devices,0);
});
