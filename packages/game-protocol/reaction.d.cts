import type { Reaction } from "./index";
export function isReaction(value:unknown):value is Reaction;
export function isReactionResponse(value:unknown,code:string):value is {ok:true;code:string;reaction:Reaction};
type Scope={epoch:number;code?:string;round?:number};
export function sameReactionScope(original:Scope,current:Scope):boolean;
