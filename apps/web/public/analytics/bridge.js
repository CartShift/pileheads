"use strict";
// This document has a fixed URL, no incoming referrer and no game data.
// The tag is never initialized from a direct visit or arbitrary third-party embed.
(function(){
  if(window.parent===window||!["pileheads.com","www.pileheads.com"].includes(location.hostname)||location.search||location.hash)return;
  const events=new Set(["game_open","game_start","game_complete","rematch_start","room_created","room_joined","invite_copied","invite_shared","result_shared","tutorial_begin","tutorial_complete","login","sign_up"]);
  let id=null,active=false,route=null,canonical=null;
  const ads={ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"};
  window.addEventListener("message",function(e){
    if(e.origin!==location.origin||e.source!==window.parent||!e.data||typeof e.data!=="object")return;
    const m=e.data;
    if(m.type==="pileheads-game-init"&&!id&&typeof m.id==="string"&&/^G-[A-Z0-9]+$/.test(m.id)&&["/play","/profile"].includes(m.route)){
      id=m.id;active=true;route=m.route;
      canonical={page_location:"https://pileheads.com"+route,page_title:route==="/play"?"Play PILEHEADS":"PILEHEADS account",page_referrer:""};
      window["ga-disable-"+id]=false;
      window.dataLayer=[];
      window.gtag=function(){window.dataLayer.push(arguments);};
      window.gtag("consent","default",{analytics_storage:"denied",...ads});
      window.gtag("consent","update",{analytics_storage:"granted",...ads});
      window.gtag("js",new Date());
      window.gtag("config",id,{...canonical,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
      const script=document.createElement("script");script.async=true;script.referrerPolicy="no-referrer";
      script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(id);
      document.head.appendChild(script);
      window.parent.postMessage({type:"pileheads-game-initialized"},location.origin);
    }else if(m.type==="pileheads-game-stop"){
      active=false;if(id)window["ga-disable-"+id]=true;
    }else if(active&&m.type==="pileheads-game-event"&&events.has(m.event)){
      const account=m.event==="login"||m.event==="sign_up";
      if(account!==(route==="/profile"))return;
      if(!account&&m.event!=="game_open"&&!["local","online"].includes(m.mode))return;
      if((m.event==="tutorial_begin"||m.event==="tutorial_complete")&&m.mode!=="local")return;
      window.gtag("event",m.event,{...canonical,send_to:id,...(account?{method:"google"}:m.event==="game_open"?{}:{game_mode:m.mode})});
    }
  });
  window.parent.postMessage({type:"pileheads-game-ready"},location.origin);
})();
