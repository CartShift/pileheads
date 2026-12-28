"use strict";
// Quick Play totals for the Growth Dashboard. The table holds one number per
// UTC day and metric, never a room, seat, name or account.
const METRICS=["tables_opened","seats_opened","seats_joined","rounds_human","rounds_mixed","rounds_solo","seat_rounds_human","seat_rounds_ai","matches_finished","rematches","covers","returns","leaves"];
async function tableSummary(db){
  try{
    const rows=await db("SELECT metric,sum(hits)::bigint AS hits FROM public.pileheads_table_daily WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 GROUP BY metric",[]);
    const seen=new Map(rows.map(r=>[r.metric,Number(r.hits)]));
    return Object.fromEntries(METRICS.map(m=>[m,seen.get(m)||0]));
  }catch{return null} // The migration has not been run, or this role may not read it.
}
module.exports={METRICS,tableSummary};
