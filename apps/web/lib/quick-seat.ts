import {requestRoom,sessionKey,RoomError,backendOrigin,type Room} from "./room";
import {isTableName,tableName} from "../../../packages/game-protocol/table-names.cjs";

/** The seat key is chosen and saved before the first request. Repeating the
 * request with it, after a lost reply, a refresh or a double tap, always leads
 * back to the same seat. */
const SEAT_KEY="pileheads-quick-seat-v1",NAME_KEY="pileheads-table-name-v1";
let memory:string|null=null,alias:string|null=null;
const read=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
const write=(key:string,value:string|null)=>{try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{}};
function fresh(){
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function seatToken(){
  const saved=read(SEAT_KEY)??memory;
  const token=saved&&/^[A-Za-z0-9_-]{43}$/.test(saved)?saved:fresh();
  memory=token;write(SEAT_KEY,token);return token;
}
export function forgetSeat(){memory=null;write(SEAT_KEY,null)}
export function myTableName(roll=false){
  const saved=read(NAME_KEY)??alias;
  let name=!roll&&isTableName(saved)?saved:tableName();
  while(roll&&name===saved)name=tableName();
  alias=name;write(NAME_KEY,name);return name;
}
export async function takeSeat(avoid?:string|null):Promise<{room:Room;token:string}>{
  for(let attempt=0;;attempt++){
    const token=seatToken();
    try{
      const room=await requestRoom({action:"quick-join",name:myTableName(),...(avoid?{avoid}:{})},token);
      write(sessionKey(room.code),token);
      return {room,token};
    }catch(error){
      // That seat's match is over or was given up. Start again with a new key.
      if(attempt===0&&error instanceof RoomError&&(error.message==="seat_closed"||error.message==="room_expired")){forgetSeat();continue}
      throw error;
    }
  }
}
/** Tell the table right away, so AI plays on without making anyone wait. */
export function giveUpSeat(code:string,token:string){
  forgetSeat();write(sessionKey(code),null);
  void fetch(`${backendOrigin}/api/pilehead`,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({action:"leave",code})}).catch(()=>{});
}
export type QuickStatus={open:boolean;people:number};
export async function quickStatus(signal?:AbortSignal):Promise<QuickStatus>{
  const response=await fetch(`${backendOrigin}/api/pilehead?quick=1`,{signal});
  const data=response.ok?await response.json():null;
  return {open:data?.open===true,people:Number.isSafeInteger(data?.people)&&data.people>0?data.people:0};
}
