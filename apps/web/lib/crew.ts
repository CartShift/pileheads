const {characterFor}=require("./card-personality.cjs") as {characterFor:(id:string)=>{name:string;bio:string}|null};

/** The fifteen faces of the deck as a cast. `face` is the index of the
 * official artwork, `ground` the printed colour behind it (always dark enough
 * for cream text) and `rule` a short, exact statement of what the card does. */
export type CrewMember={id:string;label:string;alt:string;face:number;ground:string;glow:string;name:string;bio:string;rule:string;copies:number};

const persona=(id:string)=>characterFor(id)!;
const number=(value:number,ground:string,glow:string,name:string,bio:string):CrewMember=>({
  id:String(value),label:String(value),alt:"Number "+value+" card",face:value-1,ground,glow,name,bio,copies:4,
  rule:value===1?"Goes on another 1, a clear pile or a 5 DOWN.":"Goes on "+value+" or lower"+(value<5?", and on a 5 DOWN.":".")
});
const action=(label:string,face:number,ground:string,glow:string,rule:string,copies=4):CrewMember=>({
  id:label.toLowerCase(),label,alt:label+" action card",face,ground,glow,...persona(label.toLowerCase()),rule,copies
});

export const CREW:readonly CrewMember[]=[
  number(1,"#a01d22","#e8483a","The explorer","Packed for everything. Forgot the map."),
  number(2,"#0a5c63","#1fa3a5","The DJ","Knows two songs. Plays them both loud."),
  number(3,"#a23a0c","#ee7a2c","The chef","Cooks up trouble and serves it hot."),
  number(4,"#17622f","#3fa552","The lookout","Sees the pile coming. Tells nobody."),
  {id:"down-five",label:"5 DOWN",alt:"Number 5 DOWN card",face:4,ground:"#6a1d72","glow":"#b445b8",...persona("down-five"),rule:"Goes on 5 or lower. The next number must be 1 to 5.",copies:4},
  number(6,"#17427a","#3f80c9","The runner","Always sweating. Never late."),
  number(7,"#855200","#eeb021","The skater","Lands it most of the time."),
  number(8,"#9b2a62","#e26aa2","The zen one","Completely at peace with your bad luck."),
  number(9,"#6d351a","#c0713c","The daredevil","Takes off first. Thinks about landing later."),
  number(10,"#31505a","#7fa0a8","The royals","Two crowns and one very large opinion."),
  action("RESET",10,"#1145a0","#3a8cf0","Clears the limit. Any number can follow."),
  action("GHOST",11,"#0a5f4c","#27a883","See-through. The limit under it still counts."),
  action("SKIP",13,"#a63d08","#f58a2c","Skips the next player. Not used with two players."),
  action("BURN",14,"#a11a14","#f4572c","Burns the whole pile, then you play again."),
  action("DUMP",15,"#4c2389","#9458d8","Sends the pile to a rival, then you play again unless they counter.",2),
];
