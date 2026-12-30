"use strict";
self.addEventListener("push", event => {
  let data={};
  try {data=event.data?.json()||{};} catch {}
  event.waitUntil(self.registration.showNotification(
    typeof data.title==="string"?data.title:"사주전쟁관 · 입금 확인 요청",
    {body:typeof data.body==="string"?data.body:"새 입금 확인 요청을 확인해주세요.",
     icon:"/admin-notify/icon-192.png",tag:typeof data.tag==="string"?data.tag:"sw-admin",
     data:{url:"/admin-notify/"}}
  ));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    for(const c of await self.clients.matchAll({type:"window",includeUncontrolled:true})){
      if(new URL(c.url).pathname.startsWith("/admin-notify/"))return c.focus();
    }
    return self.clients.openWindow("/admin-notify/");
  })());
});
