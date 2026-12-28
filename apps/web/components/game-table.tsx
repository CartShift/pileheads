"use client";

import Link from "./scene-link";
import SiteHeader, {BrandLink, GameRoomHeader} from "./site-header";
import PwaInstall from "./pwa-install";
import SocialInvite from "./social-invite";
import OfflineControl from "./offline-control";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import dynamic from "next/dynamic";
import { ACTIONS, ACTION_DESCRIPTIONS, cardLabel, PlayingCard, CardRuleSetContext, type DeckTheme } from "./card-view";
import OpponentsStrip from "./opponents-strip";
import CenterBoard from "./center-board";
import PlayerHandArea, { type HandSort } from "./player-hand-area";
import ActionDock from "./action-dock";
import SoundToggle from "./sound-toggle";
import VictoryConfetti from "./victory-confetti";
import {ArenaMenu,ArenaSurface} from "./arena-scene";
import {AnalyticsPreferences} from "./google-analytics";
import TableStandings from "./table-standings";
import PublicDeadline from "./public-deadline";
import TrainingAcademy from "./training-academy";
const MarketingReferral=require("../lib/marketing-referral.cjs") as {invitationHref:(origin:string,room:string)=>string};
import UniverseIllustration from "./universe-illustration";
import {resultCardData} from "../lib/result-card";
import {CardCore,loadCard,saveCard} from "../lib/player-card-client";
import type {RoundGain} from "./round-card";
const ResultShareCore = require("../lib/result-share-core.cjs") as { resultShare: (input: { phase:string; kind:string; players:number; drill:boolean; moves?:number }) => {title:string;text:string;url:string} | null };
import { useGameFeedback } from "../lib/use-game-feedback";
import { usePlaytestInsights } from "../lib/use-playtest-insights";
import {FunnelConsent,useFunnel} from "./funnel-provider";
import {useRoundFunnel} from "../lib/use-round-funnel";
import "../app/round-jungle.css";
import "../app/smart-tables.css";
import {AiProfile,CoverBanner,SmartActions,TableNews,smartSeatName,useTableTalk} from "./smart-table-ui";
import {useTableTick} from "../lib/use-table-tick";
import {giveUpSeat,quickStatus,takeSeat,type QuickStatus} from "../lib/quick-seat";
import PostRoundCapture from "./post-round-capture";
import {recordAggregate} from "../lib/aggregate-client";
import {arrivalChannel} from "../lib/ga4-events";
import MoveTheater, { type MotionLevel } from "./move-theater";
import { useCommittedCardTravel } from "../lib/use-committed-card-travel";
import { useRoundChoreography } from "../lib/use-round-choreography";
import { Engine, type Card, type Event, type Game, type Move } from "../lib/engine";
import { backendOrigin, requestRoom, requestReaction, roomMove, sessionKey, type Room, type RoomGame, type Reaction } from "../lib/room";
import { isReaction, sameReactionScope } from "../../../packages/game-protocol/reaction.cjs";
import {extendedRequest,type Rival} from "../lib/extended-rivalry-client";

// Defer optional panels; keep the engine, hand, board, animation and input synchronous.
const SettingsExtras=dynamic(()=>import("./settings-extras"),{ssr:false,loading:()=> <p role="status">Loading settings…</p>});
const QuickPlayPreview=dynamic(()=>import("./quick-play-preview"),{ssr:false,loading:()=> <p role="status">Loading online play…</p>});
const SmartLobby=dynamic(()=>import("./smart-lobby"),{ssr:false,loading:()=> <p role="status">Loading online play…</p>});
const RoundHistoryConsent=dynamic(()=>import("./round-history-consent"),{ssr:false});
const RivalryHub=dynamic(()=>import("./rivalry-hub"),{ssr:false});
const TableFriends=dynamic(()=>import("./table-friends"),{ssr:false});
const RivalrySavePrompt=dynamic(()=>import("./rivalry-save-prompt"),{ssr:false});
const ResultShare=dynamic(()=>import("./result-share"),{ssr:false});
const RoundRecap=dynamic(()=>import("./round-recap"),{ssr:false});
const RoundReward=dynamic(()=>import("./round-reward"),{ssr:false});
const RoundCard=dynamic(()=>import("./round-card"),{ssr:false});

const LocalTable = require("../lib/local-table-core.cjs") as {
  REACTION_MS:number;
  localBotOpportunity:(engine:typeof Engine,game:Game)=>{seat:number;kind:"dump"|"snap"|"slam"|"turn";ids:string}|null;
  localBotSchedule:(engine:typeof Engine,game:Game)=>{key:string;delayMs:number}|null;
  asLocalRoom:(engine:typeof Engine,game:Game)=>RoomGame;
};
const RoomReconciliation = require("../lib/room-reconciliation.cjs") as {
  disposition:(previous:Room|null,next:Room)=>"apply"|"stale"|"identical";
  selectionBoundary:(previous:Room|null,next:Room)=>boolean;
  retainSelection:(previous:Room,next:Room,selected:number[])=>number[];
  retainSwap:(previous:Room,next:Room,id:number|null)=>number|null;
};
const HandLayout = require("../lib/hand-layout-core.cjs") as {
  computeHandLayout:(count:number,area:{width:number;cardWidth:number})=>{
    handColumns:number;handRows:number;handStep:number;lastRowShift:number;handLayout:CSSProperties;
  };
};
type CoachCard = {kind:string;rank?:number;action?:string;source?:string};
const Coach = require("../lib/coach-core.cjs") as {
  coachTip: (game: RoomGame, context: {me:number;active:boolean;stage:string;selection:number[];
    canPlay:boolean;needsTarget:boolean;selectedAction?:string;selectedCards?:CoachCard[]}) => {id:string;text:string}|null;
  roundOutcome: (game: RoomGame, me:number) => {kind:string;title:string;description:string}|null;
  eventExplanation: (event: RoomGame["events"][number]|undefined, context: {me:number;actorName?:string;
    targetName?:string;ruleSet?:string}) => {id:string;text:string}|null;
  illegalSelectionText: (game: RoomGame, context: {active:boolean;stage:string;selection:number[];
    selectedCards?:CoachCard[];canPlay:boolean}) => string;
  countLabel: (count:number,singular:string,pluralForm?:string) => string;
  turnTitle: (game:RoomGame, context:{me:number;active:boolean;needsTarget:boolean;nameForSeat:(seat:number)=>string}) => string;
  selectionStatus: (game:RoomGame, context:{active:boolean;busy:boolean;needsTarget:boolean;canPlay:boolean;selectedCards:CoachCard[]}) => string|null;
};
type DrillId = "snap" | "slam" | "counter" | "reset" | "ghost" | "down-five" | "skip" | "burn" | "dump";
const Academy=require("../lib/academy-core.cjs") as {KEY:string;normalize:(value:unknown)=>DrillId[];decode:(raw:string|null)=>DrillId[];encode:(ids:DrillId[])=>string;achieved:(id:DrillId,startMove:number,events:Game["events"])=>boolean};
const Drills = require("../lib/practice-drills.cjs") as {
  DRILLS: {id:DrillId;label:string;description:string}[];
  buildDrill: (engine:typeof Engine,id:DrillId)=>Game;
};
const Daily=require("../lib/daily-challenge.cjs") as {KEY:string;challengeFor:(now:number)=>{date:string;id:DrillId};completed:(raw:string|null,date:string)=>boolean;share:(date:string)=>{title:string;text:string;url:string}};
type Mode = "home" | "local" | "online";
const SAVE_KEY = "stack-next-local-save-v1";
const THEME_KEY = "stack-next-deck-theme-v1";
const BOT_TIPS_KEY = "pileheads-bot-tips-v1";
const PRACTICE_KEY = "stack-next-practice-mode-v1";
const FINAL_DUEL_KEY = "stack-final-duel-default-v1";
const HAND_SORT_STORAGE = "pileheads.hand-sort.v1";
type EndgameRule = "classic" | "final-duel";
// Persistence is best-effort: a blocked/quota-limited browser must still play.
function readPreference(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function writePreference(key: string, value: string): boolean {
  try { window.localStorage.setItem(key, value); return true; } catch { return false; }
}
function orderedHand(cards: Card[], mode: HandSort) {
  if (mode === "dealt") return cards;
  const weight = (card: Card) => card.kind === "number" ? card.rank || 0 :
    11 + ACTIONS.indexOf(card.action || "reset");
  return cards.toSorted((a,b) =>
    (mode === "asc" ? 1 : -1) * (weight(a) - weight(b)) || a.id - b.id);
}
function loadSavedGame(): Game | null {
  try {
    const data = JSON.parse(readPreference(SAVE_KEY) || "null");
    if (data?.version !== 1 || data.game?.version !== Engine.VERSION) return null;
    Engine.invariant(data.game);
    if (!["setup", "play", "over"].includes(data.game.phase)) return null;
    return data.game as Game;
  } catch { return null; }
}
const ROOM_ERRORS: Record<string,string> = {
  stale_revision: "Someone moved first. The table is syncing.",
  network_unavailable: "The game server is unreachable. Check your connection and try again.",
  invalid_response: "The server returned an unexpected table update. Check your connection and synchronize again.",
  request_timeout: "The game server is taking too long to respond. Refreshing is safe.",
  service_unavailable: "The game service is temporarily unavailable.",
  online_not_configured: "Online play is not configured on the game server.",
  room_expired: "This room expired. Create a new one to play.",
  not_member: "This browser no longer owns a seat in this room.",
  room_not_found: "We couldn't find that room.",
  full: "This table is full. Ask for a new invitation or create a room.",
  host_only: "Only the host can do this.",
  player_not_disconnected: "That player has reconnected or has not been away long enough.",
  recovery_unavailable: "Recovery is not available in this match.",
  not_player_turn: "That player is not currently holding up the table.",
  already_ready: "That player is already ready.",
  illegal_move: "That move is not allowed. Choose a legal card or take the pile.",
  wrong_layer: "Choose cards from your current hand or table layer.",
  room_full: "This table is full. Ask your friend for a new invitation or create a room.",
  invalid_code: "Enter the eight-character room code from your invitation.",
  room_rules_changed: "This room uses old rules and can no longer be opened.",
  already_started: "The round has already started.",
  waiting_for_players: "Everyone must join and be ready before starting.",
  tournament_withdrawn:"This tournament has ended because a player withdrew.",
  rate_limited: "Too many attempts. Try again shortly.",
  quick_closed: "Quick Play is taking a break. You can still play bots or friends.",
  quick_table: "That is a Quick Play table. It has no invitation, so take a seat from Quick Play.",
  seat_closed: "That match has ended. Take a new seat from Quick Play.",
  bad_origin: "This game frontend is not authorized by the multiplayer server."
};
const messageForError = (message: string) =>
  ROOM_ERRORS[message] || "The action could not be completed. Try again or refresh the table.";
const humanLabel = (n: number) => n === 0 ? "You" : `Bot ${n}`;
const sameFace = (a?: Card, b?: Card) => !!a && !!b &&
  a.kind === b.kind && (a.kind === "number" ? a.rank === b.rank : a.action === b.action);
const identicalIds = (left: number[], right: number[]) =>
  left.length === right.length && left.every(id => right.includes(id));


function createGame(players: number, endgameRule: EndgameRule,
  starterSeat: number | null = null, practice = false, ruleSet: "original"|"under-five" = "under-five"): Game {
  const g = Engine.create({ players, endgameRule, ruleSet, seed: Math.floor(Math.random() * 4294967296) });
  g.starterSeat = starterSeat ?? (practice ? 0 : Math.floor(Math.random() * players));
  g.starterReason = practice ? "practice" : starterSeat === null ? "draw" : "winner";
  for (let seat = 1; seat < players; seat++) Engine.autoSetup(g, seat);
  g.setupReady = Array.from({ length: players }, (_, i) => i !== 0);
  return g;
}


/** One dealt round. A rematch at the same table starts a new series. */
const roundKey=(room:Room)=>"online:"+room.code+":"+((room.game.smart?.match??1)>1?room.game.smart!.match+".":"")+room.game.round;

export default function GameTable() {
  const {emit:emitFunnel}=useFunnel();
  const [mode, setMode] = useState<Mode>("home");
  const [offlineNetwork,setOfflineNetwork]=useState(false);
  useEffect(()=>{
    const detect=()=>setOfflineNetwork(!navigator.onLine);
    detect();
    window.addEventListener("online",detect);window.addEventListener("offline",detect);
    return()=>{window.removeEventListener("online",detect);window.removeEventListener("offline",detect);};
  },[]);
  const [local, setLocal] = useState<Game | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [name, setName] = useState("Player");
  const [joinCode, setJoinCode] = useState("");
  const [inviteEntry, setInviteEntry] = useState(false);
  const [restoringSeat,setRestoringSeat]=useState(false);
  const [lastRoom,setLastRoom]=useState<string|null>(null);
  const [selectedRival,setSelectedRival]=useState<string|null>(null);
  const [challengeNotice,setChallengeNotice]=useState<{code:string;text:string}|null>(null);
  const challengeFlight=useRef(false);
  const [creatingChallenge,setCreatingChallenge]=useState(false);
  const [lobbyMode,setLobbyMode]=useState<"solo"|"friends"|"online">("solo");
  const visibleLobbyMode=offlineNetwork?"solo":lobbyMode;
  // Fragment links remain shareable; invitation URLs still use their own
  // dedicated form. No navigation or game state changes when switching modes.
  useEffect(()=>{
    const sync=()=>{
      const hash=window.location.hash;
      const rival=hash.match(/^#rival=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i)?.[1];
      if(rival){setSelectedRival(rival);setLobbyMode("friends");history.replaceState(history.state,"","#private-table");return}
      if(hash==="#private-table")setLobbyMode("friends");
      else if(hash==="#online-table")setLobbyMode("online");
      else if(hash==="#solo-start"||hash==="#solo-table"||hash==="#practice-drills"||hash==="#daily-challenge")setLobbyMode("solo");
    };
    sync();
    window.addEventListener("hashchange",sync);
    return()=>window.removeEventListener("hashchange",sync);
  },[]);
  function selectLobbyMode(next:"solo"|"friends"|"online"){
    setLobbyMode(next);
    const hash=next==="friends"?"#private-table":next==="online"?"#online-table":"#solo-table";
    if(window.location.hash!==hash)history.replaceState(history.state,"",hash);
  }
  const [players, setPlayers] = useState(2);
  const [botTips,setBotTips]=useState(true);
  const [onlineHumans, setOnlineHumans] = useState(2);
  const [onlineBots, setOnlineBots] = useState(0);
  const [roundLimit,setRoundLimit]=useState<3|5|10|null>(null);
  const [selection, setSelection] = useState<number[]>([]);
  const [swapHand, setSwapHand] = useState<number | null>(null);
  const [needsTarget, setNeedsTarget] = useState(false);
  const restoreDumpFocus=useRef(false);
  const cancelDumpTarget=useCallback(()=>{
    restoreDumpFocus.current=true;
    setNeedsTarget(false);
  },[]);
  useLayoutEffect(()=>{
    if(needsTarget){
      const heading=document.querySelector<HTMLElement>("[data-dump-target-heading]");
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
    }else if(restoreDumpFocus.current){
      restoreDumpFocus.current=false;
      const play=document.querySelector<HTMLButtonElement>('[data-hotkey="play"]');
      if(play&&!play.disabled){
        play.focus({preventScroll:true});
        play.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
      }
    }
  },[needsTarget]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumeGame, setResumeGame] = useState<Game | null>(null);
  const [newLocalRequest,setNewLocalRequest]=useState<{coach:boolean;auto:boolean}|null>(null);
  const deckTheme: DeckTheme = "refined";
  const [handSort, setHandSort] = useState<HandSort>("dealt");
  const handStageRef = useRef<HTMLDivElement | null>(null);
  const [handArea, setHandArea] = useState({ width: 0, cardWidth: 0 });
  const [motionLevel, setMotionLevel] = useState<MotionLevel>("balanced");
  const [endgameRule, setEndgameRule] = useState<EndgameRule>("classic");
  const [pendingRule, setPendingRule] = useState<EndgameRule | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [drill, setDrill] = useState<{id:DrillId;startMove:number;dailyDate?:string}|null>(null);
  const [daily,setDaily]=useState<{date:string;id:DrillId}|null>(null);
  const [dailyDone,setDailyDone]=useState(false);
  useEffect(()=>{
    const refresh=()=>{const next=Daily.challengeFor(Date.now());setDaily(previous=>previous?.date===next.date?previous:next);setDailyDone(Daily.completed(readPreference(Daily.KEY),next.date));};
    let timer:number|undefined;
    const stop=()=>{if(timer!==undefined){window.clearInterval(timer);timer=undefined;}};
    const visible=()=>{if(document.hidden){stop();return;}refresh();if(timer===undefined)timer=window.setInterval(refresh,30000);};
    visible();window.addEventListener("focus",visible);document.addEventListener("visibilitychange",visible);
    return()=>{stop();window.removeEventListener("focus",visible);document.removeEventListener("visibilitychange",visible);};
  },[]);
  const [drillChoice, setDrillChoice] = useState<DrillId>("snap");
  const [mastered,setMastered]=useState<DrillId[]>([]);
  const [cardGain,setCardGain]=useState<RoundGain|null>(null);
  useEffect(()=>setMastered(Academy.decode(readPreference(Academy.KEY))),[]);
  const drillPassed=!!drill&&!!local&&Academy.achieved(drill.id,drill.startMove,local.events);
  useEffect(()=>{
    if(mode!=="local"||!drillPassed||!drill?.dailyDate||drill.dailyDate!==Daily.challengeFor(Date.now()).date)return;
    writePreference(Daily.KEY,drill.dailyDate);setDailyDone(true);
  },[mode,drill,drillPassed]);
  useEffect(()=>{
    if(mode!=="local"||!drill||!drillPassed)return;
    const saved=Academy.decode(readPreference(Academy.KEY));
    const next=Academy.normalize([...saved,...mastered,drill.id]);
    if(next.length===mastered.length&&next.every((id,i)=>id===mastered[i]))return;
    setMastered(next);
    writePreference(Academy.KEY,Academy.encode(next));
  },[mode,drill,drillPassed,mastered]);
  const [coachDismissed, setCoachDismissed] = useState(false);
  const [onlineCoachDismissed,setOnlineCoachDismissed]=useState(false);
  useEffect(()=>{setOnlineCoachDismissed(readPreference("pileheads-online-coach-dismissed-v1")==="true");},[]);
  const [lobbyDestination,setLobbyDestination]=useState<"private-table"|"practice-drills"|"online-table"|"daily-challenge"|null>(null);
  useEffect(()=>{
    if(mode!=="home"||!lobbyDestination)return;
    const target=document.getElementById(lobbyDestination);
    if(target instanceof HTMLDetailsElement)target.open=true;
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"start"});
    setLobbyDestination(null);
  },[mode,lobbyDestination]);
  useEffect(()=>{
    if(mode!=="home"||(window.location.hash!=="#practice-drills"&&window.location.hash!=="#daily-challenge"))return;
    const target=document.getElementById(window.location.hash.slice(1));
    if(target instanceof HTMLDetailsElement)target.open=true;
    target?.scrollIntoView({block:"start"});
  },[mode,daily]);
  const resultTitleRef = useRef<HTMLHeadingElement | null>(null);
  const resultCursor = useRef({key:"",phase:"home",move:0});
  const [finishBeat,setFinishBeat]=useState<string|null>(null);
  const resultFocusPending=useRef(false);
  const finishTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const [showRules, setShowRules] = useState(false);
  const [pileOpen, setPileOpen] = useState(false);
  const [inspectSeat, setInspectSeat] = useState<number | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [connected, setConnected] = useState(false);
  const [httpSyncFailed,setHttpSyncFailed]=useState(false);
  const [manualSync,setManualSync]=useState(false);
  const [connectionRetry, setConnectionRetry] = useState(0);
  // Retry generation triggers a new socket; failure count is reset on auth.
  const reconnectAttempts = useRef(0);
  // Heartbeat timestamps are diagnostic only: never rerender all animated
  // cards just because an identical HTTP state was polled.
  const lastSyncAt = useRef(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [manualInvite,setManualInvite]=useState("");
  useEffect(()=>{
    if(!copiedInvite)return;
    const timer=window.setTimeout(()=>setCopiedInvite(false),3000);
    return ()=>window.clearTimeout(timer);
  },[copiedInvite]);
  const [socialInviteCode,setSocialInviteCode]=useState<string|null>(null);
  const [muteReactions,setMuteReactions]=useState(false);
  const [reactionClock, setReactionClock] = useState(0);
  // Presentation preference is local-only; never part of multiplayer game state.
  useEffect(() => {
    try {
      setMuteReactions(readPreference("stack-mute-reactions-v1")==="true");
      const value = readPreference("stack-motion-level-v1");
      if (value === "full" || value === "balanced" || value === "reduced")
        setMotionLevel(value);
    } catch {}
  }, []);
  const changeMotionLevel = (next: MotionLevel) => {
    setMotionLevel(next);
    try { localStorage.setItem("stack-motion-level-v1", next); } catch {}
  };
  const reactionSetting=<label className="rule-toggle">
    <input type="checkbox" checked={muteReactions} onChange={event=>{
      setMuteReactions(event.target.checked);writePreference("stack-mute-reactions-v1",String(event.target.checked));
    }}/>
    <span><strong>Mute opponent reactions</strong><small>Hide emoji reactions and AI table talk on this device. Your game and outgoing reactions are unaffected.</small></span>
  </label>;
  const motionSetting = <label className="motion-setting">
    <strong>Motion & effects</strong>
    <select aria-label="Motion and effects" value={motionLevel}
      onChange={event => changeMotionLevel(event.target.value as MotionLevel)}>
      <option value="balanced">Balanced (recommended)</option>
      <option value="full">Full effects</option>
      <option value="reduced">Reduced motion</option>
    </select>
    <small>Only confirmed actions produce effects. System reduced-motion preferences always take priority.</small>
  </label>;

  const inFlight = useRef(false);
  const roomRef = useRef<Room | null>(null);
  const tokenRef = useRef<string | null>(null);
  const localRef = useRef<Game | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const roomEpoch = useRef(0);
  // One snapshot request per room/session at a time; a new invalidation while
  // fetching queues one trailing refresh rather than racing older responses.
  const syncFlight = useRef<{epoch: number; code: string; token: string;
    queued: {quiet: boolean; heartbeat: boolean} | null} | null>(null);
  const lastHeartbeat = useRef({epoch: -1, at: 0});
  const freshDealKey = useRef<string | null>(null);
  // A successful blind flip animates only on a *new committed move*, never when
  // resuming an old local game or reconnecting to an existing online room.
  const blindMotionCursor = useRef({ key: "", move: 0 });
  const [freshBlindMove, setFreshBlindMove] = useState<number | null>(null);

  // Quick Play: null until the server has said whether smart tables are open.
  const [quick,setQuick]=useState<QuickStatus|null>(null);
  const [seating,setSeating]=useState(false);
  const [seatError,setSeatError]=useState("");
  const seatSearch=useRef(0);
  const [confirmLeave,setConfirmLeave]=useState(false);
  useEffect(()=>{
    if(mode!=="home"||offlineNetwork)return;
    let live=true;
    const load=()=>{if(!document.hidden)quickStatus().then(s=>{if(live)setQuick(s)},()=>{if(live)setQuick(old=>old??{open:false,people:0})})};
    load();
    const timer=lobbyMode==="online"?setInterval(load,30000):undefined;
    return()=>{live=false;clearInterval(timer)};
  },[mode,offlineNetwork,lobbyMode]);

  const applyRoom = useCallback((next: Room) => {
    const previous = roomRef.current;
    if (RoomReconciliation.disposition(previous,next) !== "apply") return;
    if (previous && RoomReconciliation.selectionBoundary(previous,next)) {
      setSelection(selected => RoomReconciliation.retainSelection(previous,next,selected));
      setSwapHand(id => RoomReconciliation.retainSwap(previous,next,id));
      // A target confirmation is always bound to its displayed revision.
      setNeedsTarget(false);
    }
    if (next.session) {
      tokenRef.current = next.session;
      if (!writePreference(sessionKey(next.code), next.session)) {
        setNotice("This browser cannot save your room session. Keep this tab open to retain your seat.");
      }
    }
    arrivalChannel(); // capture arrival before rewriting URL to a room code
    writePreference("pileheads-last-room-v1",next.code);setLastRoom(next.code);
    roomRef.current = next;
    setRoom(next);
    setHttpSyncFailed(false);
    lastSyncAt.current = Date.now();
    setMode("online");
    history.replaceState(null, "", `/play?room=${encodeURIComponent(next.code)}`);
  }, []);

  const synchronize = useCallback(async (code: string, token: string, quiet = false, heartbeat = true) => {
    const epoch = roomEpoch.current;
    const active = syncFlight.current;
    if (active && active.epoch === epoch && active.code === code && active.token === token) {
      active.queued = {quiet: (active.queued?.quiet ?? true) && quiet,
        heartbeat: (active.queued?.heartbeat ?? false) || heartbeat};
      return;
    }
    const flight: NonNullable<typeof syncFlight.current> = {epoch, code, token, queued: null};
    syncFlight.current = flight;
    let options: {quiet: boolean; heartbeat: boolean} | null = {quiet, heartbeat};
    try {
      while (options && epoch === roomEpoch.current) {
        const {quiet: silent, heartbeat: wantsHeartbeat} = options;
        flight.queued = null;
        // An invalidation is read-only. Periodic recovery reads refresh
        // presence at most every 8 seconds, comfortably below the 25s TTL.
        const beat = wantsHeartbeat && (!silent || lastHeartbeat.current.epoch !== epoch ||
          Date.now() - lastHeartbeat.current.at >= 8000);
        try {
          const next = await requestRoom({ action: "state", code, heartbeat: beat }, token);
          if (epoch !== roomEpoch.current || (roomRef.current && roomRef.current.code !== code)) return;
          if (beat) lastHeartbeat.current = {epoch, at: Date.now()};
          applyRoom(next);
          lastSyncAt.current = Date.now();
          // A successful authoritative read restores transport health even
          // when reconciliation deliberately skips an identical snapshot.
          setHttpSyncFailed(false);
          if (!silent) setNotice("");
        } catch (err) {
          if (epoch !== roomEpoch.current) return;
          setHttpSyncFailed(true);
          if (!silent) setNotice(messageForError(err instanceof Error ? err.message : "network_unavailable"));
        }
        options = flight.queued;
      }
    } finally {
      if (syncFlight.current === flight) syncFlight.current = null;
    }
  }, [applyRoom]);

  useEffect(() => {
    arrivalChannel();
    const params = new URLSearchParams(window.location.search);
    const code = params.get("room")?.trim().toUpperCase();
    const savedName = readPreference("stack-next-display-name");
    if (savedName) setName(savedName);
    writePreference(THEME_KEY, "refined");
    setResumeGame(loadSavedGame());
    const last=readPreference("pileheads-last-room-v1");if(last&&readPreference(sessionKey(last)))setLastRoom(last);
    setPracticeMode(readPreference(PRACTICE_KEY) === "true");
    setBotTips(readPreference(BOT_TIPS_KEY) !== "false");
    setEndgameRule(readPreference(FINAL_DUEL_KEY) === "final-duel" ? "final-duel" : "classic");
    const savedSort=readPreference(HAND_SORT_STORAGE);
    if(savedSort==="asc"||savedSort==="desc"||savedSort==="dealt")setHandSort(savedSort);
    if(!params.has("room")){
      if(window.location.hash==="#play-bot"){requestLocalGame(true,true);return;}
      if(window.location.hash==="#resume-local"){
        const saved=loadSavedGame();
        if(saved)resumeLocal();
        else setNotice("Your saved match is no longer available. Start a new game to keep playing.");
      }
      return;
    }
    if(!code||!/^[A-Z0-9]{8}$/.test(code)){
      setLobbyMode("friends");setNotice("This invitation link is incomplete or invalid. Enter a room code or create a new room.");return;
    }
    setInviteEntry(true);
    setJoinCode(code);
    const token = readPreference(sessionKey(code));
    if (token) { tokenRef.current = token; setRestoringSeat(true);void synchronize(code, token).finally(()=>setRestoringSeat(false)); }
    else arrivalChannel(true);
  }, [synchronize]);

  const submit = useCallback(async (payload: Record<string, unknown>, noAuth = false) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setNotice("");
    const epoch = roomEpoch.current;
    try {
      const next = await requestRoom(payload, noAuth ? null : tokenRef.current);
      if (epoch !== roomEpoch.current) return;
      if (payload.action === "create" && next.game.phase === "setup")
        freshDealKey.current = "online:" + next.code + ":" + next.game.round;
      applyRoom(next);
      // The server re-reads the committed revision; this hint carries no
      // private state or client-asserted revision and is safe on older hubs.
      const live = wsRef.current;
      if (!noAuth && payload.code === next.code && live?.readyState === WebSocket.OPEN) {
        try { live.send(JSON.stringify({type: "sync-hint"})); } catch { /* polling still converges */ }
      }
      if(payload.action==="join"){emitFunnel("room_joined");void recordAggregate("room_joined",arrivalChannel());}
      // Background bot progress is not a user gesture. applyRoom already
      // reconciles selection against its authoritative snapshot.
      if (payload.action !== "advance") {
        setSelection([]); setSwapHand(null); setNeedsTarget(false);
      }
      return next;
    } catch (err) {
      if (epoch !== roomEpoch.current) return;
      const message = err instanceof Error ? err.message : "network_unavailable";
      setNotice(messageForError(message));
      if(payload.action==="join")void recordAggregate("join_error",arrivalChannel());
      // A transport failure can occur AFTER the database committed a move.
      // Keep the command locked during one bounded, read-only reconciliation;
      // never replay an unknown-result mutation, including SNAP or SLAM.
      if ((message === "request_timeout" || message === "network_unavailable" || message === "invalid_response") &&
          !noAuth && roomRef.current && tokenRef.current) {
        const code = roomRef.current.code, token = tokenRef.current;
        const controller = new AbortController();
        const recoveryTimer = setTimeout(() => controller.abort(), 4000);
        setNotice("Connection interrupted. Checking the latest table state…");
        try {
          const fresh = await requestRoom({action:"state",code,heartbeat:true},token,controller.signal);
          if (epoch !== roomEpoch.current) return;
          applyRoom(fresh);
          setNotice("Table synchronized. Check the latest state before playing again.");
        } catch {
          if (epoch === roomEpoch.current)
            setNotice("Could not confirm the action. Reconnect or refresh to check the table; the action was not sent again.");
        } finally { clearTimeout(recoveryTimer); }
      } else if (message === "stale_revision" && roomRef.current && tokenRef.current) {
        const code = roomRef.current.code, token = tokenRef.current;
        try {
          const fresh = await requestRoom({ action: "state", code, heartbeat: true }, token);
          if (epoch !== roomEpoch.current) return;
          applyRoom(fresh);
          // Safe repeatable lobby operations must not become a manual race
          // between guests. NEVER silently retry a card move, SNAP or SLAM.
          if (payload.action === "ready" || payload.action === "swap" ||
              payload.action === "settings") {
            const retry = await requestRoom({ ...payload, revision: fresh.revision }, token);
            if (epoch !== roomEpoch.current) return;
            applyRoom(retry);
            setNotice("");
          }
        } catch (retryError) {
          if (epoch !== roomEpoch.current) return;
          setNotice(messageForError(retryError instanceof Error ? retryError.message : "network_unavailable"));
        }
      }
    } finally {
      // A request belonging to a room the player has already left must not
      // clear the in-flight lock for a newer room's request.
      if (epoch === roomEpoch.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }, [applyRoom, synchronize, emitFunnel]);

  // Take a seat at a Quick Play table. Cancelling a request that already
  // reached the server gives the seat straight back.
  const findSeat=useCallback(async(avoid?:string)=>{
    const search=++seatSearch.current,epoch=roomEpoch.current;
    setSeating(true);setSeatError("");setNotice("");
    try{
      const {room:next,token}=await takeSeat(avoid);
      if(search!==seatSearch.current||epoch!==roomEpoch.current){giveUpSeat(next.code,token);return;}
      tokenRef.current=token;
      if(next.game.phase==="setup"&&next.game.moves===0)freshDealKey.current=roundKey(next);
      applyRoom(next);
      if(next.game.phase!=="setup")window.scrollTo({top:0});
      emitFunnel("room_joined");void recordAggregate("room_joined",arrivalChannel());
    }catch(error){
      if(search!==seatSearch.current)return;
      const message=error instanceof Error?error.message:"network_unavailable";
      if(message==="quick_closed")setQuick({open:false,people:0});
      setSeatError(messageForError(message));
      void recordAggregate("join_error",arrivalChannel());
    }finally{if(search===seatSearch.current)setSeating(false)}
  },[applyRoom,emitFunnel]);
  // A new deal starts at the top of the page, not where the results were read.
  const smartDeal=room?.game.smart&&room.game.phase==="setup"?roundKey(room):null;
  useEffect(()=>{if(smartDeal)window.scrollTo({top:0})},[smartDeal]);
  const cancelSeat=()=>{seatSearch.current++;setSeating(false)};
  useTableTick(mode==="online"?room:null,useCallback(()=>tokenRef.current,[]),applyRoom,useCallback(()=>{
    // Alone with AI there is nobody else to tell.
    if((roomRef.current?.game.smart?.seats.filter(s=>s.ai===undefined).length??0)<2)return;
    const live=wsRef.current;
    if(live?.readyState===WebSocket.OPEN){try{live.send(JSON.stringify({type:"sync-hint"}))}catch{/* polling still converges */}}
  },[]));

  // Store only local bot matches. Online secrets/state stay in their existing
  // per-room storage; never persist another player's private cards.
  useEffect(() => {
    if (mode !== "local" || !local || drill) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, game: local }));
      setResumeGame(local);
    } catch { /* private browsing/quota: current match remains playable */ }
  }, [mode, local, drill]);
  useEffect(() => {
    if (mode !== "local" || !local || drill) return;
    try { localStorage.setItem(PRACTICE_KEY, String(practiceMode)); } catch {}
  }, [mode, local, practiceMode, drill]);

  const applyReaction = useCallback((reaction: unknown) => {
    const old = roomRef.current;
    if (!old || !isReaction(reaction) || reaction.seat >= old.game.players.length) return;
    if (old.game.reactions?.some(event => event.id === reaction.id)) return;
    const next: Room = { ...old, game: { ...old.game,
      reactions: [...(old.game.reactions || []), reaction].slice(-24) } };
    roomRef.current = next;
    setRoom(next);
  }, []);

  async function sendReaction(kind: Reaction["kind"]) {
    if (mode !== "online" || !roomRef.current || !tokenRef.current) return;
    const code=roomRef.current.code, token=tokenRef.current;
    const scope={epoch:roomEpoch.current,code,round:roomRef.current.game.round};
    const stillCurrent=()=>sameReactionScope(scope,{epoch:roomEpoch.current,code:roomRef.current?.code,round:roomRef.current?.game.round});
    const socket = wsRef.current;
    try {
      if (connected && socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "react", kind }));
        return;
      }
      const reaction=await requestReaction(code,kind,token);
      if(stillCurrent())applyReaction(reaction);
    } catch (error) {
      if(stillCurrent())setNotice(error instanceof Error ? error.message.replaceAll("_", " ") : "Reaction unavailable");
    }
  }

  // One socket per room: a missed 'ready' handshake is treated as offline.
  // Reconnect after a close, then reconcile the authoritative HTTP snapshot.
  useEffect(() => {
    if (mode !== "online" || !room?.code || !tokenRef.current) return;
    const code = room.code, token = tokenRef.current;
    const wsUrl = new URL(`${backendOrigin || window.location.origin}/api/pilehead/live`);
    wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let ws: WebSocket;
    try { ws = new WebSocket(wsUrl.toString()); } catch {
      const backoff = Math.min(20000, 1000 * 2 ** Math.min(reconnectAttempts.current++, 5));
      retryTimer = setTimeout(() => setConnectionRetry(n => n + 1), backoff);
      return () => { cancelled = true; if (retryTimer) clearTimeout(retryTimer); };
    }
    wsRef.current = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: "auth", code, token }));
    ws.onmessage = ev => {
      if (cancelled || wsRef.current !== ws) return;
      try {
        const packet = JSON.parse(ev.data);
        if (packet.type === "ready") {
          reconnectAttempts.current = 0;
          setConnected(true);
          void synchronize(code, token, true, false);
        }
        if (packet.type === "reaction") applyReaction(packet.reaction);
        if (packet.type === "reaction-error") setNotice("Reactions are limited. Try again soon.");
        if (packet.type === "invalidate" &&
            (packet.force || packet.revision > (roomRef.current?.revision ?? -1))) {
          void synchronize(code, token, true, false);
        }
      } catch { /* transport errors are recovered by polling */ }
    };
    ws.onclose = event => {
      if (cancelled) return;
      setConnected(false);
      // Invalid sessions and origin/policy rejections are not network outages.
      if (event.code === 1008) {
        setNotice("Room session rejected. Rejoin this room or create a new one.");
        return;
      }
      const backoff = Math.min(20000, 1000 * 2 ** Math.min(reconnectAttempts.current++, 5));
      retryTimer = setTimeout(() => setConnectionRetry(n => n + 1),
        backoff + Math.floor(Math.random() * 250));
    };
    ws.onerror = () => { if (!cancelled && wsRef.current === ws) setConnected(false); };
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      ws.close();
      if (wsRef.current === ws) wsRef.current = null;
    };
  }, [mode, room?.code, connectionRetry, synchronize, applyReaction]);

  // Polling is a recovery path when push is active, never the renderer.
  useEffect(() => {
    if (mode !== "online" || !room?.code || !tokenRef.current) return;
    const code = room.code, token = tokenRef.current;
    const interval = window.setInterval(
      () => void synchronize(code, token, true), connected ? 9500 : 1700
    );
    // Mobile browsers suspend background timers and sockets. Refresh as soon
    // as the page becomes usable again, not at the next periodic tick.
    const resume = () => {
      if (document.visibilityState !== "visible") return;
      void synchronize(code, token, true);
    };
    const restorePage = (event: PageTransitionEvent) => { if (event.persisted) resume(); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", restorePage);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", restorePage);
    };
  }, [mode, room?.code, connected, synchronize]);

  const commitLocal = useCallback((change: (g: Game) => void) => {
    // Do not mutate from inside a React state updater: Strict Mode can invoke
    // updater functions twice. Every physical move is committed exactly once.
    const previous = localRef.current;
    if (!previous) return;
    try {
      const next = structuredClone(previous);
      change(next);
      Engine.invariant(next);
      if (next.events.length > 96) next.events.splice(0, next.events.length - 96);
      localRef.current = next;
      setLocal(next);
      // The player card fills from real bot matches, never from drills.
      // Storage failure must not affect a committed game move.
      if(!drill&&next.moves!==previous.moves){
        const result=CardCore.advanceLocal(loadCard(),previous,next),key="local:"+next.seed;
        if((result.finished||result.unlocked.length)&&saveCard(result.card))setCardGain(old=>({key,finished:result.finished,unlocked:[...(old?.key===key?old.unlocked:[]),...result.unlocked]}));
      }
      setNotice("");
      setSelection([]);
      setNeedsTarget(false);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Invalid action");
    }
  }, [drill]);

  // SNAP/SLAM are interrupts: the bot can act even while it is a human's turn.
  // This is the same priority contract used by Classic and the online server.
  const localBotSchedule = mode === "local" && local && local.phase === "play" &&
    !(drill && local.moves === drill.startMove) ? LocalTable.localBotSchedule(Engine,local) : null;
  const localBotKey = localBotSchedule?.key;
  const reactionWindow = localBotSchedule?.delayMs === LocalTable.REACTION_MS;
  const localBotDelay = reactionWindow&&practiceMode?5000:localBotSchedule?.delayMs;
  useEffect(() => {
    if (!localBotKey || localBotDelay === undefined) return;
    const timer = window.setTimeout(() => {
      // Never let an expired timer advance a newly opened reaction window.
      const current = localRef.current;
      if (!current || LocalTable.localBotSchedule(Engine,current)?.key !== localBotKey) return;
      commitLocal(game => {
        const opportunity = LocalTable.localBotOpportunity(Engine,game);
        if (!opportunity) return;
        const { seat, kind } = opportunity;
        if (kind === "dump") Engine.resolveDump(game, seat, Engine.botDumpTarget(game, seat));
        else if (kind === "snap") Engine.move(game, seat, Engine.followUpOptions(game, seat)[0]);
        else if (kind === "slam") Engine.move(game, seat, Engine.slamOptions(game, seat)[0]);
        else Engine.move(game, seat, Engine.choose(game, seat));
      });
    }, localBotDelay);
    return () => clearTimeout(timer);
  }, [localBotKey, localBotDelay, commitLocal]);

  // Human-triggered bot advance remains server-authoritative in online rooms.
  useEffect(() => {
    if (mode !== "online" || !room || room.game.smart || room.game.tournamentWithdrawal || room.game.phase !== "play" || busy) return;
    const g = room.game;
    if (!(g.botSeats.includes(g.pendingDump?.seat ?? g.turn) || g.botFollowupReady || g.botSlamReady)) return;
    const timer = setTimeout(() => {
      const latest = roomRef.current;
      if (latest && !latest.game.tournamentWithdrawal && !inFlight.current) void submit({
        action: "advance", code: latest.code, revision: latest.revision
      });
    }, 750);
    return () => clearTimeout(timer);
  }, [mode, room?.revision, room?.game.turn, room?.game.phase, room?.game.botFollowupReady,
    room?.game.botSlamReady, room?.game.pendingDump?.seat, busy, submit]);

  const g = useMemo(() => mode === "local" && local ? LocalTable.asLocalRoom(Engine,local) : mode === "online" ? room?.game : null,
    [mode, local, room]);
  const visualGameKey = mode === "local" ? "local:" + local?.seed :
    mode === "online" && room ? roundKey(room) : "home";
  useEffect(()=>{
    if(!g||drill||g.phase!=="play")return;
    const exit=()=>{void recordAggregate("game_page_exit",arrivalChannel());};
    window.addEventListener("pagehide",exit);return()=>window.removeEventListener("pagehide",exit);
  },[g?.phase,!!drill]);
  // Online rounds count once per room round, also after a reload of the result.
  const onlineFirst=mode==="online"&&room&&g?.phase==="over"?g.finishedOrder[0]===room.me:null;
  useEffect(()=>{
    if(onlineFirst===null)return;
    const result=CardCore.record(loadCard(),{key:visualGameKey,first:onlineFirst});
    if(result.finished&&saveCard(result.card))setCardGain({key:visualGameKey,finished:true,unlocked:result.unlocked});
  },[onlineFirst,visualGameKey]);
  const insights = usePlaytestInsights({ key: visualGameKey, mode, phase: g?.phase ?? "home", drill: !!drill });
  const gaMode=drill?.dailyDate?"daily":mode==="local"?"bot":g?.publicMatch?"quick":"friends";
  const roundFunnel=useRoundFunnel({key:visualGameKey,scope:mode==="local"?"local":mode==="online"&&room?"online:"+room.code:null,phase:g?.phase??"home",drill:!!drill,fresh:freshDealKey.current===visualGameKey,mode:gaMode,
    result:g?.phase!=="over"?"other":g.loser===(mode==="local"?0:room?.me??0)?"loss":g.finishedOrder[0]===(mode==="local"?0:room?.me??0)?"first":g.finishedOrder.includes(mode==="local"?0:room?.me??0)?"escaped":"other",
    myMove:!!g&&g.moves>0&&g.events.some(event=>event.seat===(mode==="local"?0:room?.me??0))});
  useEffect(() => {
    const move = g?.moves ?? 0;
    const previous = blindMotionCursor.current;
    const fresh = previous.key === visualGameKey && move > previous.move &&
      g?.events.at(-1)?.source === "down" && g?.events.at(-1)?.type !== "blind-fail";
    blindMotionCursor.current = { key: visualGameKey, move };
    setFreshBlindMove(fresh ? move : null);
  }, [visualGameKey, g?.moves]);
  // Keep every card in view as the hand grows. Measure the real rendered
  // width (not a guessed viewport) so Safari, browser zoom and desktop all
  // use the same layout. A new row is preferred over unreadably thin slivers.
  useEffect(() => {
    const stage = handStageRef.current;
    if (!stage) return;
    const measure = () => {
      const style = getComputedStyle(stage);
      const horizontalPadding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const width = Math.max(0, stage.clientWidth - horizontalPadding);
      const card = stage.querySelector<HTMLElement>(".playing-card");
      const cardWidth = card ? parseFloat(getComputedStyle(card).width) :
        window.innerWidth <= 720 ? Math.max(51, Math.min(77, window.innerWidth * .15)) : 85;
      setHandArea(prev => Math.abs(prev.width - width) < .5 &&
        Math.abs(prev.cardWidth - cardWidth) < .5 ? prev : {width, cardWidth});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [mode, g?.phase, !!g]);
  const me = mode === "local" ? 0 : room?.me ?? 0;
  const face = g?.blindReveal;
  const showFlip = !!face && face.expiresAt > Date.now();
  const newestReactions = muteReactions ? [] : (g?.reactions || []).filter(r => Date.now() - r.at < 8000);
  useEffect(() => {
    if (!newestReactions.length && !showFlip) return;
    const id = window.setTimeout(() => setReactionClock(n => n + 1), 1100);
    return () => clearTimeout(id);
  }, [reactionClock, room?.game.reactions, face?.expiresAt, local?.moves, mode, muteReactions]);
  const talk=useTableTalk(room?.code,room?.game.smart,muteReactions);
  const reactionSymbols: Record<Reaction["kind"],string> = {
    fire: "🔥", wow: "😮", laugh: "😂", ouch: "😬", gg: "🏆"
  };
  const current = g?.players[me];
  const handCards = orderedHand(current?.hand || [], handSort);
  const handCount = handCards.length;
  const {handColumns,handRows,handStep,lastRowShift,handLayout} = HandLayout.computeHandLayout(handCount,handArea);
  const lastEvent = g?.events.at(-1);
  // Keep the board mounted and measurable on the very first terminal render.
  const previousResult=resultCursor.current;
  const freshTerminal=previousResult.key===visualGameKey&&previousResult.phase==="play"&&g?.phase==="over"&&previousResult.move+1===g.moves&&lastEvent?.move===g.moves&&["play","followup","slam"].includes(lastEvent.type)&&motionLevel!=="reduced"&&typeof window!=="undefined"&&!document.hidden&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finishBeatActive=finishBeat===visualGameKey||freshTerminal;
  useRoundChoreography({gameKey: visualGameKey, roomCode: room?.code ?? null,
    phase: g?.phase ?? "home", moveNo: g?.moves ?? 0, turn: g?.turn ?? -1,
    freshDeal: freshDealKey.current === visualGameKey, motionLevel});
  useCommittedCardTravel({ gameKey: visualGameKey, moveNo: g?.moves ?? 0,
    phase: g?.phase ?? "setup", pile: g?.pile ?? [], event: lastEvent, me, motionLevel });
  const feedback = useGameFeedback({gameKey:visualGameKey,moveNo:g?.moves??0,
    phase:g?.phase??"home",event:lastEvent,me,loser:g?.loser??null,
    roomCode:room?.code??null,turn:g?.turn??-1,freshDeal:freshDealKey.current===visualGameKey});
  // The terminal snapshot remains authoritative immediately. Only reveal
  // its results UI after a newly committed final card has had a visible beat.
  // Hydration, skipped revisions and reduced-motion users never wait.
  useLayoutEffect(()=>{
    const phase=g?.phase??"home",move=g?.moves??0,previous=resultCursor.current;
    resultCursor.current={key:visualGameKey,phase,move};
    if(finishTimer.current!==null){clearTimeout(finishTimer.current);finishTimer.current=null;}
    setFinishBeat(null);
    const finished=previous.key===visualGameKey&&previous.phase==="play"&&phase==="over";
    // A settings change during a terminal beat must not consume pending focus.
    if(finished)resultFocusPending.current=true;
    else if(previous.key!==visualGameKey||phase!=="over")resultFocusPending.current=false;
    const reduced=motionLevel==="reduced"||window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(!finished||previous.move+1!==move||lastEvent?.move!==move||
       !["play","followup","slam"].includes(lastEvent.type)||reduced||document.hidden)return;
    setFinishBeat(visualGameKey);
    const settle=()=>{if(finishTimer.current!==null)clearTimeout(finishTimer.current);finishTimer.current=null;setFinishBeat(null);};
    finishTimer.current=setTimeout(settle,lastEvent.action==="burn"||lastEvent.burned?1400:1050);
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const hidden=()=>{if(document.hidden)settle()};
    const preference=()=>{if(media.matches)settle()};
    document.addEventListener("visibilitychange",hidden);media.addEventListener("change",preference);
    return()=>{if(finishTimer.current!==null)clearTimeout(finishTimer.current);finishTimer.current=null;document.removeEventListener("visibilitychange",hidden);media.removeEventListener("change",preference)};
  },[visualGameKey,g?.phase,g?.moves,motionLevel]);
  useEffect(()=>{
    const title=resultTitleRef.current;
    if(resultFocusPending.current&&!finishBeat&&finishTimer.current===null&&title&&!document.querySelector('[role="dialog"]')){
      resultFocusPending.current=false;
      title.focus({preventScroll:true});
      // A player may be inspecting a long hand when the round ends.
      // Bring the result into view only for a newly completed round.
      title.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
    }
  },[visualGameKey,g?.phase,finishBeat,showRules,showSettings,confirmRestart,pileOpen,inspectSeat,newLocalRequest]);
  const stage = current ? current.handCount || g?.stockCount ? "hand" :
    current.up.length ? "up" : current.downCount ? "down" : "out" : "out";
  const active = g?.phase === "play" && g.turn === me && !g.pendingDump && !g.pendingCounter;
  // Match Classic: bridge only when the full final hand is homogeneous and
  // matching face-up cards exist. No other face-up selection is legal.
  const bridgeCard = active && g?.stockCount === 0 && stage === "hand" && current?.hand?.length &&
    current.hand.every(c => sameFace(c, current.hand![0])) &&
    current.up.some(c => sameFace(c, current.hand![0])) ? current.hand[0] : null;
  const canBridge = (card: Card) => !!bridgeCard && sameFace(card, bridgeCard);
  const legal = g?.legal || [];
  const selectedCards = selection.map(id =>
    [...(current?.hand || []), ...(current?.up || [])].find(card => card.id === id)).filter((card): card is Card => !!card);
  const selectedAction = selectedCards.find(card => card.kind === "action")?.action;
  // Own visible cards only, tagged with their layer so coach copy can explain
  // stage mistakes. Legality itself always comes from the engine move list.
  const coachCardsFor = (ids: number[]): CoachCard[] => ids.flatMap(id => {
    const handCard = current?.hand?.find(card => card.id === id);
    const card = handCard || current?.up.find(candidate => candidate.id === id);
    return card ? [{kind:card.kind,rank:card.rank,action:card.action,source:handCard ? "hand" : "up"}] : [];
  });
  const nameForSeat = useCallback((seat: number) => {
    if (mode === "local") return humanLabel(seat);
    if (room?.game.smart) return smartSeatName(room.game.smart,seat);
    if (room?.game.botSeats.includes(seat)) return `Bot ${room.game.botSeats.indexOf(seat) + 1}`;
    return room?.members.find(m => m.seat === seat)?.name || `Player ${seat + 1}`;
  }, [mode, room]);

  function chooseCard(card: Card) {
    if(busy||needsTarget)return;
    feedback.select();
    setNotice("");
    setSelection(prev => {
      const hand = current?.hand || [], up = current?.up || [];
      const remaining = prev.includes(card.id) ? prev.filter(id => id !== card.id) :
        (prev.length && !prev.every(id => sameFace([...hand, ...up].find(c => c.id === id), card)))
          ? [card.id] : [...prev, card.id];
      const upSelected = remaining.filter(id => up.some(c => c.id === id));
      if (upSelected.length && canBridge(card)) {
        // Engine requires the COMPLETE remaining hand first, then visible cards.
        return [...hand.map(c => c.id), ...upSelected];
      }
      if (upSelected.length && bridgeCard && upSelected.every(id =>
        sameFace(up.find(c => c.id === id), bridgeCard))) {
        return [...hand.map(c => c.id), ...upSelected];
      }
      return remaining;
    });
  }

  function chooseSweptCards(anchor:Card,ids:number[]) {
    if(g?.phase!=="play"||busy||needsTarget)return;
    const hand=current?.hand||[],up=current?.up||[];
    const isHand=hand.some(card=>card.id===anchor.id);
    if(isHand?stage!=="hand"||(!active&&!g.followup.length):!active||(stage!=="up"&&!canBridge(anchor)))return;
    const matches=(isHand?hand:up).filter(card=>ids.includes(card.id)&&sameFace(card,anchor));
    if(!matches.length)return;
    feedback.select();setNotice("");
    setSelection(prev=>{
      const all=[...hand,...up];
      const retained=prev.every(id=>sameFace(all.find(card=>card.id===id),anchor))?prev:[];
      const next=[...new Set([...retained,...matches.map(card=>card.id)])];
      const upSelected=next.filter(id=>up.some(card=>card.id===id));
      return upSelected.length&&canBridge(anchor)?[...hand.map(card=>card.id),...upSelected]:next;
    });
  }

  function playMove(move: Move) {
    if(busy)return;
    setNotice("");
    if (mode === "local") commitLocal(game => { Engine.move(game, me, move); });
    else if (room) {
      const onlineMove = move.source === "down"
        ? { type: "play", source: "down", index: move.index }
        : move;
      void submit(roomMove(onlineMove as Move, room.code, room.revision));
    }
    setSelection([]);
  }

  function dragIdsFor(card: Card): number[] {
    if (selection.includes(card.id)) return selection;
    if (current?.up.some(c => c.id === card.id) && canBridge(card)) return [
      ...(current.hand || []).map(c => c.id),
      ...selection.filter(id => current.up.some(c => c.id === id) && id !== card.id),
      card.id
    ];
    return [card.id];
  }

  function dragCardsFor(card: Card): Card[] {
    const ids = dragIdsFor(card);
    if (ids.length === 1 && ids[0] === card.id) return [card];
    const cards = [...(current?.hand || []), ...(current?.up || [])];
    return ids.map(id => cards.find(candidate => candidate.id === id)).filter((candidate): candidate is Card => !!candidate);
  }

  function canDragToPile(card:Card) {
    return !busy&&active&&legal.some(m=>m.type==="play"&&m.source!=="down"&&identicalIds(m.ids||[],dragIdsFor(card)));
  }

  function playCardDirect(card: Card) {
    if(busy||needsTarget||!active)return;
    const ids = dragIdsFor(card);
    const choice = legal.find(m => m.type === "play" && m.source !== "down" &&
      identicalIds(m.ids || [], ids));
    if (!choice) {
      if (g) setNotice(Coach.illegalSelectionText(g, {active, stage, selection: ids,
        selectedCards: coachCardsFor(ids), canPlay: false}));
      return;
    }
    if (card.kind === "action" && card.action === "dump" && (g?.players.filter(p =>
      !p.out && p.seat !== me).length || 0) > 1) {
      setSelection(ids); setNeedsTarget(true);
      return;
    }
    playMove(choice);
  }

  function playSelected(target?: number) {
    if(busy||!active)return;
    const chosen = legal.find(m => m.type === "play" && m.source !== "down" &&
      identicalIds(m.ids || [], selection));
    if (!chosen) return setNotice(g ? Coach.illegalSelectionText(g, {active, stage, selection,
      selectedCards: coachCardsFor(selection), canPlay: false}) : "Select a legal group of matching cards.");
    const otherSeats = g?.players.filter(p => !p.out && p.seat !== me).map(p => p.seat) || [];
    if (selectedAction === "dump" && target === undefined && otherSeats.length > 1) {
      setNeedsTarget(true);
      return;
    }
    playMove(target === undefined ? chosen : { ...chosen, target });
    setNeedsTarget(false);
  }

  function clickBlind(index: number) {
    if (busy || !active || stage !== "down") return;
    if (mode === "local" && local) {
      const card = local.people[me].down[index];
      if (card) playMove({ type: "play", source: "down", ids: [card.id] });
    } else if (room) playMove({ type: "play", source: "down", index });
  }

  function swap(card: Card, zone: "hand" | "up") {
    if (!g || !current || busy || g.phase!=="setup" || g.setupReady[me]) return;
    if (zone === "hand") { setNotice("");setSwapHand(previous=>previous===card.id?null:card.id); return; }
    if (swapHand === null) return setNotice("Select a card in your hand first.");
    if (mode === "local") commitLocal(game => Engine.swap(game, me, swapHand, card.id));
    else if (room) void submit({ action: "swap", code: room.code, revision: room.revision,
      handId: swapHand, upId: card.id });
    setSwapHand(null);
  }

  function startDrill(id:DrillId,dailyDate?:string) {
    setCardGain(null);
    const game=Drills.buildDrill(Engine,id);
    roomEpoch.current++;
    freshDealKey.current=null;
    setDrill({id,startMove:game.moves,...(dailyDate?{dailyDate}:{})}); setPracticeMode(true); setCoachDismissed(false);
    localRef.current=game;
    setLocal(game); setRoom(null); setMode("local"); setSelection([]); setSwapHand(null); setNeedsTarget(false); setNotice("");
  }

  function startLocalGame(withCoach = practiceMode, previousWinner: number | null = null,
    seatCount: number | null = null, autoStart = false) {
    setCardGain(null);
    roomEpoch.current++;
    setDrill(null);
    setPracticeMode(withCoach);
    setCoachDismissed(false);
    arrivalChannel();
    const game = createGame(seatCount ?? players, endgameRule, previousWinner, withCoach, "under-five");
    if(autoStart){Engine.autoSetup(game,0);Engine.start(game);}
    history.replaceState(history.state,"",location.pathname+location.search+"#resume-local");
    freshDealKey.current = "local:" + game.seed;
    localRef.current = game;
    setLocal(game); setRoom(null); setMode("local"); setSelection([]); setSwapHand(null);setNeedsTarget(false);setNotice("");
  }

  function requestLocalGame(coach:boolean,auto=false){
    const saved=loadSavedGame();
    if(saved&&saved.phase!=="over"){setNewLocalRequest({coach,auto});return;}
    startLocalGame(coach,null,null,auto);
  }

  function newRound() {
    if (drill) { startDrill(drill.id,drill.dailyDate); return; }
    if(room?.game.roundLimit&&room.game.round>=room.game.roundLimit)return;
    roundFunnel.requestRematch();
    if (mode === "local") startLocalGame(practiceMode, local?.finishedOrder[0] ?? null,
      local?.people.length ?? null);
    else if (room) void submit({ action: "rematch", code: room.code, revision: room.revision });
  }

  function resumeLocal() {
    setCardGain(null);
    roomEpoch.current++;
    const saved = loadSavedGame();
    if (!saved) { setResumeGame(null); setNotice("Saved game is unavailable."); return; }
    setDrill(null);
    freshDealKey.current = null;
    localRef.current = saved;
    setPracticeMode(readPreference(PRACTICE_KEY) === "true");
    setEndgameRule(saved.endgameRule === "final-duel" ? "final-duel" : "classic");
    setCoachDismissed(false);
    setLocal(saved); setRoom(null); setMode("local"); setSelection([]); setSwapHand(null);setNeedsTarget(false);setNotice("");
    history.replaceState(null, "", location.pathname+location.search+"#resume-local");
  }

  function returnToLobby(destination:"private-table"|"practice-drills"|"online-table") {
    leaveTable();
    selectLobbyMode(destination==="private-table"?"friends":destination==="online-table"?"online":"solo");
    setLobbyDestination(destination);
  }

  function leaveTable() {
    if(g&&!drill&&g.phase==="setup")void recordAggregate("game_abandoned_setup",arrivalChannel());
    if(g&&!drill&&g.phase==="play"){
      // Explicit exit only; refresh/backgrounding is not abandonment.
      const ms=g.startedAt?Date.now()-new Date(g.startedAt).getTime():-1;
      const bucket=ms<0?"unknown":ms<120000?"under_2m":ms<300000?"2_5m":ms<600000?"5_10m":"over_10m";
      void recordAggregate("game_abandoned_play_"+bucket,arrivalChannel());
    }
    setCardGain(null);
    if(roomRef.current?.game.smart&&tokenRef.current){giveUpSeat(roomRef.current.code,tokenRef.current);setLastRoom(null);}
    setConfirmLeave(false);cancelSeat();setSeatError("");
    roomEpoch.current++;
    reconnectAttempts.current = 0;
    if (wsRef.current) wsRef.current.close();
    setDrill(null);
    freshDealKey.current = null;
    setMode("home"); setInviteEntry(false); setLocal(null); setRoom(null); roomRef.current = null;
    tokenRef.current = null; setBusy(false); inFlight.current = false;
    setConnected(false); setHttpSyncFailed(false);setManualSync(false);setConfirmRestart(false); setShowRules(false); setPileOpen(false);setInspectSeat(null);
    setShowSettings(false); setPendingRule(null); setCopiedInvite(false);
    setSelection([]); setSwapHand(null);setNeedsTarget(false);setNewLocalRequest(null);setNotice("");
    arrivalChannel();
    history.replaceState(null, "", "/play");
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if(event.defaultPrevented || document.querySelector(".arena-menu[open]")) return;
      if (event.key === "Escape") {
        if (showRules || showSettings || confirmRestart || confirmLeave || pileOpen || newLocalRequest || inspectSeat !== null) {
          event.preventDefault();
          setShowRules(false); setShowSettings(false); setConfirmRestart(false); setConfirmLeave(false); setPileOpen(false); setNewLocalRequest(null); setInspectSeat(null);
        } else if (needsTarget) {
          event.preventDefault();
          cancelDumpTarget();
        } else if (selection.length) {
          event.preventDefault();
          setSelection([]);
        }
        return;
      }
      if (showRules || showSettings || confirmRestart || confirmLeave || pileOpen || newLocalRequest || inspectSeat !== null || event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target;
      if (target instanceof HTMLElement &&
          target.closest("input,textarea,select,[contenteditable=true]")) return;
      const keys: Record<string, string> = {
        p: "play", t: "take", s: "snap", b: "slam"
      };
      const action = keys[event.key.toLowerCase()];
      const button = action ? document.querySelector<HTMLButtonElement>(
        '[data-hotkey="' + action + '"]') : null;
      if (button && !button.disabled) { event.preventDefault(); button.click(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showRules, showSettings, confirmRestart, confirmLeave, pileOpen, newLocalRequest, inspectSeat, needsTarget, selection.length,cancelDumpTarget]);

  useEffect(() => {
    if (!showRules && !showSettings && !confirmRestart && !confirmLeave && !pileOpen && !newLocalRequest && inspectSeat === null) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    // Include native inputs, selects, links and any enabled custom control.
    // Trapping only buttons silently excluded Motion, Sound and Final Duel
    // settings from the expected keyboard traversal order.
    const focusables = () => [...(dialog?.querySelectorAll<HTMLElement>(
      'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),' +
      'textarea:not(:disabled),summary,[tabindex]:not([tabindex="-1"])') || [])]
      .filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility === "visible" &&
        !el.closest('[inert],[aria-hidden="true"]'));
    // Open at the top: focusing the first button (often at the bottom of a
    // long rules/settings sheet) used to scroll the dialog mid-content.
    // A dialog may nominate a heading via data-dialog-initial-focus; focus
    // return to the opener still happens in the cleanup below.
    if (dialog) dialog.scrollTop = 0;
    const initial = dialog?.querySelector<HTMLElement>("[data-dialog-initial-focus]");
    if (initial) initial.focus({preventScroll:true});
    else focusables()[0]?.focus({preventScroll:true});
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const elements = focusables();
      if (!elements.length) return;
      const first = elements[0], last = elements[elements.length - 1];
      if (!dialog?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!elements.includes(document.activeElement as HTMLElement)) {
        // A tabindex="-1" heading/section is the initial or anchor focus
        // target: move to the nearest focusable in DOM order, wrapping at
        // the ends, instead of escaping the dialog.
        event.preventDefault();
        const current = document.activeElement as HTMLElement;
        const ordered = event.shiftKey ? elements.toReversed() : elements;
        const next = ordered.find(el => event.shiftKey
          ? !!(current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING)
          : !!(current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        (next || (event.shiftKey ? last : first)).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    // Listen at document scope so Tab is recovered even if focus was moved
    // outside the dialog (e.g. by the browser or assistive technology).
    if (!dialog) return;
    document.addEventListener("keydown", trap, true);
    return () => {
      document.removeEventListener("keydown", trap, true);
      if (previous?.isConnected) {
        if (previous.getClientRects().length > 0) previous.focus({preventScroll:true});
        else previous.closest("details")?.querySelector("summary")?.focus({preventScroll:true});
      }
    };
  }, [showRules, showSettings, confirmRestart, confirmLeave, pileOpen, newLocalRequest, inspectSeat]);

  function shareInvite(){
    if(room&&!g?.publicMatch)setSocialInviteCode(room.code);
  }

  async function copyInvite() {
    if (!room) return;
    const invite = MarketingReferral.invitationHref(window.location.origin,room.code);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard_unsupported");
      await navigator.clipboard.writeText(invite);
      setCopiedInvite(true);
      emitFunnel("invite_copied");void recordAggregate("invite_shared",arrivalChannel());
    } catch {
      // Explicit user interaction only. Even a browser without clipboard
      // permissions must still let the player share the invite.
      setManualInvite(invite);
    }
  }

  function changeEndgameRule(next: EndgameRule) {
    if (mode === "online" && roomRef.current) {
      const activeRoom = roomRef.current;
      if (!activeRoom.host || activeRoom.game.phase !== "setup" || activeRoom.game.roundLimit) return;
      // Optimistic feedback for the checkbox, but the server remains the
      // single source of truth. Concurrent host/guest lobby changes may require
      // one safe revision retry, unlike card moves.
      setPendingRule(next);
      void submit({ action: "settings", code: activeRoom.code, revision: activeRoom.revision,
        endgameRule: next }).then(() => {
          if (roomRef.current?.game.endgameRule === next) {
            setEndgameRule(next);
            try { localStorage.setItem(FINAL_DUEL_KEY, next); } catch {}
          }
        }).finally(() => setPendingRule(null));
      return;
    }
    setEndgameRule(next);
    try { localStorage.setItem(FINAL_DUEL_KEY, next); } catch {}
    if (mode === "local" && local?.phase === "setup") {
      commitLocal(game => { game.endgameRule = next; });
    }
  }

  async function createOnlineRoom() {
    if(offlineNetwork){setNotice("Reconnect to create an online room.");return;}
    if (onlineHumans + onlineBots < 2 || onlineHumans + onlineBots > 5) {
      setNotice("Choose 2–5 seats in total."); return;
    }
    writePreference("stack-next-display-name", name);
    await submit({ action: "create", name, humans: onlineHumans, bots: onlineBots,
      endgameRule, roundLimit }, true);
  }

  async function createRivalChallenge(rival:Rival){
    if(challengeFlight.current||inFlight.current||offlineNetwork||!name.trim()||mode!=="home")return;
    challengeFlight.current=true;setCreatingChallenge(true);setChallengeNotice(null);
    try{
      writePreference("stack-next-display-name",name);
      const next=await submit({action:"create",name,humans:2,bots:0,endgameRule,roundLimit:null},true);
      if(!next||!next.host||next.game.phase!=="setup"||roomRef.current?.code!==next.code)return;
      const token=tokenRef.current;
      if(!token||!next.extendedRivalriesAvailable){setChallengeNotice({code:next.code,text:"Table ready. Share the room link to invite your friend."});return}
      const controller=new AbortController();
      try{
        await extendedRequest("challenge",{id:rival.id,code:next.code,roomToken:token},controller.signal);
        if(roomRef.current?.code===next.code)setChallengeNotice({code:next.code,text:"Challenge sent to "+rival.name+". Your friend can join from their Friends lobby."});
      }catch{
        if(roomRef.current?.code===next.code)setChallengeNotice({code:next.code,text:"Table ready, but the challenge could not be confirmed. Check your rival list or share the room link."});
      }
    }finally{challengeFlight.current=false;setCreatingChallenge(false);setSelectedRival(null)}
  }

  async function joinOnlineRoom() {
    if(!/^[A-Z0-9]{8}$/.test(joinCode.trim().toUpperCase())){setNotice("Enter the eight-character room code from your invitation.");return}
    if(offlineNetwork){setNotice("Reconnect to join an online room.");return;}
    if(inviteEntry)arrivalChannel(true);
    writePreference("stack-next-display-name", name);
    await submit({ action: "join", name, code: joinCode.trim().toUpperCase() }, true);
  }

  if (g?.tournamentWithdrawal && mode==="online") return <main className="game-shell stack-lobby"><SiteHeader current="/play"/><section className="entry launch-entry"><div className="entry-intro"><div className="eyebrow">TOURNAMENT ENDED</div><h1>Table<br/><em>closed.</em></h1><p>{g.tournamentWithdrawal.reason==="deadline"?(g.tournamentWithdrawal.deadlineKind==="setup"||g.tournamentWithdrawal.deadlineKind==="intermission"?"The ready window expired.":`${nameForSeat(g.tournamentWithdrawal.seat)} ran out of time.`):`${nameForSeat(g.tournamentWithdrawal.seat)} withdrew.`} No points are awarded for an unfinished round, and no tournament winner is declared.</p><div className="lobby-links"><button className="secondary-button entry-settings" onClick={()=>returnToLobby(g.publicMatch?"online-table":"private-table")}>Back to lobby</button></div></div><div className="entry-options"><section className="mode-card"><h2>Completed rounds</h2>{g.standings?.completedRounds?<TableStandings score={g.standings} me={me} nameForSeat={nameForSeat}/>:<p>No completed rounds.</p>}</section></div></section></main>;

  if (!g || !current) return (
    <main className={"game-shell stack-lobby ge5-lobby game-room-lobby lobby-main-menu"+(!inviteEntry&&visibleLobbyMode==="online"?" quick-play-arena":"")} data-play-mode={inviteEntry?"invite":visibleLobbyMode}>
      <GameRoomHeader current="/play" offline={offlineNetwork} skipTo="lobby-choices" onSettings={()=>setShowSettings(true)}/>
      <section className="entry launch-entry" data-lobby-entry={inviteEntry ? "invite" : "choose"}>
        <div className="entry-options" id="lobby-choices" tabIndex={-1}>
          <div className="game-room-heading"><div><h1>{inviteEntry?<>You’re <em>invited.</em></>:<>Let’s <em>play.</em></>}</h1>{inviteEntry&&<p>Your friends are waiting.</p>}</div></div>
          {inviteEntry ? <form className="mode-card invite-mode" onSubmit={event=>{event.preventDefault();if(!busy&&!restoringSeat&&name.trim()&&joinCode.length===8)void joinOnlineRoom();}}><div className="eyebrow">PRIVATE INVITATION</div><h2>Room {joinCode}</h2>{notice&&<p className="lobby-inline-notice" role="status">{notice}</p>}<label>Your name <input maxLength={24} autoComplete="nickname" required value={name} onChange={e=>setName(e.target.value)}/></label><button className="cta" type="submit" disabled={busy||restoringSeat||!name.trim()}>{restoringSeat?"Reconnecting to your seat…":busy?"Joining…":"Join table"} <span aria-hidden>→</span></button><button type="button" className="learn-button" onClick={()=>{setInviteEntry(false);setLobbyMode("friends");setJoinCode("");setNotice("");history.replaceState(null,"","/play");}}>Create a new room or choose another table</button></form> : <>
          {lastRoom&&!offlineNetwork&&<div className="resume-panel"><div><strong>Last online table</strong><p>Room {lastRoom}</p></div><button className="secondary-button" disabled={restoringSeat} onClick={()=>{const token=readPreference(sessionKey(lastRoom));if(!token){setLastRoom(null);return;}setRestoringSeat(true);setInviteEntry(true);setJoinCode(lastRoom);tokenRef.current=token;void synchronize(lastRoom,token).finally(()=>setRestoringSeat(false));}}>Return to table</button></div>}
          {resumeGame && resumeGame.phase!=="over" && <div className="resume-panel">
            <div><strong>Saved match</strong>
              <p>{`${Coach.countLabel(resumeGame.moves,"move")} · ${Coach.countLabel(resumeGame.people.length,"player")}`}</p>
            </div>
            <button className="secondary-button" onClick={resumeLocal}>Resume game</button>
          </div>}
          {!offlineNetwork&&<nav className="lobby-mode-switch" aria-label="Choose a play mode">
            {([{id:"solo" as const,target:"solo-table",title:"Solo",hint:"Play against bots"},{id:"friends" as const,target:"private-table",title:"Friends",hint:"Invite or join"},{id:"online" as const,target:"online-table",title:"Quick Play",hint:quick?.open?quick.people>0?quick.people+" playing now":"No waiting":quick?"Sign-in required":"Online tables"}]).map(item=>
              <a key={item.id} href={"#"+item.target} data-mode={item.id} aria-current={visibleLobbyMode===item.id?"true":undefined}
                aria-controls={item.target} onClick={event=>{
                  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
                  event.preventDefault();selectLobbyMode(item.id);
                }}><span className="game-room-mode-art" aria-hidden="true"/><span className="game-room-mode-copy"><strong>{item.title}</strong><small>{item.hint}</small></span><span className="game-room-mode-arrow" aria-hidden="true">{visibleLobbyMode===item.id?"✓":"›"}</span></a>)}
          </nav>}
          <div className="lobby-solo-stage" hidden={visibleLobbyMode!=="solo"}>
          <section id="solo-start" className="lobby-first-choices" aria-label="Start playing" hidden={visibleLobbyMode!=="solo"}>

            <h2>{resumeGame&&resumeGame.phase!=="over"?"Start a new bot game":"Play against a bot"}</h2>
            <button type="button" className="cta lobby-play-now" onClick={()=>requestLocalGame(botTips,true)}>Play now</button>
            <div className="lobby-bot-options" role="group" aria-label="Bot table options">
              <fieldset className="lobby-seat-picker"><legend>Opponents</legend>
                {[2,3,4,5].map(n=><label key={n}><input type="radio" name="bot-opponents" value={n} checked={players===n} onChange={()=>setPlayers(n)}
                  aria-label={Coach.countLabel(n-1,"opponent")}/><span aria-hidden="true">{n-1}</span></label>)}
              </fieldset>
              <label className="lobby-tips-switch"><span>Show tips</span><input type="checkbox" checked={botTips}
                onChange={event=>{setBotTips(event.target.checked);writePreference(BOT_TIPS_KEY,String(event.target.checked));}}/></label>
            </div>
            <button type="button" className="lobby-pick-cards" onClick={()=>requestLocalGame(botTips)}>Choose my opening cards first</button>
            {resumeGame&&resumeGame.phase!=="over"&&<p className="lobby-save-warning">Starting a new bot game replaces your saved local match. Resume above to keep playing it. Special move drills keep your save.</p>}
          </section>
          <div className="mode-card solo-ticket" id="solo-table" data-ge5-mode-panel="solo" tabIndex={-1} hidden={visibleLobbyMode!=="solo"}>
            {daily&&<section className="drill-picker" id="daily-challenge" tabIndex={-1} aria-label="Daily challenge">
              <div className="eyebrow">DAILY CHALLENGE · {daily.date} UTC</div>
              <h3>{dailyDone?"Challenge complete!":Drills.DRILLS.find(d=>d.id===daily.id)?.label}</h3>
              <p>{dailyDone?"Come back tomorrow for the next tactical lesson.":Drills.DRILLS.find(d=>d.id===daily.id)?.description}</p>
              <button type="button" className="learn-button" onClick={()=>{const today=Daily.challengeFor(Date.now());setDaily(today);setDailyDone(Daily.completed(readPreference(Daily.KEY),today.date));startDrill(today.id,today.date);}}>{dailyDone?"Replay daily challenge":"Play daily challenge"}</button>
              {dailyDone&&<ResultShare payload={Daily.share(daily.date)} label="Share daily challenge"/>}
              <small>Rotating practice challenge. Same lesson worldwide each UTC day. Your saved game stays untouched.</small>
            </section>}
            <TrainingAcademy drills={Drills.DRILLS} completed={mastered} choice={drillChoice} onChoice={setDrillChoice} onStart={()=>startDrill(drillChoice)}/>
          </div></div>
          {offlineNetwork?<section className="mode-card" role="status"><h2>You’re offline.</h2><p>Bot games are available. Reconnect for private rooms and online matchmaking.</p></section>:<><div className="mode-card" id="private-table" data-ge5-mode-panel="friends" tabIndex={-1} hidden={visibleLobbyMode!=="friends"}>
            <h2>Play with friends</h2>
            <p>Invite your crew with a link, or join their table.</p>
            {notice&&<p className="lobby-inline-notice" role="status">{notice}</p>}
            <div className="lobby-friends-create"><label className="lobby-name-field">Your name <input maxLength={24} autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)} /></label>
            <div className="lobby-create-primary">
              <button className="cta" disabled={busy||creatingChallenge||!name.trim()} onClick={()=>void createOnlineRoom()}>
                {busy?"Connecting…":"Create a room"}</button>
              <p className="lobby-table-summary" aria-live="polite">{onlineHumans} {onlineHumans===1?"player":"players"} · {onlineBots} {onlineBots===1?"bot":"bots"} · {roundLimit?roundLimit+" rounds":"No round limit"}</p>
              <div className="button-group"><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setOnlineHumans(1);setOnlineBots(1);}}>Play with a bot (no waiting)</button><button type="button" className="secondary-button" disabled={busy||onlineHumans+onlineBots>=5} onClick={()=>setOnlineBots(n=>n+1)}>Add a bot</button></div><details className="lobby-table-options">
                <summary>Customize table</summary>
                <div className="field-pair"><label>Humans <select value={onlineHumans} onChange={e=>{const humans=Number(e.target.value);setOnlineHumans(humans);setOnlineBots(bots=>Math.max(2-humans,Math.min(5-humans,bots)));}}>
                  {[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
                </select></label><label>Bots <select value={onlineBots} onChange={e=>setOnlineBots(Number(e.target.value))}>
                  {[0,1,2,3,4].filter(n=>onlineHumans+n>=2&&onlineHumans+n<=5).map(n=><option key={n}>{n}</option>)}
                </select></label></div>
                <label>Table format <select value={roundLimit??"endless"} onChange={e=>setRoundLimit(e.target.value==="endless"?null:Number(e.target.value) as 3|5|10)}><option value="endless">Endless table</option><option value="3">Quick tournament · 3 rounds</option><option value="5">Classic tournament · 5 rounds</option><option value="10">Grand tournament · 10 rounds</option></select></label>
              </details>
            </div>
            </div><div className="lobby-friends-social"><form className="lobby-join-form" aria-label="Join an existing room" onSubmit={event=>{event.preventDefault();if(!busy&&!creatingChallenge&&joinCode.length===8&&name.trim())void joinOnlineRoom();}}>
              <div className="lobby-join-label">Joining a friend's table?</div>
              <div className="join-row"><input aria-label="Room code" maxLength={8} placeholder="8-character code" autoCapitalize="characters" autoComplete="off" spellCheck={false}
                value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""))}/>
                <button type="submit" disabled={busy||creatingChallenge||joinCode.length!==8||!name.trim()}>{busy?"Joining…":"Join"}</button></div>
            </form>
            {!backendOrigin&&<Link className="secondary-button" href="/profile#hq-friends">Add friends &amp; manage rivalries</Link>}
            {visibleLobbyMode==="friends"&&!backendOrigin&&<RivalryHub key="lobby" mode="lobby" selectedRival={selectedRival} onChallenge={r=>void createRivalChallenge(r)} creating={creatingChallenge||busy||!name.trim()}/>}

            </div>
          </div><div id="online-table" tabIndex={-1} hidden={visibleLobbyMode!=="online"}>{visibleLobbyMode==="online"&&(!quick?<p role="status">Loading online play…</p>:quick.open?<SmartLobby people={quick.people} busy={seating} error={seatError} onPlay={()=>void findSeat()} onCancel={cancelSeat} onLocal={()=>requestLocalGame(botTips,true)}/>:<QuickPlayPreview/>)}</div></>}</>}
        </div>
      </section>
      <footer className="lobby-footer">{!offlineNetwork&&<><Link href="/how-to-play">Read the rules ↗</Link><a href="/pilehead/print.html">Print playtest cards</a></>}<button type="button" className="secondary-button" onClick={() => setShowSettings(true)}>Playtest report</button><FunnelConsent/><AnalyticsPreferences/></footer>
      {notice && (offlineNetwork||visibleLobbyMode!=="friends") && !inviteEntry && <div className="alert" role="status">{notice}</div>}
      {newLocalRequest&&<div className="modal-backdrop" onClick={()=>setNewLocalRequest(null)}><section className="game-modal" role="dialog" aria-modal="true" aria-label="Replace saved game" onClick={e=>e.stopPropagation()}><div className="eyebrow">SAVED GAME</div><h2>Start a new game?</h2><p>Your unfinished bot match will be replaced. Resume it if you want to keep your progress.</p><div className="button-group"><button className="secondary-button" onClick={()=>setNewLocalRequest(null)}>Cancel</button><button className="primary-button" onClick={()=>{const next=newLocalRequest;setNewLocalRequest(null);startLocalGame(next.coach,null,null,next.auto)}}>Replace saved game</button></div></section></div>}
      {showSettings && <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
        <section className="game-modal" role="dialog" aria-label="Game settings" aria-modal="true"
          onClick={event => event.stopPropagation()}>
          <div className="eyebrow">GAME SETTINGS</div><h2>Make it your game.</h2>
          <label className="rule-toggle"><input type="checkbox" checked={endgameRule === "final-duel"}
            onChange={event => changeEndgameRule(event.target.checked ? "final-duel" : "classic")} />
            <span><strong>Final Duel</strong><small>Optional: with two players left and no draw cards,
              every pile pickup burns the visible top card. Off by default.</small></span>
          </label>
          {motionSetting}
          {reactionSetting}
          <SettingsExtras feedback={feedback} insights={insights}/>
           {!inviteEntry&&mode==="home"&&<details className="game-room-device-settings"><summary>App &amp; offline play</summary><PwaInstall/><OfflineControl/></details>}
           <FunnelConsent/>
          <button className="primary-button" onClick={() => setShowSettings(false)}>Done</button>
        </section>
      </div>}
    </main>
  );

  const liveSeats = g.players.filter(p => !p.out && p.seat !== me).map(p => p.seat);
  const inspectedOpponent = inspectSeat === null ? null : g.players.find(p => p.seat === inspectSeat);
  const canPlay = !!legal.find(m => m.type === "play" && m.source !== "down" && identicalIds(m.ids || [], selection));
  const choosingDumpTarget = (needsTarget || g.pendingDump?.seat === me) && !busy;
  const chooseDumpSeat = (seat: number) => {
    if (g.pendingDump?.seat === me) {
      if (mode === "local") commitLocal(game => Engine.resolveDump(game, me, seat));
      else if (room) void submit({ action: "dump-target", code: room.code, revision: room.revision, target: seat });
    } else if (needsTarget) playSelected(seat);
  };
  const canTake = legal.some(m => m.type === "take");
  const mustTake = canTake && !legal.some(m => m.type === "play") && !g.slam.length && !g.followup.length;
  const rule = g.limit?.type === "under" ? `Next number: 1–${g.ruleSet==="under-five"?5:4}; special cards also allowed` : g.limit?.type === "min"
    ? `Next number: ${g.limit.value} or higher; special cards also allowed` : "Any number or special card can follow";
  const finalDuel = g.endgameRule === "final-duel" && g.phase === "play" &&
    g.stockCount === 0 && g.players.filter(p => !p.out).length === 2;
  const coach = Coach.coachTip(g,{me,active,stage,selection,canPlay,needsTarget,selectedAction,
    selectedCards:coachCardsFor(selection)});
  const lastExplanation = (g.phase==="play"||g.phase==="over") ? Coach.eventExplanation(lastEvent, {me,
    actorName: lastEvent ? (lastEvent.seat===me ? "You" : nameForSeat(lastEvent.seat)) : undefined,
    targetName: lastEvent?.target!==undefined && lastEvent?.target!==null
      ? (lastEvent.target===me ? "you" : nameForSeat(lastEvent.target)) : undefined,
    ruleSet: g.ruleSet}) : null;
  // Persistent, readable status: what just happened and why, falling back to
  // the current restriction so the strip height is stable during play.
  const selectionStatus = Coach.selectionStatus(g,{active,busy,needsTarget,canPlay,selectedCards:coachCardsFor(selection)});
  const statusText = selectionStatus ?? lastExplanation?.text ??
    (g.phase==="play" ? rule + "." : null);
  const outcome = Coach.roundOutcome(g,me);
  const sharePayload = ResultShareCore.resultShare({phase:g.phase,kind:outcome?.kind ?? "",players:g.players.length,drill:!!drill,moves:g.moves});
  const shareCard=resultCardData({phase:g.phase,kind:outcome?.kind??"",players:g.players.length,moves:g.moves,drill:!!drill});
  // In-dialog rule anchors: scroll the sheet itself (never the page or the
  // URL hash, which belongs to lobby deep links) and move focus to the
  // section heading so keyboard/screen-reader users land in the same place.
  const scrollRulesTo = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({block:"start",behavior:reduced?"auto":"smooth"});
    target.focus({preventScroll:true});
  };
  const ready = !!g.setupReady[me];
  const allReady = g.setupReady.every(Boolean);
  const joined = mode === "local" ? true : room?.members.length === g.players.length - g.botSeats.length;

  const recoveryMember=room&&!g.publicMatch&&!g.roundLimit&&(room.host||room.members.some(m=>m.seat===(room.hostSeat??0)&&m.recoverable))?room.members.find(m=>m.seat!==me&&m.recoverable&&(g.phase==="setup"?!g.setupReady[m.seat]:g.phase==="play"&&(g.pendingDump?.seat??g.pendingCounter?.seat??g.turn)===m.seat)):undefined;
  const decisionSheet = g.phase==="play"&&!!(g.pendingDump||g.pendingCounter||needsTarget);
  const smart=room?.game.smart,mySeat=smart?.seats[me];
  const covered=mySeat?.ai===undefined&&!!mySeat?.covered;
  const newTable=()=>{const from=room?.code;leaveTable();selectLobbyMode("online");void findSeat(from);};
  const smartActions=smart&&room&&(g.phase==="setup"||g.phase==="over")?<div className="control-panel" aria-label="Game actions" data-action-phase={g.phase}><SmartActions g={g} me={me} busy={busy} onNewTable={newTable}
    onReady={ready=>void submit({action:"ready",ready,code:room.code,revision:room.revision})}
    onNext={ready=>{if(ready)roundFunnel.requestRematch();void submit({action:"rematch-ready",ready,code:room.code,revision:room.revision});}}/></div>:null;
  const actionDock = smartActions ?? (<ActionDock g={g} mode={mode} room={room} ready={ready} allReady={allReady} joined={joined} busy={busy}
          onRematch={() => {if(mode==="local")newRound();else setConfirmRestart(true);}} onCancelRematch={()=>{if(room)void submit({action:"rematch-ready",ready:false,code:room.code,revision:room.revision});}}
           resultShare={sharePayload ? <ResultShare key={visualGameKey} payload={sharePayload} card={shareCard} onShared={()=>{emitFunnel("result_shared");void recordAggregate("result_shared",arrivalChannel());}} /> : null} me={me}
          nameForSeat={nameForSeat} playMove={playMove} liveSeats={liveSeats} chooseDumpSeat={chooseDumpSeat}
          needsTarget={needsTarget} playSelected={playSelected} onCancelTarget={cancelDumpTarget}
          selectedCards={selectedCards} active={active} rule={rule}
          onAutoArrange={() => commitLocal(game => Engine.autoSetup(game, 0))}
          onStart={() => { if (mode === "local") commitLocal(game => Engine.start(game));
            else if (room) void submit({action:"start",code:room.code,revision:room.revision}); }}
          onReady={() => { if (room) void submit({action:"ready",ready:!ready,code:room.code,revision:room.revision}); }}
           onInvite={room&&!g.publicMatch?()=>void shareInvite():undefined} inviteCopied={copiedInvite} />);
  return (
    <CardRuleSetContext.Provider value={g.ruleSet??"original"}><main className="game-shell game-table-shell arena-v2" data-ruleset={g.ruleSet??"original"} data-phase={finishBeatActive ? "play" : g.phase} data-motion-level={motionLevel} data-finish-beat={finishBeatActive?"true":undefined} data-drill={drill?.id} data-learning-step={mode==="local"&&practiceMode&&!coachDismissed?coach?.id:undefined} data-hand-count={handCount} data-turn={g.phase === "play" ? active ? "self" : "other" : "none"}>
      {room&&!g.publicMatch&&socialInviteCode===room.code&&<SocialInvite code={room.code} onClose={()=>setSocialInviteCode(null)} onCopied={()=>{setCopiedInvite(true);emitFunnel("invite_copied");void recordAggregate("invite_shared",arrivalChannel());}}/>}
      <header className="game-header">
        <BrandLink compact offline={offlineNetwork}/>
        <div className="game-head-actions">
          {room && !g.publicMatch && <button className={"room-code " + (copiedInvite ? "is-copied" : "")}
            onClick={() => void copyInvite()}
            title="Copy invitation link" aria-label={"Copy invitation for room " + room.code}>
            <span className="invite-code">ROOM {room.code}</span> <span className="invite-feedback" aria-live="polite">{copiedInvite ? "Copied" : "Copy invite"}</span></button>}
          {manualInvite&&<div role="dialog" aria-label="Copy invitation" className="invite-copy-panel"><label>Room invitation <input readOnly value={manualInvite} autoFocus onFocus={e=>e.target.select()}/></label><button className="secondary-button" onClick={()=>setManualInvite("")}>Close</button></div>}
          {mode === "online" && <span className={`connection-chip ${connected&&!httpSyncFailed ? "is-online" : "is-offline"}`}
            title={`Last sync: ${lastSyncAt.current ? new Date(lastSyncAt.current).toLocaleTimeString() : "pending"}`}
            role="status">{httpSyncFailed?"Sync interrupted":connected?"Live":"Reconnecting"}</span>}
          {!room&&<SoundToggle feedback={feedback}/>}
          <ArenaMenu>
          {room&&<SoundToggle feedback={feedback} labelled/>}
          {room&&!g.publicMatch&&<button className="exit-button" onClick={shareInvite} aria-label="Share room invitation">Share invite</button>}
          <button className="exit-button" onClick={() => setShowRules(true)}>Rules</button>
          {mode==="online"&&room&&<button className="exit-button" disabled={busy||manualSync} onClick={async()=>{const token=tokenRef.current;if(!token)return;setManualSync(true);try{await synchronize(room.code,token,false,true)}finally{setManualSync(false)}}}>{manualSync?"Refreshing table…":"Refresh table"}</button>}
          <button className="exit-button" onClick={() => setShowSettings(true)}>Settings</button>
          {g.phase==="play"&&mode==="online"&&<div className="arena-menu-reactions" role="group" aria-label="Choose a reaction">
            <span>Send a reaction</span><div>{(Object.keys(reactionSymbols) as Reaction["kind"][]).map(kind=>
              <button type="button" key={kind} aria-label={"React "+kind} title={kind} onClick={()=>void sendReaction(kind)}>{reactionSymbols[kind]}</button>)}</div>
          </div>}
          <AnalyticsPreferences className="exit-button"/>
          {mode === "local" && practiceMode && coachDismissed && <button className="exit-button" onClick={()=>setCoachDismissed(false)}>Show tips</button>}
          <button className="exit-button" onClick={()=>smart&&g.phase!=="over"?setConfirmLeave(true):smart?returnToLobby("online-table"):leaveTable()}>Leave table</button>
          </ArenaMenu>
        </div>
      </header>
      {outcome && !finishBeatActive ? <h1 className="tabletop-announcement">Round results</h1> : <section className="game-meta">
        <div><div className={"eyebrow"+(drill||g.phase!=="play"?" arena-essential":"")}>{drill ? "SPECIAL MOVE DRILL" : g.phase === "setup" ? "SET YOUR TABLE" : g.phase === "over" ? finishBeatActive?"FINAL MOVE":"ROUND COMPLETE" : "GAME IN PROGRESS"}</div>
          <h1>{g.phase === "over" ? finishBeatActive?"Final card.":`${nameForSeat(g.loser ?? -1)} is the PILEHEAD!` :
            g.phase === "setup" ? mode==="online"&&!joined?"Waiting for players": "Choose your opening cards" :
            Coach.turnTitle(g,{me,active,needsTarget,nameForSeat})}</h1></div>
        <div className="meta-right" data-smart={smart?"":undefined}>{mode==="online"&&<span>{smart?`Round ${g.round}/${smart.rounds}`:g.roundLimit?"Tournament · "+g.round+"/"+g.roundLimit:"Round "+g.round}</span>}{g.deadline&&<PublicDeadline key={g.deadline.expiresAt} deadline={g.deadline} me={me}/>}<span className="arena-stat">{Coach.countLabel(g.moves,"move")}</span><span className="arena-stat">{Coach.countLabel(g.players.length,"player")}</span></div>
      </section>}
      {recoveryMember&&room&&<aside className="coach-tip" aria-label="Disconnected player recovery"><div><strong>{recoveryMember.name} is offline</strong><span>Continue with one automatic action for this seat. Assisted rounds do not earn account rewards.</span></div><button type="button" disabled={busy} onClick={()=>void submit({action:"recover-seat",seat:recoveryMember.seat,code:room.code,revision:room.revision})}>{g.phase==="setup"?"Arrange their cards":"Continue their turn"}</button></aside>}
      {smart&&room&&<TableNews code={room.code} table={smart} me={me} round={g.round}/>}
      {covered&&room&&g.phase!=="over"&&<CoverBanner busy={busy} onReturn={()=>void submit({action:"resume",code:room.code,revision:room.revision})}/>}
      {g.assistedRound&&!smart&&<p className="lobby-inline-notice">This round includes disconnected-player assistance. No account rewards.</p>}
      {drill&&drillPassed&&<aside className="coach-tip" aria-label="Drill mastery"><div><strong>{drill.dailyDate?"DAILY CHALLENGE COMPLETE":"MASTERY STAMP"}</strong><span role="status">{Drills.DRILLS.find(d=>d.id===drill.id)?.label.split(" · ")[0]} mastered. Practice only; no account XP.</span></div><button type="button" onClick={()=>returnToLobby("practice-drills")}>Academy</button></aside>}
      {((mode === "local" && practiceMode && !coachDismissed)||(mode==="online"&&(!g.publicMatch||!!smart)&&!covered&&g.round===1&&!onlineCoachDismissed)) && coach && !drillPassed ?
        <aside className="coach-tip" aria-label="Learning coach" data-coach-step={coach.id}>
          <div><strong>LEARN BY PLAYING</strong>
            <span role="status" aria-live="polite" aria-atomic="true">{(!drill && selectionStatus) || coach.text}</span></div>
          <button type="button" onClick={() => {if(mode==="online"){setOnlineCoachDismissed(true);writePreference("pileheads-online-coach-dismissed-v1","true");}else setCoachDismissed(true);}} aria-label="Hide tips"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></svg></button>
        </aside> :
        statusText && !drillPassed &&
        <aside className="coach-tip event-status-strip" data-feedback={selectionStatus?(canPlay?"selection":"pending"):lastExplanation?"event":"rule"} aria-label="Table status">
          <div>{!selectionStatus && lastExplanation && <strong>LAST MOVE</strong>}
            <span className="event-status" role="status" aria-live="polite" aria-atomic="true">{statusText}</span></div>
        </aside>}

      <MoveTheater gameKey={mode === "local" ? "local:" + local?.seed :
        visualGameKey}
        moveNo={g.moves} phase={g.phase} events={g.events} blindReveal={g.blindReveal} me={me}
        theme={deckTheme} nameForSeat={nameForSeat} motionLevel={motionLevel} />
      <ArenaSurface theme={deckTheme} seatCount={g.players.length}>
        <div className="arena-board">
        <OpponentsStrip g={g} me={me} theme={deckTheme} room={room} nameForSeat={nameForSeat}
          choosingDumpTarget={choosingDumpTarget} chooseDumpSeat={chooseDumpSeat} onInspect={setInspectSeat}
          newestReactions={newestReactions} reactionSymbols={reactionSymbols} talk={talk} />
        <CenterBoard g={g} theme={deckTheme} canPlay={canPlay} canTake={canTake} mustTake={mustTake} active={active&&!needsTarget}
          selectedCount={selectedCards.length} busy={busy} playSelected={playSelected}
          takePile={()=>playMove({type:"take"})} freshBlindMove={freshBlindMove} rule={rule} onInspect={() => setPileOpen(true)} />
        </div>
        {finalDuel && <div className="duel-banner" role="status">
          <strong>FINAL DUEL</strong><span>Every pickup burns the visible top card first.</span>
        </div>}
        <PlayerHandArea g={g} current={current} theme={deckTheme} ready={ready} active={active} stage={stage}
          canBridge={canBridge} clickBlind={clickBlind} selection={selection} swap={swap} chooseCard={chooseCard} chooseSweptCards={chooseSweptCards}
          playCardDirect={playCardDirect} dragCardsFor={dragCardsFor} canDragToPile={canDragToPile}
           busy={busy} specialEnabled={!needsTarget} onSpecial={move=>{if(!busy)playMove(move);}} onClear={() => {setSelection([]);setNeedsTarget(false);}}
          onSort={() => {const next=handSort==="dealt"?"asc":handSort==="asc"?"desc":"dealt";setHandSort(next);writePreference(HAND_SORT_STORAGE,next);}}
          handSort={handSort} handStageRef={handStageRef} handCount={handCount} handLayout={handLayout}
          handRows={handRows} handColumns={handColumns} handStep={handStep} handCards={handCards} lastRowShift={lastRowShift} swapHand={swapHand}
          reactionMs={reactionWindow?localBotDelay:undefined} reactionKey={localBotKey} />
        {g.phase!=="over"&&!decisionSheet&&(g.phase==="setup"?
          <div className="arena-action-lip">{actionDock}{room&&g.phase==="setup"&&challengeNotice?.code===room.code&&<p className="lobby-inline-notice" role="status">{challengeNotice.text}</p>}{room?.extendedRivalriesAvailable&&!room.friendshipRivalriesEnabled&&room.historyAvailable&&g.phase==="setup"&&g.botSeats.length===0&&tokenRef.current&&!backendOrigin&&!showSettings&&<RivalrySavePrompt key={visualGameKey} code={room.code} round={g.round} revision={room.revision} phase={g.phase} token={tokenRef.current} busy={busy} progressionAvailable={room.progressionAvailable} extendedRivalriesAvailable onChanged={()=>{
            if(roomRef.current?.code!==room.code||!tokenRef.current)return;
            void synchronize(room.code,tokenRef.current,true,false);
            if(wsRef.current?.readyState===WebSocket.OPEN){try{wsRef.current.send(JSON.stringify({type:"sync-hint"}));}catch{}}
          }}/>} {room?.extendedRivalriesAvailable&&room.host&&g.phase==="setup"&&!g.publicMatch&&!joined&&tokenRef.current&&!backendOrigin&&<details><summary>Challenge a rival</summary><RivalryHub key={"host:"+room.code} mode="host" code={room.code} roomToken={tokenRef.current}/></details>}</div>:actionDock)}
        {outcome && !finishBeatActive && <section className="results-overlay" data-jungle={!drill || undefined} data-outcome={outcome.kind} data-motion={motionLevel}
          role="region" aria-label="Round results" style={{position:"static",inset:"auto",translate:"none",transform:"none",maxHeight:"none",overflow:"visible"}}>
          {!drill&&outcome.kind==="first"&&motionLevel!=="reduced"&&<VictoryConfetti/>}
          <div className="ge5-result-hero">
          <div className="arena-result-kicker"><span className="eyebrow">{g.roundLimit&&g.round>=g.roundLimit?smart?"MATCH COMPLETE":"TOURNAMENT COMPLETE":"ROUND COMPLETE"}</span></div>
          {!drill && !offlineNetwork && outcome.kind === "loss" && <UniverseIllustration name="state-defeat-keep-cool" className="universe-round-result"/>}
          {!drill && outcome.kind==="escaped" && <div aria-hidden="true" className="round-escape"/>}
          <h2 ref={resultTitleRef} tabIndex={-1}>{outcome.title}</h2>
          <p>{drill ? "Practice complete. Repeat the drill or leave the table." : outcome.kind==="first" ? "You crushed it!" : outcome.description}</p>
          </div>
          <ol className="results-standings" aria-label="Finishing order">
            {[...g.finishedOrder, ...(g.loser === null ? [] : [g.loser])].map((seat, index) =>
              <li key={seat} data-self={seat === me} className={seat === g.loser ? "results-loser" : ""}>
                <span>{index + 1}</span><strong>{nameForSeat(seat)}{mode === "online" && seat === me ? " (you)" : ""}{smart?.seats[seat]?.ai&&<abbr className="ai-tag" title="Computer player">AI</abbr>}</strong>
                <small>{seat === g.loser ? "PILEHEAD" : index === 0 ? "First out" : "Escaped"}</small>
              </li>)}
          </ol>
          {lastExplanation&&<p role="status">{lastExplanation.text}</p>}
          <section className="arena-round-actions" aria-label="Round actions">{actionDock}
            {mode==="online"?<button className="secondary-button result-back" onClick={()=>returnToLobby(g.publicMatch?"online-table":"private-table")}>Back to lobby</button>:null}
          </section>
          {!drill&&<RoundCard key={"card:"+visualGameKey} gain={cardGain?.key===visualGameKey?cardGain:null} offline={offlineNetwork||!!backendOrigin}/>}
          {!drill&&roundFunnel.firstCompletedKey===visualGameKey&&<PostRoundCapture key={visualGameKey} channel={roundFunnel.roundChannel}/>}
          <RoundRecap game={g} me={me} mode={mode} drill={!!drill}/>
          {mode==="online"&&g.standings&&(g.roundLimit||g.standings.completedRounds>1?<TableStandings score={g.standings} me={me} nameForSeat={nameForSeat} rivalry={!g.publicMatch&&g.botSeats.length===0} final={!!g.roundLimit&&g.round>=g.roundLimit} quick={!!smart} ai={smart?g.botSeats:undefined}/> : <details className="round-score"><summary>Table standings</summary><TableStandings score={g.standings} me={me} nameForSeat={nameForSeat} rivalry={!g.publicMatch&&g.botSeats.length===0}/></details>)}

          {smart&&g.assistedRound&&<p className="smart-casual">AI played in this round, so it stays out of your account history and XP.</p>}
          {mode==="online"&&room?.tableFriendsAvailable&&(!g.publicMatch||(g.roundLimit===3&&g.round===3))&&g.botSeats.length===0&&tokenRef.current&&!backendOrigin&&<TableFriends key={"table-friends:"+visualGameKey} code={room.code} roomToken={tokenRef.current} round={g.round} players={g.players.map((_,seat)=>({seat,name:nameForSeat(seat)})).filter(p=>p.seat!==me)}/>}

          {mode==="online"&&room?.extendedRivalriesAvailable&&tokenRef.current&&!backendOrigin&&<RivalryHub key={"rivals:"+visualGameKey} mode="round" code={room.code} roomToken={tokenRef.current} round={g.round}/>}
          {mode==="online"&&room?.roundRewardAvailable&&tokenRef.current&&!backendOrigin&&<RoundReward key={visualGameKey} code={room.code} round={g.round} token={tokenRef.current}/>}
          {mode==="online"&&!offlineNetwork&&room?.tableFriendsAvailable&&<nav className="result-next-steps" aria-label="Your connections"><Link href="/profile#hq-friends" target="_blank" rel="noopener noreferrer">Friends &amp; rivalries <span aria-hidden="true">↗</span></Link></nav>}
          {mode==="local"&&!drill&&<nav className="result-next-steps" aria-label="Other ways to play">
            {!offlineNetwork&&<button type="button" onClick={()=>returnToLobby("private-table")}>Play with friends <span aria-hidden="true">→</span></button>}
            <button type="button" onClick={()=>returnToLobby("practice-drills")}>Practice special moves <span aria-hidden="true">→</span></button>
          </nav>}
        </section>}
      </ArenaSurface>
      {/* A DUMP decision floats over the screen edge: the table never moves and
          the buttons are always in reach, even under a long hand. */}
      {decisionSheet&&<div className="arena-action-lip decision-sheet">{actionDock}</div>}

      {inspectedOpponent && <div className="react-pile-backdrop"
        onClick={() => setInspectSeat(null)}>
        <section className="react-pile-panel" role="dialog" aria-modal="true"
          aria-label={`${nameForSeat(inspectedOpponent.seat)} face-up cards`}
          onClick={event => event.stopPropagation()}>
          <header>
            <div><strong>{nameForSeat(inspectedOpponent.seat)} · VISIBLE CARDS</strong>
              <small>{Coach.countLabel(inspectedOpponent.up.length,"face-up card")} · {Coach.countLabel(inspectedOpponent.downCount,"face-down card")} · {Coach.countLabel(inspectedOpponent.handCount,"card")} in hand</small></div>
            <button className="secondary-button" type="button"
              onClick={() => setInspectSeat(null)}>Close</button>
          </header>
          <div className="react-pile-grid opponent-inspect-grid">
            {inspectedOpponent.up.length ? inspectedOpponent.up.map(card =>
              <div className="react-pile-item" key={card.id}>
                <PlayingCard card={card} theme={deckTheme} />
                <small>{card.kind === "number" ? (card.rank===5 && g.ruleSet==="under-five" ? "5 DOWN" : String(card.rank)) : card.action?.toUpperCase()}</small>
              </div>) : <p>No face-up cards remain.</p>}
          </div>
          {smart?.seats[inspectedOpponent.seat]?.ai&&<AiProfile id={smart.seats[inspectedOpponent.seat].ai!}/>}
          <p>Hands and face-down cards stay private.</p>
        </section>
      </div>}
      {pileOpen && <div className="react-pile-backdrop" onClick={() => setPileOpen(false)}>
         <section className="react-pile-panel" role="dialog" aria-modal="true" aria-label="All played pile cards"
           onClick={e => e.stopPropagation()}>
           <header><div><strong>THE PILE</strong><small>{Coach.countLabel(g.pile.length,"played card")} · newest first</small></div>
             <button type="button" className="secondary-button" onClick={() => setPileOpen(false)}>Close</button></header>
           <div className="react-pile-grid">{g.pile.length
             ? g.pile.map(card => <div className="react-pile-item" key={card.id}>
                 {card.id===g.pile.at(-1)?.id && <small className="pile-top-label">Top card</small>}
                 <PlayingCard card={card} theme={deckTheme} /></div>).reverse()
             : <p>The pile is empty.</p>}</div>
           <p>Only cards that have been played are visible. The draw deck stays hidden.</p>
         </section>
       </div>}

       {notice && <div className="alert" role="alert">{notice}</div>}
      {showSettings && <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
        <section className="game-modal" role="dialog" aria-label="Game settings" aria-modal="true"
          onClick={event => event.stopPropagation()}>
          <div className="eyebrow">GAME SETTINGS</div><h2>Table rules</h2>
          <label className="rule-toggle">
            <input type="checkbox" checked={(mode === "online" && pendingRule ? pendingRule : g.endgameRule) === "final-duel"}
              disabled={busy || g.phase !== "setup" || (mode === "online" && (!room?.host || !!g.roundLimit))}
              onChange={event => changeEndgameRule(event.target.checked ? "final-duel" : "classic")} />
            <span><strong>Final Duel</strong><small>
              When the stock is empty and exactly two players remain, each pile pickup
              permanently burns its visible top card. Disabled by default. {g.roundLimit ? "Tournament rules are fixed at room creation." : ""}
            </small></span>
          </label>
          {room?.historyAvailable&&tokenRef.current&&!backendOrigin&&<RoundHistoryConsent key={room.code+":"+g.round} code={room.code} round={g.round} revision={room.revision} phase={g.phase} token={tokenRef.current} busy={busy} progressionAvailable={room.progressionAvailable} extendedRivalriesAvailable={room.extendedRivalriesAvailable} friendshipRivalriesEnabled={room.friendshipRivalriesEnabled} onChanged={()=>{
            if(roomRef.current?.code!==room.code||!tokenRef.current)return;
            void synchronize(room.code,tokenRef.current,true,false);
            if(wsRef.current?.readyState===WebSocket.OPEN){try{wsRef.current.send(JSON.stringify({type:"sync-hint"}));}catch{}}
          }}/>}
          {motionSetting}
          {mode==="online"&&reactionSetting}
          <SettingsExtras feedback={feedback} insights={insights}/>
           <FunnelConsent/>
          {mode === "local" && practiceMode && <label className="rule-toggle">
            <input type="checkbox" checked={!coachDismissed} onChange={event=>setCoachDismissed(!event.target.checked)} />
            <span><strong>Practice tips</strong><small>Show contextual learning guidance.</small></span>
          </label>}
          <p className="settings-hint">{g.phase !== "setup"
            ? "Rules are locked once the round begins. The setting stays the same for rematches."
            : mode === "online" && !room?.host
              ? "Only the room host can change the rules before the round begins."
              : "Change this before the round starts. Everyone at the table will see the choice."}</p>
          {room&&g.roundLimit&&!smart&&!(g.phase==="over"&&g.round>=g.roundLimit)&&<details className="withdraw-tournament"><summary>Withdraw from tournament</summary><p>This permanently ends the tournament for everyone. Completed scores remain; an unfinished round awards no points. For a temporary break, close the game and use your existing invite to reconnect.</p><button className="secondary-button" disabled={busy} onClick={()=>{void submit({action:"withdraw-tournament",confirm:true,code:room.code,revision:room.revision});}}>Confirm withdrawal</button></details>}
          <button className="primary-button" onClick={() => setShowSettings(false)}>Back to table</button>
        </section>
      </div>}
      {showRules && <div className="modal-backdrop" role="presentation" onClick={() => setShowRules(false)}>
        <section className="game-modal rules-modal" role="dialog" aria-modal="true" aria-label="PILEHEADS quick rules"
          onClick={e => e.stopPropagation()}>
          <div className="eyebrow">HOW TO PLAY</div>
          <h2 id="rules-title" tabIndex={-1} data-dialog-initial-focus>One pile. One loser.</h2>
          <nav className="rules-anchors" aria-label="Quick rules sections">
            <a href="#rules-actions" onClick={event=>{event.preventDefault();scrollRulesTo("rules-actions");}}>Actions</a>
            {g.ruleSet==="under-five"&&<a href="#rules-five-down" onClick={event=>{event.preventDefault();scrollRulesTo("rules-five-down");}}>5 DOWN</a>}
            <a href="#rules-snap" onClick={event=>{event.preventDefault();scrollRulesTo("rules-snap");}}>SNAP</a>
            <a href="#rules-slam" onClick={event=>{event.preventDefault();scrollRulesTo("rules-slam");}}>SLAM</a>
          </nav>
          <p>Play a number equal to or higher than the current restriction (or 1–{g.ruleSet==="under-five"?5:4} while {g.ruleSet==="under-five"?"5 DOWN":"UNDER"} is active), or play any special card.
            Keep three cards in hand while the draw deck lasts. Empty your hand, then your face-up cards,
            then flip your face-down cards without looking. An illegal blind flip collects the pile. The last player with cards loses.</p>
          <h3 id="rules-actions" tabIndex={-1}>Actions</h3>
          <div className="quick-rules">{g.ruleSet==="under-five"&&<div id="rules-five-down" tabIndex={-1}><strong>5 DOWN</strong><span>Play a 5 only when it is numerically legal. The next number must then be 1–5, specials remain playable, and another 5 keeps 5 DOWN active.</span></div>}{ACTIONS.filter(action => !(action === "skip" && g.omitSkip) && !(action==="under"&&g.ruleSet==="under-five")).map(action => <div key={action} id={"rules-action-"+action}>
            <strong>{action.toUpperCase()}</strong><span>{ACTION_DESCRIPTIONS[action]}</span>
          </div>)}</div>
          <h3 id="rules-snap" tabIndex={-1}>SNAP</h3>
          <p>A matching number you just drew after a number play may be played until another player acts. SNAP does not steal the next player's turn.</p>
          <h3 id="rules-slam" tabIndex={-1}>SLAM</h3>
          <p>Complete an open run of four matching {g.ruleSet==="under-five"?"numbers or special cards":"numbers"}, or play all four identical cards onto a nonempty pile, to burn it and take the next turn. No blind cards.</p>
          <p><strong>Counter DUMP:</strong> If you already had a DUMP in hand, or face up once your hand and the stock were empty, when the pile was sent to you, you can return the received cards or keep them. <strong>Final Duel:</strong> When
            only two players remain and the deck is empty, the top card burns before pile pickup
            <em> only when enabled in Settings</em>.</p>
          <div className="button-group">
            <button className="secondary-button" aria-pressed={feedback.soundEnabled}
              onClick={() => feedback.changeSound(!feedback.soundEnabled)}>{feedback.soundEnabled ? "Sound on" : "Sound off"}</button>
            <button className="primary-button" onClick={() => setShowRules(false)}>Back to table</button>
          </div>
        </section>
      </div>}
      {confirmLeave&&<div className="modal-backdrop" onClick={()=>setConfirmLeave(false)}>
        <section className="game-modal" role="dialog" aria-modal="true" aria-label="Leave the table" onClick={e=>e.stopPropagation()}>
          <div className="eyebrow">QUICK PLAY</div><h2>Leave this table?</h2>
          <p>AI takes over your seat and the others play on. You can take a new seat any time.</p>
          <div className="button-group"><button className="secondary-button" onClick={()=>setConfirmLeave(false)}>Keep playing</button><button className="primary-button" onClick={()=>returnToLobby("online-table")}>Leave table</button></div>
        </section>
      </div>}
      {confirmRestart && <div className="modal-backdrop" onClick={() => setConfirmRestart(false)}>
        <section className="game-modal" role="dialog" aria-modal="true" aria-label="Confirm next round"
          onClick={e => e.stopPropagation()}>
          <div className="eyebrow">FRESH SHUFFLE</div><h2>Another round?</h2>
          <p>{drill ? "Repeat the same isolated practice drill?" : mode === "local" ? "Start a fresh local game against the bots?" : "Ready for the next round? The cards are dealt only after every human player confirms."} {!drill && g.finishedOrder.length > 0 ? `${nameForSeat(g.finishedOrder[0])} starts the next round.` : ""}</p>
          <div className="button-group">
            <button className="secondary-button" onClick={() => setConfirmRestart(false)}>Cancel</button>
            <button className="primary-button" onClick={() => {setConfirmRestart(false);newRound();}}>Deal again</button>
          </div>
        </section>
      </div>}
      <div className="table-footer"><span>PILEHEADS · The digital tabletop</span>
        </div>
    </main></CardRuleSetContext.Provider>
  );
}
