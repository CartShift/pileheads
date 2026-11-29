"use strict";
// The allowlist is shared by the client event boundary; the bridge validates again.
const events=Object.freeze(["game_open","game_start","game_complete","rematch_start","room_created","room_joined","invite_copied","invite_shared","result_shared","tutorial_begin","tutorial_complete","login","sign_up"]);
const roundEvents=Object.freeze({first_started:"game_start",first_completed:"game_complete",rematch_started:"rematch_start"});
function routeForEvent(event){return !events.includes(event)?null:event==="login"||event==="sign_up"?"/profile":"/play";}
function payload(event,mode){
  if(!events.includes(event))return null;
  if(event==="game_open"||routeForEvent(event)==="/profile")return {event};
  if(event==="tutorial_begin"||event==="tutorial_complete")return mode==="local"?{event,mode}:null;
  return mode==="local"||mode==="online"?{event,mode}:null;
}
module.exports={events,roundEvents,payload,routeForEvent};
