import type { CSSProperties } from "react";

/** Small original ink drawings, deliberately independent of the card faces.
 * No generated imagery, external requests or gameplay state. */
export type ArtKind = "burn" | "dump" | "counter" | "pickup" | "reject" | "reset" | "ghost" | "under" | "skip" | "snap" | "slam" | "combo";
const glyphs: Record<ArtKind,string> = {
 burn:"M18 45C4 34 15 24 16 15Q22 26 25 21Q34 10 29 3Q45 14 42 27Q48 23 48 18Q58 40 42 48Q26 55 18 45Z M28 42Q22 35 33 25Q32 33 38 35Q42 45 34 47Q28 48 28 42Z",
 dump:"M5 23H32V11L57 31L32 51V39H5L14 31Z",
 counter:"M51 18H25V6L5 24L25 42V30H50Q57 30 57 39Q57 51 39 52H30V44H39Q47 44 47 39Q47 36 42 36",
 pickup:"M21 54V28H8L32 5L56 28H43V54Z",
 reject:"M15 8L32 23L49 8L56 15L41 32L56 49L49 56L32 41L15 56L8 49L23 32L8 15Z",
 reset:"M51 25A20 20 0 1 0 48 47L40 40A10 10 0 1 1 42 25H30L49 8L59 29Z",
 ghost:"M12 52V29C12 3 52 3 52 29V52L42 45L32 53L22 45Z M23 29H24M39 29H40",
 under:"M22 6H42V35H55L32 58L9 35H22Z",
 skip:"M6 12L27 32L6 52H19L40 32L19 12Z M31 12L52 32L31 52H44L64 32L44 12Z",
 snap:"M32 3L39 23L59 14L47 33L60 43L40 44L32 62L25 44L5 49L17 32L4 18L25 23Z",
 slam:"M5 37L15 28L13 12L30 20L40 5L47 23L60 20L54 37L61 47L41 46L32 59L21 48L4 51Z M24 26L39 25L42 38L24 40Z",
 combo:"M20 3L25 17L39 20L25 25L20 39L15 25L1 20L15 15Z M46 25L50 37L63 41L50 45L46 58L42 45L29 41L42 37Z"
};
export function InkGlyph({kind,className="",style}:{kind:ArtKind;className?:string;style?:CSSProperties}){
 return <svg className={className} style={style} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <path d={glyphs[kind]} fill="currentColor" fillRule="evenodd" stroke="#38271e" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
 </svg>;
}

/** Each cue frames the real pile rather than covering its top card. */
export function EffectInk({kind,style}:{kind:ArtKind;style:CSSProperties}){
 const flame=kind==="burn";
 const motion=kind==="dump"||kind==="counter"||kind==="pickup";
 const corners=kind==="snap"||kind==="combo"||kind==="slam";
 return <svg className="arena-move-ink game-art-effect" viewBox="0 0 160 160" aria-hidden="true" focusable="false" style={style} data-kind={kind}>
  <g stroke="#35271e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="currentColor">
   {flame?<><path d="M22 125Q-1 104 13 77Q15 92 22 88Q31 67 22 52Q49 70 41 98Q50 96 53 89Q60 117 39 128Z"/><path d="M122 125Q105 112 117 89Q124 96 128 83Q140 67 134 50Q155 69 151 94Q157 89 158 84Q163 116 144 128Z"/></>:null}
   {motion?<><path d="M7 48H40L33 41L54 50L33 60L40 54H7Z"/><path d="M116 108H151L144 101L159 110L144 120L151 114H116Z" transform={kind==="counter"?"rotate(180 137 110)":undefined}/></>:null}
   {corners?<><path d="M9 10L32 15L24 24L46 41L15 31L19 22Z"/><path d="M151 10L129 16L137 25L115 40L146 30L142 21Z"/><path d="M9 150L32 145L24 136L46 119L15 129L19 138Z"/><path d="M151 150L129 145L137 135L115 120L146 130L142 139Z"/></>:null}
   {kind==="slam"&&<path d="M48 143L63 132L71 141L84 130L94 141L109 135L102 151H58Z"/>}
   {kind==="ghost"&&<><path d="M3 62Q20 44 37 61L40 70Q20 55 3 73Z"/><path d="M121 90Q140 73 157 91V102Q139 84 121 101Z"/></>}
   {!flame&&!motion&&!corners&&kind!=="ghost"&&<><path d="M6 22L20 6L34 22L25 22L25 36H15V22Z" transform={kind==="under"?"rotate(180 20 21)":undefined}/><path d="M126 138L140 122L154 138L145 138V152H135V138Z" transform={kind==="under"?"rotate(180 140 137)":undefined}/></>}
  </g>
  <g stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round"><path d="M7 79H19M141 79H153M80 5V15M80 145V155"/><path d="M33 8l5 8M127 8l-5 8M33 152l5-8M127 152l-5-8"/></g>
 </svg>;
}
