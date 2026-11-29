"use strict";
// Build a functional invitation without copying current query parameters.
// A room code is required to join the room, but is never an analytics field.
function invitationHref(origin,roomCode){
 if(typeof roomCode!=="string"||!/^[a-zA-Z0-9]{8}$/.test(roomCode))throw Error("invalid_room");
 const url=new URL("/play",origin);
 if(!["https:","http:"].includes(url.protocol))throw Error("invalid_origin");
 url.searchParams.set("room",roomCode);
 url.searchParams.set("utm_source","player_share");
 url.searchParams.set("utm_medium","referral");
 url.searchParams.set("utm_campaign","playtest");
 return url.toString();
}
module.exports={invitationHref};
