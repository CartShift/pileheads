"use strict";
// Hypothetical steady-state monthly model, EUR; no external calls or actual payments.
const fs=require("node:fs");
const fields={
  activePlayers:[0,1e8,true],monthlySubscribers:[0,1e8,true],annualSubscribers:[0,1e8,true],
  monthlyPrice:[0,1e5],annualPrice:[0,1e5],cosmeticOrders:[0,1e8,true],cosmeticOrderPrice:[0,1e5],
  vatRate:[0,1],refundRate:[0,1],paymentFeeRate:[0,1],paymentFeeFixed:[0,100],
  fixedMonthlyCost:[0,1e9],variableCostPerActivePlayer:[0,1e5],supportCostPerActivePlayer:[0,1e5],
  marketingSpend:[0,1e9],newActivatedPlayers:[0,1e8,true]
};
const round=x=>Math.round(x*100)/100;
function economics(input){
  if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!Object.hasOwn(fields,k)))throw Error("invalid scenario fields");
  for(const [k,[min,max,integer]] of Object.entries(fields)){
    const n=input[k];
    if(typeof n!=="number"||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isSafeInteger(n)))throw Error("invalid "+k);
  }
  const i=input;
  if(i.monthlySubscribers+i.annualSubscribers>i.activePlayers)throw Error("subscribers exceed active players");
  if(i.newActivatedPlayers>i.activePlayers)throw Error("new activated players exceed active players");
  if(!i.activePlayers&&i.cosmeticOrders)throw Error("cosmetics require active players");
  const subscriptionGross=i.monthlySubscribers*i.monthlyPrice+i.annualSubscribers*i.annualPrice/12;
  const cosmeticsGross=i.cosmeticOrders*i.cosmeticOrderPrice;
  const gross=subscriptionGross+cosmeticsGross;
  const transactions=i.monthlySubscribers+i.annualSubscribers/12+i.cosmeticOrders;
  const refunds=gross*i.refundRate;
  const netSales=(gross-refunds)/(1+i.vatRate);
  const vat=gross-refunds-netSales;
  // Conservative assumption: original processing fees are not refunded.
  const paymentFees=gross*i.paymentFeeRate+transactions*i.paymentFeeFixed;
  const variableCost=i.activePlayers*(i.variableCostPerActivePlayer+i.supportCostPerActivePlayer);
  const contribution=netSales-paymentFees-variableCost;
  const contributionPerActive=i.activePlayers?contribution/i.activePlayers:null;
  const operatingResult=contribution-i.fixedMonthlyCost-i.marketingSpend;
  const activationCAC=i.newActivatedPlayers?i.marketingSpend/i.newActivatedPlayers:null;
  const breakEvenActivePlayers=contributionPerActive>0?Math.ceil((i.fixedMonthlyCost+i.marketingSpend)/contributionPerActive):null;
  const illustrativePaybackMonths=activationCAC!==null&&contributionPerActive>0?activationCAC/contributionPerActive:null;
  const values={subscriptionGross,cosmeticsGross,gross,refunds,vat,netSales,paymentFees,variableCost,contribution,contributionPerActive,operatingResult,activationCAC,illustrativePaybackMonths};
  return {...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v===null?null:round(v)])),breakEvenActivePlayers,paidShare:i.activePlayers?(i.monthlySubscribers+i.annualSubscribers)/i.activePlayers:null,limitations:["Hypothetical steady state, not actual revenue, forecast, legal tax advice or cash flow.","Annual payments and transaction counts are amortized over 12 months; one tax/fee rate is simplified.","Break-even assumes constant mix and variable unit costs; payback uses blended contribution, not measured cohort LTV. Founder salary and other costs only if supplied."]};
}
if(require.main===module){
  try{
    if(process.argv.length!==3)throw Error("usage: node scripts/multiplayer-unit-economics.cjs <scenario-json>");
    console.log(JSON.stringify(economics(JSON.parse(fs.readFileSync(process.argv[2],"utf8"))),null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={economics};
