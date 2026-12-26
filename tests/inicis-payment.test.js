const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createOrderStore}=require('../order_store');
const {configuration}=require('../inicis_crypto');
const {registerInicisRoutes,trustedUrl}=require('../inicis_routes');
const profile={name:'Test',birth:'1990-01-01',time:'12:00',gender:'female',calendarType:'solar'};
function fixture(t,mode='test'){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kg-mock-'));
  const old=process.env.SAJUWAR_DATA_DIR;process.env.SAJUWAR_DATA_DIR=dir;
  t.after(()=>{if(old===undefined)delete process.env.SAJUWAR_DATA_DIR;else process.env.SAJUWAR_DATA_DIR=old;fs.rmSync(dir,{recursive:true,force:true});});
  const store=createOrderStore(dir);
  fs.writeFileSync(path.join(dir,'pg-settings.json'),JSON.stringify({preferred:'inicis'}));
  const env={SAJUWAR_DATA_DIR:dir,SAJUWAR_PUBLIC_URL:'https://www.sajuwar.com',SAJUWAR_INICIS_MODE:mode,SAJUWAR_INICIS_TEST_ENABLED:'true',SAJUWAR_INICIS_TEST_MID:'INIpayTest',SAJUWAR_INICIS_TEST_SIGN_KEY:'fake-test-sign',SAJUWAR_INICIS_TEST_MOBILE_HASH_KEY:'fake-test-hash',SAJUWAR_INICIS_LIVE_ENABLED:'true',SAJUWAR_INICIS_REFUND_ENABLED:'true',SAJUWAR_INICIS_MID:'FAKELIVE01',SAJUWAR_INICIS_SIGN_KEY:'fake-live-sign',SAJUWAR_INICIS_MOBILE_HASH_KEY:'fake-live-hash',SAJUWAR_INICIS_API_KEY:'fake-refund',SAJUWAR_INICIS_CLIENT_IP:'192.0.2.1'};
  const handlers=new Map(),app={post:(p,...h)=>handlers.set('POST '+p,h.at(-1)),get:(p,...h)=>handlers.set('GET '+p,h.at(-1))};
  const user={id:'u1',name:'Test',email:'test@example.com',phone:'01012345678'};
  let calls=[],replies=[];
  registerInicisRoutes(app,{orderStore:store,baseDir:dir,env,formParser:()=>{},requireLogin:(req,res)=>{if(req.user)return req.user;res.status(401).json({});return null;},requireAdmin:(req,res)=>{if(req.admin)return true;res.status(403).json({});return false;},fetcher:async(url,opts)=>{calls.push({url,opts});if(!replies.length)throw Error('Unexpected network call');const item=replies.shift();return {ok:true,text:async()=>typeof item==='string'?item:JSON.stringify(item)};}});
  async function invoke(key,req={}){
    const result={code:200,data:null,location:null};
    const res={set(){return this;},status(code){result.code=code;return this;},json(data){result.data=data;return this;},send(data){result.data=data;return this;},redirect(code,url){result.code=code;result.location=url;return this;}};
    await handlers.get(key)({body:{},query:{},params:{},get:()=>'',...req},res);return result;
  }
  async function start(device='pc',product='premium_report',extra={}){
    return invoke('POST /api/inicis/start',{user,body:{product_id:product,report_profile:profile,device,terms_accepted:true,...extra}});
  }
  const purchase=(order)=>store.hasPurchase({user_id:user.id,product_id:order.product_id,order_id:order.id});
  return {store,user,env,invoke,start,calls,replies,purchase};
}
test('missing configuration disables both test and live; strict IDC host/mode',()=>{
  assert.equal(configuration({}).enabled,false);
  assert.equal(configuration({SAJUWAR_INICIS_MODE:'live',SAJUWAR_INICIS_LIVE_ENABLED:'true'}).enabled,false);
  assert.throws(()=>trustedUrl('https://evil.test/a','fc','pc','live'));
  assert.throws(()=>trustedUrl('https://fcstdpay.inicis.com/a','fc','pc','test'));
  assert.throws(()=>trustedUrl('https://fcstdpay.inicis.com.evil.test/a','fc','pc','live'));
  assert.equal(trustedUrl('https://stgstdpay.inicis.com/approve','stg','pc','test').hostname,'stgstdpay.inicis.com');
});
test('staging PC verified success grants no entitlement; replay makes no PG call',async t=>{
  const f=fixture(t);
  const start=await f.start();assert.equal(start.code,200);
  const fields=start.data.fields,order=f.store.findOrder(fields.oid),state=new URL(fields.returnUrl).searchParams.get('state');
  assert.equal(order.payment_method,'inicis');assert.equal(fields.price,'1900');
  f.replies.push({resultCode:'0000',mid:'INIpayTest',MOID:order.id,TotPrice:'1900',payMethod:'Card',tid:'TIDTEST01'});
  const body={resultCode:'0000',mid:'INIpayTest',orderNumber:order.id,authToken:'FAKEAUTH',idc_name:'stg',authUrl:'https://stgstdpay.inicis.com/approve',netCancelUrl:'https://stgstdpay.inicis.com/cancel'};
  const req={params:{device:'pc'},query:{state},body};
  assert.equal((await f.invoke('POST /api/inicis/return/:device',req)).code,303);
  assert.equal(f.store.findOrder(order.id).inicis_stage,'test_done');
  assert.equal(f.purchase(order),false);assert.equal(f.calls.length,1);
  await f.invoke('POST /api/inicis/return/:device',req);assert.equal(f.calls.length,1);
});
test('mobile mocked live card approval, ownership, confirmed full refund',async t=>{
  const f=fixture(t,'live'),start=await f.start('mobile','pet_basic',{pet_profile:{name:'Pet',birth:'2018-01-01',time:'12:00'}});
  assert.equal(start.code,200);const fields=start.data.fields,order=f.store.findOrder(fields.P_OID);
  f.replies.push(new URLSearchParams({P_STATUS:'00',P_MID:'FAKELIVE01',P_OID:order.id,P_AMT:'1000',P_TYPE:'CARD',P_TID:'TIDLIVE001'}).toString());
  const req={params:{device:'mobile'},query:{state:new URL(fields.P_NEXT_URL).searchParams.get('state')},body:{P_STATUS:'00',P_AMT:'1000',P_TID:'AUTHMOCK01',idc_name:'fc',P_REQ_URL:'https://fcmobile.inicis.com/smart/approve'}};
  assert.equal((await f.invoke('POST /api/inicis/return/:device',req)).code,303);
  assert.equal(f.purchase(order),true);
  const denied=await f.invoke('GET /api/inicis/status',{user:{id:'other'},query:{order:order.id}});assert.equal(denied.code,404);
  const unconfirmed=await f.invoke('POST /api/admin/inicis/:id/refund',{admin:true,params:{id:order.id}});assert.equal(unconfirmed.code,400);assert.equal(f.calls.length,1);
  f.replies.push({resultCode:'00'});
  const refund=await f.invoke('POST /api/admin/inicis/:id/refund',{admin:true,params:{id:order.id},body:{confirmFullRefund:true}});
  assert.equal(refund.data.ok,true);assert.equal(f.purchase(order),false);assert.equal(f.store.findOrder(order.id).inicis_stage,'refunded');
});
test('wrong approval amount triggers network cancel and no entitlement; malicious callback URL rejected',async t=>{
  const f=fixture(t,'live'),start=await f.start(),fields=start.data.fields,order=f.store.findOrder(fields.oid),state=new URL(fields.returnUrl).searchParams.get('state');
  const body={resultCode:'0000',mid:'FAKELIVE01',orderNumber:order.id,authToken:'FAKEAUTH',idc_name:'fc',authUrl:'https://evil.test/approve',netCancelUrl:'https://fcstdpay.inicis.com/cancel'};
  assert.equal((await f.invoke('POST /api/inicis/return/:device',{params:{device:'pc'},query:{state},body})).code,400);assert.equal(f.calls.length,0);
  body.authUrl='https://fcstdpay.inicis.com/approve';f.replies.push({resultCode:'0000',mid:'FAKELIVE01',MOID:order.id,TotPrice:'999',payMethod:'Card',tid:'TIDMOCK001'},{resultCode:'0000'});
  assert.equal((await f.invoke('POST /api/inicis/return/:device',{params:{device:'pc'},query:{state},body})).code,303);
  assert.equal(f.calls.length,2);assert.equal(f.store.findOrder(order.id).inicis_stage,'net_canceled');assert.equal(f.purchase(order),false);
});

test('new human basic report mobile checkout uses the 1,900 KRW order amount', async t => {
  const f=fixture(t,'live'), start=await f.start('mobile','premium_report');
  assert.equal(start.code,200);
  assert.equal(String(start.data.fields.P_AMT),'1900');
  assert.equal(f.store.findOrder(start.data.fields.P_OID).amount,1900);
  assert.equal(f.calls.length,0);
});
