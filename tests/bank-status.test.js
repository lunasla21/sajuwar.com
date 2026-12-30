const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'sajuwar-bank-status-'));
Object.assign(process.env,{SAJUWAR_DATA_DIR:dataDir,OPENAI_API_KEY:'test-only',SAJUWAR_ADMIN_KEY:'fixture-key',SAJUWAR_ORDER_WEBHOOK_URL:'',SAJUWAR_BANK_NAME:'Test Bank',SAJUWAR_BANK_ACCOUNT:'000-000',SAJUWAR_BANK_HOLDER:'QA'});
const realFetch=global.fetch;
global.fetch=(input,init)=>{if(new URL(String(input)).hostname==='127.0.0.1')return realFetch(input,init);throw Error('Unexpected external request')};
const {app}=require('../server'),{createOrderStore}=require('../order_store'),{createUserStore}=require('../user_store');
test('receipt follows real bank confirmation, verifies exact purchase and refuses other users/card orders',async t=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});global.fetch=realFetch;fs.rmSync(dataDir,{recursive:true,force:true})});
 const users=createUserStore(dataDir), orders=createOrderStore(dataDir);
 const a=users.signup({name:'QA',email:'a@example.test',phone:'01000000000',password:'qa-password'}), b=users.signup({name:'QA2',email:'b@example.test',phone:'01000000001',password:'qa-password'});
 const payload={product_id:'premium_report',terms_accepted:true,report_profile:{name:'Private QA',birth:'1990-01-01',time:'12:00',gender:'female',calendarType:'solar'}};
 async function req(url,{token,admin,body}={}){const headers={};if(token)headers.authorization='Bearer '+token;if(admin)headers['x-sajuwar-admin-key']=admin;if(body!==undefined)headers['content-type']='application/json';const r=await realFetch(origin+url,{headers,...(body!==undefined?{method:'POST',body:JSON.stringify(body)}:{})});return {status:r.status,cache:r.headers.get('cache-control'),data:await r.json()}}
 const created=await req('/api/orders/bank-transfer',{token:a.token,body:payload});assert.equal(created.status,200);const id=created.data.order.id;
 const receipt='/api/orders/'+id+'/bank-status',admin='/api/admin/orders/'+id;
 const initial=await req(receipt,{token:a.token});assert.equal(initial.data.order.status,'입금대기');assert.equal(initial.data.active,false);assert.equal(initial.cache,'no-store');assert.equal(initial.data.order.report_profile,undefined);assert.equal(initial.data.order.email,undefined);
 assert.equal((await req(receipt)).status,401);assert.equal((await req(receipt,{token:b.token})).status,404);
 assert.equal((await req('/api/orders/'+id+'/deposit-complete',{token:a.token,body:{depositor_name:'QA'}})).status,200);
 const reported=await req(receipt,{token:a.token});assert.ok(reported.data.order.deposit_marked_at);assert.equal(reported.data.active,false);
 assert.equal((await req(admin+'/confirm',{token:a.token,body:{}})).status,403);
 assert.equal((await req(admin+'/confirm',{admin:'fixture-key',body:{}})).status,200);
 const confirmed=await req(receipt,{token:a.token});assert.equal(confirmed.data.order.status,'확인완료');assert.equal(confirmed.data.active,true);
 assert.equal((await req(admin+'/confirm',{admin:'fixture-key',body:{}})).data.duplicate,true);
 assert.equal(orders.listPurchases().length,1);
 assert.equal((await req(admin+'/revoke',{admin:'fixture-key',body:{}})).status,200);
 assert.equal((await req(receipt,{token:a.token})).data.active,false);
 assert.equal((await req(admin+'/cancel',{admin:'fixture-key',body:{}})).status,200);
 assert.equal((await req(receipt,{token:a.token})).data.order.status,'취소');
 const card=orders.createBankTransferOrder({...payload,user_id:b.user.id,name:b.user.name,email:b.user.email,phone:b.user.phone,payment_method:'inicis'});assert.equal((await req('/api/orders/'+card.id+'/bank-status',{token:b.token})).status,404);
});

test('checkout receipt UI auto-updates from pending to approved and restores on reload',async()=>{
 const vm=require('node:vm'),script=fs.readFileSync(path.join(__dirname,'../checkout-client.js'),'utf8');
 let order={id:'TEST-ORDER',product_id:'premium_report',product_name:'테스트 사주',amount:1900,status:'입금대기',depositor_name:'QA',deposit_marked_at:null},active=false,timer,requests=[];
 function setup(){
  const elements=new Map(),locations={pathname:'/payment.html',search:'?product=premium_report&order_id=TEST-ORDER'};
  const el=id=>{if(!elements.has(id))elements.set(id,{textContent:'',value:'',hidden:false,disabled:false,checked:false,children:[],handlers:{},addEventListener(k,v){this.handlers[k]=v},replaceChildren(...children){this.children=children;if(id==='productId')this.value=children[0]?.value},reportValidity(){return true}});return elements.get(id)};
  const store={getItem(k){return k==='sajuwar_auth_token'?'fixture-token':null},setItem(){},removeItem(){}};
  const world={document:{hidden:false,getElementById:el,createElement:()=>({textContent:''}),addEventListener(){}},window:{scrollTo(){},addEventListener(){}},location:locations,history:{replaceState(a,b,url){locations.search=url.slice(url.indexOf('?'))}},URLSearchParams,localStorage:store,sessionStorage:store,Option:function(text,value){this.text=text;this.value=value},setTimeout(fn){timer=fn;return 1},clearTimeout(){timer=null},fetch:async(url,opts={})=>{
   requests.push({url,opts});
   const product={id:'premium_report',name:'QA',amount:1900},bankAccount={bankName:'QA',accountNumber:'000',accountHolder:'QA'};
   if(url==='/api/products')return new Response(JSON.stringify({products:[product],bankAccount}));
   if(url==='/api/payments/config')return new Response(JSON.stringify({enabled:false,bankEnabled:true}));
   if(url==='/api/inicis/config')return new Response('{}');
   if(url==='/api/auth/me')return new Response(JSON.stringify({user:{name:'QA'}}));
   if(url.endsWith('/bank-status'))return new Response(JSON.stringify({order,active}));
   if(url.endsWith('/deposit-complete')){order={...order,deposit_marked_at:'2026-12-31T00:00:00Z'};return new Response(JSON.stringify({order}));}
   throw Error('Unexpected URL '+url);
  }};
  return {el,locations,run:()=>vm.runInNewContext(script,world)};
 }
 const initial=setup();await initial.run();await new Promise(setImmediate);
 assert.equal(initial.el('depositPanel').hidden,false); assert.match(initial.el('depositTitle').textContent,/입금 정보를/);
 initial.el('depositorName').value='QA';await initial.el('depositButton').handlers.click();await new Promise(setImmediate);
 assert.equal(initial.el('depositTitle').textContent,'입금 확인 대기 중');assert.equal(initial.el('depositInput').hidden,true);assert.equal(typeof timer,'function');
 order={...order,status:'확인완료'};active=true;await timer();assert.equal(initial.el('depositTitle').textContent,'입금 확인 완료');assert.match(initial.el('depositMessage').textContent,/이용권 지급 완료/);assert.equal(initial.el('depositAccess').textContent,'구매한 리포트 확인하기 →');
 assert.ok(requests.filter(r=>r.url.endsWith('/bank-status')).every(r=>r.opts.cache==='no-store'&&r.opts.headers.Authorization==='Bearer fixture-token'));
 const reopened=setup();await reopened.run();await new Promise(setImmediate);assert.equal(reopened.el('depositTitle').textContent,'입금 확인 완료');assert.match(reopened.locations.search,/order_id=TEST-ORDER/);
});
