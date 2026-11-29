"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const {events,roundEvents,payload,routeForEvent}=require("../apps/web/lib/ga4-gameplay.cjs");
test("game analytics allowlist rejects untrusted input and strips all other fields",()=>{
  assert.equal(events.length,13);
  assert.deepEqual(payload("game_open"),{event:"game_open"});
  for(const e of events.filter(e=>!["game_open","login","sign_up","tutorial_begin","tutorial_complete"].includes(e))){
    assert.deepEqual(payload(e,"local"),{event:e,mode:"local"});
    assert.deepEqual(payload(e,"online"),{event:e,mode:"online"});
    assert.equal(payload(e,"room:PRIVATE"),null);
    assert.equal(payload(e),null);
  }
  assert.equal(payload("room:PRIVATE","online"),null);
  for(const e of ["login","sign_up"]){assert.deepEqual(payload(e,"private"),{event:e});assert.equal(routeForEvent(e),"/profile");}
  for(const e of ["tutorial_begin","tutorial_complete"]){assert.deepEqual(payload(e,"local"),{event:e,mode:"local"});assert.equal(payload(e,"online"),null);assert.equal(routeForEvent(e),"/play");}
  assert.deepEqual(roundEvents,{first_started:"game_start",first_completed:"game_complete",rematch_started:"rematch_start"});
});
