"use strict";
// The AI cast: one shared, closed list for the server and the browser.
// They are always labelled as AI. They never have accounts, ratings or history.
// `level` is honest: tests/pilehead-ai-opponents.cjs checks that a sharper
// level really finishes ahead of an easier one.
const freeze=x=>{Object.values(x).forEach(v=>{if(v&&typeof v==="object")freeze(v)});return Object.freeze(x)};
const LEVELS=freeze({1:"Easygoing",2:"Tricky",3:"Sharp"});
const MOMENTS=Object.freeze(["hello","burn","slam","snap","dump","dumped","pickup","out","last"]);
const ROSTER=freeze([
 {id:"dj",name:"Deuce",title:"The DJ",level:1,color:"#0a5c63",style:"Plays matching cards loud and never saves a trick for later.",lines:{
  hello:["Volume check. Cards up."],burn:["Drop the beat. Drop the pile."],slam:["That was on the beat!"],snap:["Encore!"],dump:["This one goes out to you."],
  dumped:["Not my kind of request."],pickup:["Rewind, rewind."],out:["Goodnight, I was great!"],last:["Technical difficulties."]}},
 {id:"skater",name:"Ollie",title:"The skater",level:1,color:"#855200",style:"Goes for the trick first and the plan second.",lines:{
  hello:["Watch this. Probably."],burn:["Clean landing!"],slam:["Did you SEE that?"],snap:["Double kick!"],dump:["Heads up, incoming!"],
  dumped:["Ow. My wheels."],pickup:["Bailed."],out:["Stuck the landing!"],last:["Again! Again!"]}},
 {id:"chef",name:"Trey",title:"The chef",level:2,color:"#a23a0c",style:"Lets the pile simmer, then serves it to whoever is ahead.",lines:{
  hello:["Hope you are hungry."],burn:["Extra crispy."],slam:["Order up!"],snap:["A little more seasoning."],dump:["Dinner is served."],
  dumped:["I did not order this."],pickup:["Leftovers. Again."],out:["Kitchen is closed."],last:["Who touched my recipe?"]}},
 {id:"hero",name:"Niner",title:"The daredevil",level:2,color:"#6d351a",style:"Climbs high early and dares the next player to follow.",lines:{
  hello:["Goggles on. No brakes."],burn:["Clear skies!"],slam:["Nailed the dive!"],snap:["Barrel roll!"],dump:["Bombs away!"],
  dumped:["Mayday, mayday."],pickup:["Rough landing."],out:["First one through the clouds!"],last:["I meant to crash."]}},
 {id:"burn",name:"Blaze",title:"The firestarter",level:2,color:"#a11a14",style:"Would rather burn the pile than win politely.",lines:{
  hello:["Is it warm in here?"],burn:["Mmm. Toasty."],slam:["Up in flames!"],snap:["Still hot."],dump:["Careful, it is hot."],
  dumped:["Cold. So cold."],pickup:["More fuel for later."],out:["Burned out. In a good way."],last:["Just a few embers left."]}},
 {id:"ghost",name:"Boo",title:"The ghost",level:3,color:"#0a5f4c",style:"Keeps escapes in reserve and haunts the leader.",lines:{
  hello:["You did not see me sit down."],burn:["Gone. Like it was never there."],slam:["Boo!"],snap:["Behind you."],dump:["A gift from beyond."],
  dumped:["How did you see me?"],pickup:["Fine. I will carry it."],out:["And... vanished."],last:["I am not even here."]}},
 {id:"zen",name:"Ohm",title:"The zen one",level:3,color:"#9b2a62",style:"Waits, counts and wastes nothing.",lines:{
  hello:["Breathe in. Play low."],burn:["Let it go."],slam:["The moment was right."],snap:["Balance."],dump:["I release this to you."],
  dumped:["All things return."],pickup:["The pile accepts me."],out:["I was never holding on."],last:["Losing is also a path."]}}
]);
const byId=new Map(ROSTER.map(c=>[c.id,c]));
const aiCharacter=id=>byId.get(id)||null;
/** A line travels as "character.moment", never as text, so clients can only ever show this list. */
const aiLine=key=>{if(typeof key!=="string")return null;const [id,moment]=key.split(".");return byId.get(id)?.lines[moment]?.[0]??null};
module.exports={LEVELS,MOMENTS,ROSTER,aiCharacter,aiLine};
