"use strict";
const $=id=>document.getElementById(id);
let info=null, reg=null, deviceId="", sub=null;
const standalone=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const iphone=/iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
const supported="serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
if(standalone)$("installHelp").classList.add("hidden");
function status(msg){$("status").textContent=msg;}
function keyBytes(value){const b64=value.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(b64+"=".repeat((4-b64.length%4)%4)),c=>c.charCodeAt(0));}
async function api(action,body){
  const key=$("key").value.trim();
  if(!key)throw Error("관리자 키를 먼저 입력해주세요.");
  const r=await fetch("/api/admin/push/"+action,{method:body===undefined?"GET":"POST",headers:{"x-sajuwar-admin-key":key,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",credentials:"same-origin"});
  const data=await r.json();if(!r.ok)throw Error(data.error||"알림 설정에 실패했습니다.");
  return data;
}
function update(){
  $("enable").disabled=!info||!reg||!supported||iphone&&!standalone;
  $("test").disabled=!deviceId||!info;$("disable").disabled=!deviceId||!info;
}
async function syncExisting(){
  sub=await reg.pushManager.getSubscription();
  if(sub&&Notification.permission==="granted"){
    const result=await api("subscribe",sub.toJSON());deviceId=result.deviceId;
  }
}
$("verify").addEventListener("click",async()=>{
  $("verify").disabled=true;info=null;deviceId="";update();
  try {
    info=await api("info");$("pending").textContent=info.pending+"건";
    $("devices").textContent="서버 등록 기기 "+info.devices+"대";
    if(iphone&&!standalone){status("홈 화면에 추가한 웹 앱에서 알림을 켜주세요.");return;}
    if(!supported){status("이 브라우저는 웹 푸시를 지원하지 않습니다.");return;}
    reg=await navigator.serviceWorker.register("/admin-notify/sw.js",{scope:"/admin-notify/"});
    reg=await navigator.serviceWorker.ready;
    await syncExisting();
    status(deviceId?"이 기기 알림이 등록되어 있습니다. 테스트 알림을 보내보세요.":"인증 완료! ‘이 아이폰 알림 켜기’를 눌러주세요.");
  }catch(e){info=null;status(e.message);}
  finally{$("verify").disabled=false;update();}
});
$("enable").addEventListener("click",async()=>{
  $("enable").disabled=true;
  try{
    const permission=await Notification.requestPermission();
    if(permission!=="granted")throw Error("알림 허용이 필요합니다. 아이폰 설정에서 허용해주세요.");
    sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(info.publicKey)});
    const result=await api("subscribe",sub.toJSON());deviceId=result.deviceId;
    status("등록 완료! 테스트 알림을 한 번 보내 수신을 확인해주세요.");
  }catch(e){status(e.message||"등록에 실패했습니다.");}
  finally{update();}
});
$("test").addEventListener("click",async()=>{
  $("test").disabled=true;
  try{await api("test",{deviceId});status("테스트 알림 발송 요청 성공. 아이폰 알림 센터에서 수신을 확인해주세요.");}
  catch(e){status(e.message);}
  finally{update();}
});
$("disable").addEventListener("click",async()=>{
  $("disable").disabled=true;
  try{await api("unsubscribe",{deviceId});await sub?.unsubscribe();deviceId="";sub=null;status("이 기기 알림을 해제했습니다.");}
  catch(e){status(e.message);}
  finally{update();}
});
