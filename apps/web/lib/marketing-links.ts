const attributionCore=require("./growth-attribution.cjs") as {
  SOURCES:string[];MEDIUMS:string[];CAMPAIGNS:string[];
  attribution:(input:object)=>{source:string|null;medium:string|null;campaign:string|null};
  playHref:(path:string,source:object)=>string;
};
export const MARKETING_SOURCES=Object.freeze([...attributionCore.SOURCES]);
export const MARKETING_MEDIUMS=Object.freeze([...attributionCore.MEDIUMS]);
export const MARKETING_CAMPAIGNS=Object.freeze([...attributionCore.CAMPAIGNS]);
export function marketingCampaignLink(source:string,medium:string,campaign:string):string|null{
  if(!MARKETING_SOURCES.includes(source)||!MARKETING_MEDIUMS.includes(medium)||!MARKETING_CAMPAIGNS.includes(campaign))return null;
  const clean=attributionCore.attribution({source,medium,campaign});
  if(!clean.source||!clean.medium||!clean.campaign)return null;
  return "https://pileheads.com"+attributionCore.playHref("/play",clean);
}
