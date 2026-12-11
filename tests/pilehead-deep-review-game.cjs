"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const {coachTip, eventExplanation, illegalSelectionText, plural, countLabel} =
  require("../apps/web/lib/coach-core.cjs");

// Pluralization, including the "1 cards" regression.
assert.equal(countLabel(1, "card"), "1 card");
assert.equal(countLabel(2, "card"), "2 cards");
assert.equal(countLabel(1, "move"), "1 move");
assert.equal(plural(1, "player"), "player");

// Event explanations restate committed public events with counts and reasons.
const ev = (event, ctx = {}) => eventExplanation(event, {me: 0, actorName: "You", ruleSet: "under-five", ...ctx});
assert.match(ev({type:"take",seat:0,takenCount:1}).text, /collected 1 card from the pile/);
assert.match(ev({type:"take",seat:1,takenCount:6},{actorName:"Bot 1"}).text, /Bot 1 collected 6 cards/);
assert.match(ev({type:"blind-fail",seat:0,takenCount:4}).text, /blind card that was not legal.*collected 4 cards/);
assert.match(ev({type:"followup",seat:0,rank:7}).text, /SNAP.*matching 7.*7 or higher.*does not steal/);
assert.match(ev({type:"followup",seat:0,rank:5}).text, /5 DOWN stays active: the next number must be 1–5/);
assert.match(ev({type:"slam",seat:1,burnedCount:5},{actorName:"Bot 1"}).text, /SLAM.*four matching.*burned 5 cards.*Bot 1 plays again/);
assert.match(ev({type:"play",seat:0,rank:5}).text, /5 DOWN.*next number must be 1–5.*another 5 keeps/);
assert.match(ev({type:"play",seat:0,action:"dump",takenCount:1},{targetName:"Bot 1"}).text, /DUMP.*Bot 1.*collected 1 card/);
assert.match(ev({type:"counter-dump",seat:0,takenCount:3},{targetName:"Bot 1"}).text, /Counter DUMP.*returned 3 cards to Bot 1/);
assert.equal(ev({type:"play",seat:0,rank:9}), null, "ordinary number play needs no extra explanation");
for (const event of [{type:"take",seat:0,takenCount:1},{type:"slam",seat:0,burnedCount:1},
    {type:"play",seat:0,action:"burn",burned:true,burnedCount:1}])
  assert.doesNotMatch(ev(event).text, /\b1 cards\b/);

// Illegal selections explain the actual restriction / stage / turn.
const game = {phase:"play",moves:3,stockCount:10,ruleSet:"under-five",pile:[{kind:"number",rank:9}],
  legal:[{type:"take"}],followup:[],slam:[],pendingCounter:null,pendingDump:null,
  limit:{type:"min",value:9},players:[{up:[]}],finishedOrder:[],loser:null};
const illegal = (g, c) => illegalSelectionText({...game,...g},
  {active:true,stage:"hand",selection:[1],canPlay:false,...c});
assert.match(illegal({}, {selectedCards:[{kind:"number",rank:7,source:"hand"}]}),
  /a 7 is below the current minimum.*9 or higher.*take the pile \(1 card\)/i);
assert.match(illegal({limit:{type:"under"}}, {selectedCards:[{kind:"number",rank:8,source:"hand"}]}),
  /a 8 breaks 5 DOWN.*1–5/);
assert.match(illegal({}, {selectedCards:[{kind:"number",rank:9,source:"up"}]}),
  /Finish the cards in your hand first/);
assert.match(illegal({}, {active:false,selectedCards:[{kind:"number",rank:9,source:"hand"}]}),
  /not your turn yet/);
assert.match(illegal({}, {selection:[1,2],
  selectedCards:[{kind:"number",rank:9,source:"hand"},{kind:"number",rank:10,source:"hand"}]}),
  /Only identical numbers/);

// Coach copy is specific to the live restriction and interrupt.
const ctx = {me:0,active:true,stage:"hand",selection:[],canPlay:false,needsTarget:false};
assert.match(coachTip({...game,limit:{type:"under"},legal:[{type:"play"},{type:"take"}]}, ctx).text,
  /^5 DOWN: .*1–5.*another 5 keeps/);
assert.match(coachTip({...game,followup:[{type:"followup"}]}, {...ctx,active:false}).text,
  /SNAP! Your freshly drawn 9 matches the pile/);
assert.match(coachTip({...game,slam:[{type:"slam"}],pile:[1,2,3]}, {...ctx,active:false}).text,
  /SLAM!.*burn the pile \(3 cards plus your SLAM cards\)/);
assert.match(coachTip(game, {...ctx,selection:[1],
  selectedCards:[{kind:"number",rank:7,source:"hand"}]}).text, /below the current minimum/);
assert.match(coachTip({...game,pendingCounter:{seat:0,count:1}}, ctx).text,
  /return the 1 card you just received/);

// Lobby structure: resume, then two primary choices (Learn prominent, then
// Play now), then the grouped Quick/Solo/Friends switch; anchors preserved.
const table = fs.readFileSync(path.join(root, "apps/web/components/game-table.tsx"), "utf8");
const order = ["Resume game", "Learn with a bot", "Play now vs bot",
  'className="lobby-mode-switch"', 'id="solo-table"', 'id="daily-challenge"',
  'id="private-table"', 'id="online-table"'].map(marker => table.indexOf(marker));
assert.ok(order.every(index => index >= 0), "all lobby markers present: " + order);
assert.deepEqual([...order].sort((a, b) => a - b), order,
  "resume -> Learn -> Play now -> grouped modes -> panels");
for (const anchor of ["#solo-table", "#private-table", "#online-table", "#practice-drills",
    "#daily-challenge", "#resume-local"])
  assert.ok(table.includes(anchor), "deep link preserved: " + anchor);
assert.match(table, /inviteEntry \? <form className="mode-card invite-mode"/,
  "invite entry still bypasses the lobby choices");
assert.match(table, /className="cta learn-primary"/, "Learn is the prominent primary choice");

// Event status is a polite live region; rules open at the top with anchors.
assert.match(table, /className="event-status" role="status" aria-live="polite" aria-atomic="true"/);
assert.match(table, /data-dialog-initial-focus/);
assert.match(table, /dialog\.scrollTop = 0/);
for (const id of ["rules-actions", "rules-five-down", "rules-snap", "rules-slam"])
  assert.ok(table.includes('id="' + id + '"') || table.includes('id={"' + id),
    "rules anchor present: " + id);
assert.match(table, /scrollRulesTo\("rules-snap"\)/);
assert.match(table, /compareDocumentPosition/, "focus trap handles heading focus targets");
assert.doesNotMatch(table, /\} (cards|moves|players)</,
  "no unpluralized count labels left in game-table");

const css = fs.readFileSync(path.join(root, "apps/web/app/arena-experience.css"), "utf8");
assert.match(css, /\.lobby-first-learn \.learn-primary/);
assert.match(css, /\.lobby-first-choices :is\(button,a\):focus-visible/);
assert.match(css, /prefers-reduced-motion:reduce\)\{\.arena-v2 \.rules-modal\{scroll-behavior:auto\}\}/);
assert.match(css, /\.coach-tip \.event-status/);

console.log("PASS deep-review game: lobby choices, event/coach explanations, pluralization, rules anchors/focus");
