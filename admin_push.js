"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const defaultWebPush = require("web-push");

const DAY = 86400000;
const WINDOW = 7 * DAY;
const MAX_DEVICES = 5;
const digest = s => crypto.createHash("sha256").update(s).digest("hex");
const invalid = message => Object.assign(new Error(message), {status: 400});

function parseSubscription(value) {
  let url;
  if (typeof value?.endpoint !== "string" || value.endpoint.length > 2048) throw invalid("유효하지 않은 알림 등록 정보입니다.");
  try { url = new URL(value.endpoint); } catch { throw invalid("유효하지 않은 알림 주소입니다."); }
  const host = url.hostname.toLowerCase();
  // Allow only known OS/browser push services, not arbitrary customer-supplied URLs.
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash ||
      !(host.endsWith(".push.apple.com") || host === "fcm.googleapis.com" ||
        host === "updates.push.services.mozilla.com")) throw invalid("지원하지 않는 알림 서비스입니다.");
  const key = value.keys?.p256dh, auth = value.keys?.auth;
  if (typeof key !== "string" || typeof auth !== "string" ||
      !/^[A-Za-z0-9_-]+$/.test(key) || !/^[A-Za-z0-9_-]+$/.test(auth) ||
      Buffer.from(key, "base64url").length !== 65 || Buffer.from(key, "base64url")[0] !== 4 ||
      Buffer.from(auth, "base64url").length !== 16) throw invalid("유효하지 않은 알림 암호화 키입니다.");
  return {endpoint:url.href, keys:{p256dh:key,auth}};
}

function createAdminPush({dataDir, listOrders, waitingStatus="입금대기", webPush=defaultWebPush, now=Date.now, logger=console} = {}) {
  const dir = path.resolve(dataDir, ".admin-push");
  const file = path.join(dir, "state.json");
  let state = null, busy = false;
  const retryAt = new Map(), testAt = new Map();
  const logError = () => logger.error("SAJUWAR admin push: delivery or local storage failed");
  function stateFor(create = false) {
    if (state) return state;
    if (fs.existsSync(file)) {
      const loaded = JSON.parse(fs.readFileSync(file,"utf8"));
      if (!loaded.vapid?.publicKey || !loaded.vapid?.privateKey || !Array.isArray(loaded.devices))
        throw new Error("invalid admin push state");
      return state=loaded;
    }
    if (!create) return null;
    const fresh = {vapid:webPush.generateVAPIDKeys(),devices:[]};
    persist(fresh);
    return state=fresh;
  }
  function persist(value) {
    fs.mkdirSync(dir,{recursive:true,mode:0o700});
    const temp=path.join(dir,".state-"+crypto.randomBytes(12).toString("hex")+".tmp");
    try {
      fs.writeFileSync(temp,JSON.stringify(value),{mode:0o600,flag:"wx"});
      fs.renameSync(temp,file);
    } finally { try{fs.unlinkSync(temp);}catch{} }
  }
  function replace(value){ persist(value); state=value; return value; }
  function pending() {
    return listOrders().filter(o=>o.payment_method==="bank_transfer"&&o.status===waitingStatus&&
      typeof o.deposit_marked_at==="string"&&Number.isFinite(Date.parse(o.deposit_marked_at)));
  }
  function info() {
    const s=stateFor(true);
    return {publicKey:s.vapid.publicKey,devices:s.devices.length,pending:pending().length};
  }
  function subscribe(raw) {
    const sub=parseSubscription(raw);
    const old=stateFor(true), id=digest(sub.endpoint);
    const prior=old.devices.find(x=>x.id===id);
    if (!prior && old.devices.length>=MAX_DEVICES) throw Object.assign(new Error("등록된 기기가 많습니다. 이전 기기 알림을 먼저 해제하세요."),{status:409});
    const replacement={id,sub,createdAt:prior?.createdAt??now(),sent:prior?.sent??{}};
    replace({...old,devices:[...old.devices.filter(x=>x.id!==id),replacement]});
    return {deviceId:id};
  }
  function unsubscribe(id) {
    const old=stateFor(false);
    if(old&&old.devices.some(x=>x.id===id))replace({...old,devices:old.devices.filter(x=>x.id!==id)});
  }
  function deviceFor(id) {return stateFor(false)?.devices.find(x=>x.id===id);}
  async function deliver(device, message, topic) {
    // Recheck endpoint even on persisted records. Never log endpoints, secret keys or order details.
    const s=stateFor(false);
    if(!s||!deviceFor(device.id))return false;
    const sub=parseSubscription(device.sub);
    try {
      await webPush.sendNotification(sub,JSON.stringify(message),{
        vapidDetails:{subject:"mailto:support@sajuwar.com",...s.vapid},
        TTL:86400,urgency:"high",topic,timeout:10000
      });
      return true;
    } catch(err) {
      if([404,410].includes(err?.statusCode)){unsubscribe(device.id);return false;}
      logError();return false;
    }
  }
  async function test(id) {
    const device=deviceFor(id);
    if(!device)throw Object.assign(new Error("이 기기를 먼저 등록하세요."),{status:404});
    const last=testAt.get(id);
    if(last!==undefined&&now()-last<10000)throw Object.assign(new Error("10초 후 다시 시도해주세요."),{status:429});
    testAt.set(id,now());
    const ok=await deliver(device,{title:"사주전쟁관 · 알림 테스트",body:"아이폰 알림 연결을 확인합니다.",tag:"sw-admin-test"},"sw-admin-test");
    if(!ok)throw Object.assign(new Error("알림 전송이 완료되지 않았습니다. 알림 허용 및 등록 상태를 확인해주세요."),{status:502});
    return {ok:true};
  }
  async function flush() {
    if(busy)return;
    busy=true;
    try {
      const initial=stateFor(false);
      if(!initial?.devices.length)return;
      const current=now();
      const orders=pending().filter(o=>Date.parse(o.deposit_marked_at)>=current-WINDOW).sort((a,b)=>Date.parse(a.deposit_marked_at)-Date.parse(b.deposit_marked_at));
      for(const original of initial.devices){
        if((retryAt.get(original.id)||0)>current)continue;
        let processed=0;
        for(const order of orders){
          if(processed>=20)break;
          const device=deviceFor(original.id);
          if(!device)break;
          const when=Date.parse(order.deposit_marked_at);
          if(when<device.createdAt)continue;
          const key=digest(order.id+"|"+order.deposit_marked_at);
          if(device.sent[key])continue;
          processed++;
          const ok=await deliver(device,{title:"사주전쟁관 · 입금 확인 요청",body:"새로운 입금 확인 요청이 접수되었습니다. 실제 입금 내역을 확인해주세요.",tag:"sw-deposit-"+key.slice(0,20)},key.slice(0,32));
          if(!ok){retryAt.set(original.id,current+60000);break;}
          const fresh=stateFor(false);
          const active=fresh?.devices.find(x=>x.id===original.id);
          if(!active)break;
          const sent=Object.fromEntries(Object.entries(active.sent).filter(([,at])=>at>=current-WINDOW-DAY));
          sent[key]=current;
          replace({...fresh,devices:fresh.devices.map(x=>x.id===active.id?{...x,sent}:x)});
        }
      }
    } catch {logError();} finally {busy=false;}
  }
  return {info,subscribe,unsubscribe,test,flush};
}
module.exports={createAdminPush,parseSubscription};
