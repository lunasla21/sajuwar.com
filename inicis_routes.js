// KG INICIS card checkout, intentionally isolated from Toss. No keys or raw card data in responses.
const crypto=require('node:crypto');
const {configuration,pcSignature,mobileSignature,approvalSignature,refundSignature}=require('./inicis_crypto');
const {pgState}=require('./pg_settings');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const cleanStr=(s,max=100)=>typeof s==='string'&&s.length<=max?s:'';
const safeTid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(s);
function trustedUrl(input,center,device,mode){
  if(!['fc','ks','stg'].includes(center)||!['pc','mobile'].includes(device)||(mode==='test'?center!=='stg':center==='stg'))throw Error('Invalid PG center');
  const host=center+(device==='pc'?'stdpay':'mobile')+'.inicis.com';
  const u=new URL(input);
  if(u.protocol!=='https:'||u.hostname!==host||u.port||u.username||u.password||u.hash||u.pathname==='/'||u.pathname.includes('..'))throw Error('Invalid PG approval URL');
  return u;
}
function resultMatches(data,order,mid,device){
  const amount=device==='pc'?data.TotPrice:data.P_AMT;
  const tid=device==='pc'?data.tid:data.P_TID;
  const oid=device==='pc'?data.MOID:data.P_OID;
  const merchant=device==='pc'?data.mid:data.P_MID;
  const method=device==='pc'?data.payMethod:data.P_TYPE;
  return (device==='pc'?data.resultCode==='0000':data.P_STATUS==='00')&&merchant===mid&&oid===order.id&&/^\d+$/.test(String(amount))&&Number(amount)===order.amount&&String(method).toUpperCase()==='CARD'&&safeTid(tid);
}
function resultUrl(order){return '/inicis-result.html?order='+encodeURIComponent(order.id);}
function accessUrl(order){
  if(order.product_type==='pet_report')return '/pet-saju.html?order_id='+encodeURIComponent(order.id);
  if(order.compatibility_profile)return '/compatibility.html?product='+encodeURIComponent(order.product_id)+'&order_id='+encodeURIComponent(order.id);
  if(order.product_id==='compatibility_report')return '/index.html#compatibility-paid';
  return '/report-view.html?product='+encodeURIComponent(order.product_id)+'&order_id='+encodeURIComponent(order.id);
}
function paymentFields(order,c,device,origin,nonce,ua=''){
  const timestamp=String(Date.now()),state=order.id+'.'+nonce;
  const callback=origin+'/api/inicis/return/'+device+'?state='+encodeURIComponent(state);
  if(device==='pc')return {device,script:c.mode==='test'?'https://stgstdpay.inicis.com/stdjs/INIStdPay.js':'https://stdpay.inicis.com/stdjs/INIStdPay.js',fields:{
    version:'1.0',gopaymethod:'Card',mid:c.mid,oid:order.id,price:String(order.amount),timestamp,use_chkfake:'Y',...pcSignature({oid:order.id,amount:order.amount,timestamp,signKey:c.signKey}),currency:'WON',goodname:order.product_name,buyername:order.user_name,buyertel:order.phone,buyeremail:order.email,returnUrl:callback,closeUrl:origin+'/inicis-close.html',merchantData:state,acceptmethod:'centerCd(Y):below1000',charset:'UTF-8',payViewType:'overlay'}};
  let reserved='centerCd=Y&amt_hash=Y&below1000=Y';
  if(/iPhone|iPad|iPod/i.test(ua)){
    if(/NAVER/i.test(ua))reserved+='&app_scheme=naversearchapp://';
    else if(/CriOS/i.test(ua))reserved+='&app_scheme=googlechromes://';
    else if(/KAKAOTALK/i.test(ua))reserved+='&app_scheme=kakaotalk://';
  }
  return {device,action:c.mode==='test'?'https://stgmobile.inicis.com/smart/payment/':'https://mobile.inicis.com/smart/payment/',fields:{
    P_INI_PAYMENT:'CARD',P_MID:c.mid,P_OID:order.id,P_AMT:String(order.amount),P_GOODS:order.product_name,P_UNAME:order.user_name,P_MOBILE:order.phone,P_NEXT_URL:callback,P_NOTI:state,P_TIMESTAMP:timestamp,P_CHKFAKE:mobileSignature({oid:order.id,amount:order.amount,timestamp,hashKey:c.hashKey}),P_RESERVED:reserved,P_CHARSET:'utf8',P_MNAME:'제이컴퍼니'}};
}
function registerInicisRoutes(app,{orderStore,requireLogin,requireAdmin,baseDir,formParser,env=process.env,fetcher=fetch}){
  const config=()=>configuration(env);
  const origin=new URL(env.SAJUWAR_PUBLIC_URL||'https://www.sajuwar.com').origin;
  const lock=new Set();
  const update=(id,fields)=>orderStore.updateOrder(id,o=>({...o,...fields}));
  const stateHash=(order,nonce)=>hash(order.id+'.'+nonce);
  function verifiedState(req){
    const body=req.body||{},state=cleanStr(req.query?.state,160)||cleanStr(body.merchantData,160)||cleanStr(body.P_NOTI,160);
    const match=/^([A-Za-z0-9_-]{1,40})\.([a-f0-9]{64})$/.exec(state);
    if(!match)return null;
    const order=orderStore.findOrder(match[1]);
    if(!order||order.payment_method!=='inicis'||order.inicis_state_hash!==stateHash(order,match[2]))return null;
    return order;
  }
  async function request(url,fields,device){
    const res=await fetcher(url.toString(),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:new URLSearchParams(fields).toString(),redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok)throw Error('PG connection failed');
    const raw=await res.text();
    if(raw.length>100000)throw Error('Invalid PG response');
    if(device==='pc'||device==='refund')return JSON.parse(raw);
    return Object.fromEntries(new URLSearchParams(raw));
  }
  function canceled(id,fields={}){
    const o=orderStore.findOrder(id);
    if(!o)return;
    if(o.status===orderStore.ORDER_STATUS.CONFIRMED)orderStore.revokePurchase(id);
    const latest=orderStore.findOrder(id);
    if(latest.status!==orderStore.ORDER_STATUS.CANCELED)orderStore.cancelOrder(id);
    update(id,fields);
  }
  app.post('/api/inicis/start',(req,res)=>{
    res.set('Cache-Control','no-store');
    const user=requireLogin(req,res);if(!user)return;
    const c=config();
    if(!c.enabled||pgState(baseDir,env).effective!=='inicis')return res.status(503).json({error:'KG이니시스 카드 결제 준비 중입니다.'});
    if(req.body?.terms_accepted!==true)return res.status(400).json({error:'주문 내용 및 약관에 동의해주세요.'});
    const device=req.body.device;
    if(!['pc','mobile'].includes(device)||!['report','pet_report'].includes(orderStore.PRODUCTS[req.body.product_id]?.type))return res.status(400).json({error:'지원하지 않는 상품 또는 결제 환경입니다.'});
    try{
      const email=String(user.email||req.body.email||'').trim(),phone=String(user.phone||req.body.phone||'').trim();
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||!/^[\d-]{8,20}$/.test(phone))return res.status(400).json({error:'이메일과 연락처를 확인해주세요.'});
      const payload={product_id:req.body.product_id,report_profile:req.body.report_profile,compatibility_profile:req.body.compatibility_profile,pet_profile:req.body.pet_profile,application:req.body.application,terms_accepted:true,payment_method:'inicis',payment_mode:c.mode,user_id:user.id,name:user.name,email,phone};
      let order;
      try{order=orderStore.createBankTransferOrder(payload);}
      catch(e){
        const prior=e.order;
        // A new explicit checkout may replace an auth-only attempt, never an unknown approval.
        if(!prior||prior.user_id!==user.id||prior.payment_method!=='inicis'||prior.status!==orderStore.ORDER_STATUS.WAITING||prior.inicis_stage!=='awaiting_auth'||lock.has(prior.id))throw e;
        canceled(prior.id,{inicis_stage:'abandoned'});
        order=orderStore.createBankTransferOrder(payload);
      }
      const nonce=crypto.randomBytes(32).toString('hex');
      const fields=paymentFields(order,c,device,origin,nonce,req.get('User-Agent')||'');
      update(order.id,{inicis_state_hash:stateHash(order,nonce),inicis_device:device,inicis_mid:c.mid,inicis_stage:'awaiting_auth',inicis_started_at:new Date().toISOString()});
      res.json(fields);
    }catch(e){res.status(e.status||500).json({error:e.status?e.message:'결제 요청을 생성하지 못했습니다. 구매내역을 확인해주세요.'});}
  });
  app.post('/api/inicis/return/:device',formParser,async(req,res)=>{
    res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');
    const order=verifiedState(req),body=req.body||{},device=req.params.device,c=config();
    if(!order||order.inicis_device!==device)return res.status(400).send('결제 요청을 확인할 수 없습니다.');
    const reply=()=>res.redirect(303,resultUrl(order));
    if(order.status!==orderStore.ORDER_STATUS.WAITING||order.inicis_stage!=='awaiting_auth'||lock.has(order.id))return reply();
    if(!c.enabled||order.payment_mode!==c.mode||order.inicis_mid!==c.mid)return reply();
    const authOk=device==='pc'?body.resultCode==='0000':body.P_STATUS==='00';
    if(!authOk){canceled(order.id,{inicis_stage:'auth_failed'});return reply();}
    let approvalUrl,netUrl,approvalFields,netFields;
    try{
      if(Date.now()-Date.parse(order.inicis_started_at)>30*60*1000)throw Error('Expired auth');
      const center=body.idc_name;
      if(device==='pc'){
        if(body.mid!==c.mid||body.orderNumber!==order.id||!cleanStr(body.authToken,4096))throw Error('Invalid PC authentication');
        approvalUrl=trustedUrl(body.authUrl,center,device,c.mode);
        netUrl=trustedUrl(body.netCancelUrl,center,device,c.mode);
        const timestamp=String(Date.now()),authToken=body.authToken;
        approvalFields={mid:c.mid,authToken,timestamp,...approvalSignature({authToken,timestamp,signKey:c.signKey}),charset:'UTF-8',format:'JSON',price:String(order.amount)};
        netFields=approvalFields;
      }else{
        if(!safeTid(body.P_TID)||!/^\d+$/.test(String(body.P_AMT))||Number(body.P_AMT)!==order.amount)throw Error('Invalid mobile authentication');
        approvalUrl=trustedUrl(body.P_REQ_URL,center,device,c.mode);
        netUrl=new URL('/smart/payNetCancel.ini',approvalUrl.origin);
        const timestamp=String(Date.now());
        approvalFields={P_MID:c.mid,P_TID:body.P_TID};
        netFields={...approvalFields,P_AMT:String(order.amount),P_OID:order.id,P_TIMESTAMP:timestamp,P_CHKFAKE:mobileSignature({oid:order.id,amount:order.amount,timestamp,hashKey:c.hashKey})};
      }
    }catch{return res.status(400).send('결제 인증 정보를 검증하지 못했습니다. 구매내역을 확인해주세요.');}
    lock.add(order.id);
    try{
      // Durable attempt marker prevents repeating an unknown approval after restart.
      update(order.id,{inicis_stage:'approving',inicis_attempt_at:new Date().toISOString()});
      const data=await request(approvalUrl,approvalFields,device);
      const pgCode=device==='pc'?data.resultCode:data.P_STATUS;
      if(typeof pgCode!=='string'||!pgCode)throw Error('Indeterminate approval response');
      if(device==='pc'?pgCode!=='0000':pgCode!=='00'){canceled(order.id,{inicis_stage:'approval_failed'});return reply();}
      if(!resultMatches(data,order,c.mid,device))throw Error('Approval mismatch');
      const tid=device==='pc'?data.tid:data.P_TID;
      if(c.mode==='test'){
        // A staging approval never activates production purchases.
        canceled(order.id,{inicis_stage:'test_done',test_payment_done:true,inicis_tid:tid});return reply();
      }
      const verified=update(order.id,{inicis_tid:tid,pg_method:'CARD',payment_approved_at:new Date().toISOString(),inicis_stage:'verified'});
      orderStore.activatePurchase(verified);
      update(order.id,{inicis_stage:'approved'});
      return reply();
    }catch{
      // Attempt scheme-specific network cancellation after an uncertain approval.
      try{
        const cancel=await request(netUrl,netFields,device);
        if(device==='pc'?cancel.resultCode!=='0000':cancel.P_STATUS!=='00')throw Error('Net cancel not verified');
        canceled(order.id,{inicis_stage:'net_canceled'});
      }catch{try{update(order.id,{inicis_stage:'reconcile_required'});}catch{}}
      return reply();
    }finally{lock.delete(order.id);}
  });
  app.get('/api/inicis/status',(req,res)=>{
    res.set('Cache-Control','no-store');const user=requireLogin(req,res);if(!user)return;
    const order=orderStore.findOrder(cleanStr(req.query.order,40));
    if(!order||order.payment_method!=='inicis'||order.user_id!==user.id)return res.status(404).json({error:'주문을 찾을 수 없습니다.'});
    res.json({stage:order.inicis_stage||'awaiting_auth',testMode:order.payment_mode==='test',accessUrl:order.inicis_stage==='approved'&&orderStore.hasPurchase({user_id:user.id,product_id:order.product_id,order_id:order.id})?accessUrl(order):null});
  });
  app.post('/api/admin/inicis/:id/refund',async(req,res)=>{
    res.set('Cache-Control','no-store');if(!requireAdmin(req,res))return;
    const o=orderStore.findOrder(req.params.id),c=config();
    if(!o||o.payment_method!=='inicis'||o.payment_mode!=='live'||o.inicis_mid!==c.mid||!safeTid(o.inicis_tid))return res.status(404).json({error:'확인된 이니시스 실결제 주문이 아닙니다.'});
    if(!c.enabled||!c.refundConfigured||c.mode!=='live'||env.SAJUWAR_INICIS_REFUND_ENABLED!=='true')return res.status(503).json({error:'이니시스 환불 API가 활성화되지 않았습니다.'});
    if(o.status!==orderStore.ORDER_STATUS.CONFIRMED||o.inicis_stage!=='approved'||lock.has(o.id))return res.status(409).json({error:'환불 가능한 승인 주문이 아닙니다. 이미 처리 중인 경우 PG 관리자에서 확인해주세요.'});
    if(req.body?.confirmFullRefund!==true)return res.status(400).json({error:'전체 환불 확인이 필요합니다.'});
    lock.add(o.id);
    try{
      update(o.id,{inicis_stage:'refund_pending'});
      const timestamp=new Date(Date.now()+9*3600000).toISOString().replace(/[-:T]/g,'').slice(0,14);
      const paymethod='CARD',tid=o.inicis_tid;
      const data=await request('https://iniapi.inicis.com/api/v1/refund',{type:'Refund',paymethod,timestamp,clientIp:c.clientIp,mid:c.mid,tid,msg:'고객 요청 전체환불',hashData:refundSignature({apiKey:c.apiKey,paymethod,timestamp,clientIp:c.clientIp,mid:c.mid,tid})},'refund');
      if(data.resultCode!=='00')throw Error('Refund not verified');
      canceled(o.id,{inicis_stage:'refunded',refunded_at:new Date().toISOString(),refund_amount:o.amount});
      return res.json({ok:true});
    }catch{try{update(o.id,{inicis_stage:'refund_reconcile_required'});}catch{}return res.status(502).json({error:'환불 결과를 확정할 수 없습니다. 재요청하지 말고 이니시스 관리자에서 거래 상태를 확인해주세요.'});}
    finally{lock.delete(o.id);}
  });
}
module.exports={registerInicisRoutes,trustedUrl,resultMatches,paymentFields};
