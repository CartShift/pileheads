"use strict";
// Only fixed events and enumerated modes cross the analytics boundary.
const events=Object.freeze(["game_open","game_start","game_complete","rematch_start","room_created","room_joined","invite_copied","invite_shared","result_shared"]);
const roundEvents=Object.freeze({first_started:"game_start",first_completed:"game_complete",rematch_started:"rematch_start"});
function payload(event,mode){
  if(!events.includes(event))return null;
  if(event==="game_open")return {event};
  return mode==="local"||mode==="online"?{event,mode}:null;
}
module.exports={events,roundEvents,payload};
