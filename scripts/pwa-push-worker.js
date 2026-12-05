/* PILEHEADS Web Push receiving foundation. No caching, subscription or permission prompt. */
(() => {
  "use strict";
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const types=new Set(["challenge","rematch"]);
  const fallback="/play";
  function target(data) {
    return data && types.has(data.kind) && typeof data.rivalId==="string" && UUID.test(data.rivalId)
      ? "/play#challenge="+encodeURIComponent(data.rivalId.toLowerCase()) : fallback;
  }
  self.addEventListener("push",event=>{
    event.waitUntil((async()=>{
      let payload;
      try {payload=event.data?.json();} catch {}
      if(!payload||payload.version!==1||!types.has(payload.kind)||target(payload)===fallback)return;
      // Push payloads contain no room/seat tokens, name or arbitrary URL.
      // Use generic lock-screen text; the live authenticated UI resolves the rival.
      const rematch=payload.kind==="rematch";
      await self.registration.showNotification(rematch?"Ready for a rematch?":"You've been challenged!",{
        body:"A friend is waiting at the PILEHEADS table.",
        icon:"/pwa/icon-192.png",
        badge:"/pwa/icon-192.png",
        tag:"pileheads-"+payload.rivalId.toLowerCase(),
        renotify:false,
        data:{kind:payload.kind,rivalId:payload.rivalId.toLowerCase()}
      });
    })());
  });
  self.addEventListener("notificationclick",event=>{
    if(!event.notification.tag.startsWith("pileheads-"))return;
    event.notification.close();
    event.waitUntil((async()=>{
      const url=new URL(target(event.notification.data),self.location.origin).href;
      // Never replace a running game's tab or navigate a cross-origin client.
      const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
      const match=windows.find(client=>client.url===url);
      if(match){try{await match.focus();return;}catch{}}
      if(self.clients.openWindow)await self.clients.openWindow(url);
    })());
  });
})();
