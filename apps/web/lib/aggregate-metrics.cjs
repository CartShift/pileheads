"use strict";
// Only fixed, reviewed categories are accepted. No individual event rows.
const BASE=["home_view","deck_view","rules_view","game_started","game_completed"];
const EXTRA=["play_view","game_first_started","game_first_completed","rematch_started","invite_shared","room_joined","result_shared","join_error","game_abandoned_setup","game_abandoned_play_under_2m","game_abandoned_play_2_5m","game_abandoned_play_5_10m","game_abandoned_play_over_10m","game_abandoned_play_unknown","game_page_exit"];
const PLACEMENTS=["home","shop","deck","post_round_first","unknown"];
const CAPTURE_STAGES=["button_shown","form_shown","request_accepted","failed_validation","failed_rate_limit","failed_unavailable","failed_network","dismissed"];
const METRICS=Object.freeze([...BASE,...EXTRA,...PLACEMENTS.flatMap(p=>CAPTURE_STAGES.map(s=>"capture_"+p+"_"+s))]);
module.exports={BASE,METRICS,validMetric:metric=>METRICS.includes(metric)};
