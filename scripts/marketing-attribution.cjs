"use strict";
const {attribution,playHref,SOURCES,MEDIUMS,CAMPAIGNS}=require("../apps/web/lib/growth-attribution.cjs");
const DECK=Object.freeze({source:"deck_updates",medium:"email",campaign:"deck_update"});
const DECK_URL="https://pileheads.com/deck?utm_source=deck_updates&utm_medium=email&utm_campaign=deck_update";
function validCampaignAttribution(row){
 if(row.workflow==="deck_update")return Object.keys(DECK).every(k=>row[k]===DECK[k]);
 if(row.workflow!=="social_post"||!SOURCES.includes(row.source)||!MEDIUMS.includes(row.medium)||!CAMPAIGNS.includes(row.campaign))return false;
 const a=attribution(row);return Boolean(a.source&&a.medium&&a.campaign);
}
function campaignUrl(row){return row.workflow==="deck_update"?DECK_URL:"https://pileheads.com"+playHref("/play",attribution(row));}
module.exports={DECK,DECK_URL,validCampaignAttribution,campaignUrl};
