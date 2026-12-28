export type AiLevel=1|2|3;
export type AiCharacter={id:string;name:string;title:string;level:AiLevel;color:string;style:string;lines:Record<string,readonly string[]>};
export const LEVELS:Readonly<Record<AiLevel,string>>;
export const MOMENTS:readonly string[];
export const ROSTER:readonly AiCharacter[];
export function aiCharacter(id:string|undefined|null):AiCharacter|null;
export function aiLine(key:string|undefined|null):string|null;
