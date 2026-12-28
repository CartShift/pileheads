"use strict";
/** Contextual copy consumes the same redacted move groups as the game UI.
 * No hidden cards, speculative rules, timers or forced actions.
 * Event copy only restates public, committed engine events: it never guesses
 * why a player chose a legal pickup, and never reveals a held counter card. */

/** "1 card", "2 cards" — never "1 cards". */
function plural(count, singular, pluralForm) {
  return count === 1 ? singular : (pluralForm || singular + "s");
}
function countLabel(count, singular, pluralForm) {
  return count + " " + plural(count, singular, pluralForm);
}
/** Returned without a closing full stop: every caller finishes the sentence. */
function restrictionText(game) {
  if (game.limit?.type === "under") {
    return game.ruleSet === "under-five"
      ? "5 DOWN is active: the next number must be 1–5 (another 5 keeps 5 DOWN active), or play a special card"
      : "UNDER is active: the next number must be 1–4, or play a special card";
  }
  if (game.limit?.type === "min") {
    const five = game.ruleSet === "under-five" && game.limit.value <= 5
      ? ". A 5 also works and flips the table to 5 DOWN (next number 1–5)" : "";
    return "the next number must be " + game.limit.value + " or higher, or play a special card" + five;
  }
  return game.ruleSet === "under-five"
    ? "any number or special card can follow; playing a 5 triggers 5 DOWN (next number 1–5)"
    : "any number or special card can follow";
}
function faceLabel(card) {
  if (!card) return "that card";
  return card.kind === "number" ? "a " + card.rank : "a " + String(card.action || "special").toUpperCase();
}
/** 5 DOWN looks like a special card, but it only plays where a 5 is legal. */
function isFiveDown(game, card) {
  return game.ruleSet === "under-five" && card?.kind === "number" && card.rank === 5;
}
/**
 * Why the current selection cannot be played, in terms of the actual
 * restriction / stage / turn. selectedCards are the player's own visible
 * cards ({kind, rank, action, source}); legality itself stays engine-owned.
 */
function illegalSelectionText(game, {active, stage, selection, selectedCards, canPlay} = {}) {
  const cards = selectedCards || [];
  const takeHint = game.legal?.some(m => m.type === "take")
    ? " Or take the pile (" + countLabel(game.pile?.length || 0, "card") + ") to end your turn." : "";
  if (!selection?.length && !cards.length)
    return "Select a legal group of matching cards first: " + restrictionText(game) + "." + takeHint;
  if (!active) {
    if (game.followup?.length) return "It is not your turn, but SNAP is open: tap SNAP on your matching drawn card before another move commits.";
    if (game.slam?.length) return "It is not your turn, but SLAM is open: tap SLAM on the matching cards to burn the pile.";
    return "It is not your turn yet. Watch the pile: a matching drawn card can unlock SNAP, and four matching cards can unlock SLAM.";
  }
  if (cards.length > 1 && !cards.every(card =>
      card.kind === cards[0].kind &&
      (card.kind === "number" ? card.rank === cards[0].rank : card.action === cards[0].action)))
    return "Only identical numbers or identical special cards can be played together. Clear the selection and pick one matching group.";
  const card = cards[0];
  if (card?.source === "up" && stage === "hand")
    return "Finish the cards in your hand first. Face-up cards unlock only when your hand is empty" +
      (game.stockCount ? " and the draw deck is gone." : ", unless your whole final hand matches them.");
  if (card?.source === "hand" && stage === "up")
    return "Your hand is empty: play a visible face-up card before touching the blind cards.";
  if (card?.kind === "number" && game.limit?.type === "min" && card.rank < game.limit.value)
    return (isFiveDown(game, card) ? "5 DOWN counts as a 5, so it" : faceLabel(card)) + " is below the current minimum: " + restrictionText(game) + "." + takeHint;
  if (card?.kind === "number" && game.limit?.type === "under") {
    const cap = game.ruleSet === "under-five" ? 5 : 4;
    if (card.rank > cap)
      return faceLabel(card) + " breaks " + (game.ruleSet === "under-five" ? "5 DOWN" : "UNDER") +
        ": the next number must be 1–" + cap + ", or play a special card." + takeHint;
  }
  if (canPlay) return "That selection is legal: drag it or tap the pile to play it.";
  return "That selection cannot be played now because " + restrictionText(game) +
    ". Choose a legal group, or clear the selection." + takeHint;
}

/** Tips stay within two short lines on a phone, so the table never moves off
 * the screen. Longer reasons belong to illegalSelectionText and the rules. */
function coachTip(game, {me,active,stage,selection,canPlay,needsTarget,selectedAction,selectedCards}) {
  const pileCount = game.pile?.length || 0;
  const pile = "the pile (" + countLabel(pileCount, "card") + ")";
  if (game.phase === "setup") return game.setupReady?.[me] ? {id:"ready",text:"You're ready. Waiting for the round to start."} : {id:"setup",text:"Put strong cards face-up: tap a hand card, then a face-up card."};
  if (game.phase !== "play") return null;
  if (game.pendingCounter) return game.pendingCounter.seat === me ?
    {id:"counter",text:"Use your DUMP to return the " + countLabel(game.pendingCounter.count ?? pileCount, "card") +
      " you just received, or keep them."} :
    {id:"wait-counter",text:"They can send the pile back with a DUMP, or keep it."};
  if (game.pendingDump || needsTarget) return game.pendingDump && game.pendingDump.seat !== me ?
    {id:"wait-dump",text:"The other player is choosing who gets " + pile + "."} :
    {id:"dump-target",text:"Pick who gets " + pile + ". A DUMP of their own can return it."};
  if (game.followup.length) {
    const top = game.pile?.at(-1);
    return {id:"snap",text:"SNAP! Your new " + (top?.kind === "number" ? top.rank : "card") +
      " matches the pile. Tap SNAP before the next move."};
  }
  if (game.slam.length) return {id:"slam",text:"SLAM! You have the fourth card. Tap SLAM to burn " +
    pile + " and play again."};
  if (!active) return {id:"wait",text:"Not your turn yet. Watch the pile for a SNAP or SLAM."};
  if (selection.length) {
    if (!canPlay) return {id:"blocked",text:illegalSelectionText(game, {active, stage, selection, selectedCards, canPlay})};
    if (selectedAction === "dump") return {id:"dump",text:"DUMP sends " + pile + " to an opponent you choose."};
    if (selectedAction === "burn") return {id:"burn",text:"BURN clears " + pile + " and you play again."};
    return {id:"confirm",text:countLabel(selection.length, "card") + " selected. Tap Play cards or the pile."};
  }
  if (stage === "down") return {id:"blind",text:"Flip a blind card. If it cannot be played, you collect it and " + pile + "."};
  if (!game.legal.some(m=>m.type==="play") && game.legal.some(m=>m.type==="take"))
    return {id:"take",text:"No card fits. Tap Take pile to collect " + countLabel(pileCount, "card") + " and end your turn."};
  if (stage === "up") return {id:"face-up",text:"Your hand is empty. Play a face-up card marked ✓."};
  // Opening turn, whoever started: say what the game is about before how to move.
  if (game.moves < (game.players?.length || 1) && stage === "hand")
    return {id:"first",text:"Get rid of all your cards. Tap one marked ✓, then Play cards."};
  if (!game.stockCount && stage === "hand") return {id:"last-hand",text:"The deck is empty. Clear your hand to reach your face-up cards."};
  if (game.limit?.type === "under") return {id:"under",text:game.ruleSet === "under-five"
    ? "5 DOWN: play 1–5 or a special card. Another 5 keeps it active."
    : "UNDER: play 1–4 or a special card."};
  if (game.limit?.type === "min") return {id:"minimum",text:"Play " + game.limit.value +
    " or higher, or a special card. Look for cards marked ✓."};
  return {id:"free",text:"Any card can go down. Matching numbers can be played together."};
}

/**
 * Plain-language explanation of the last committed public event, or null for
 * an ordinary number play (the turn/restriction status already covers it).
 * actorName/targetName are display names supplied by the UI.
 */
function eventExplanation(event, {me, actorName, targetName, ruleSet} = {}) {
  if (!event) return null;
  const actor = actorName || (event.seat === me ? "You" : "A player");
  const you = event.seat === me;
  const again = you ? "you play again" : actor + " plays again";
  const taken = event.takenCount ?? event.count ?? 0;
  const eroded = event.erodedCount
    ? " Final Duel burned the visible top card first." : "";
  switch (event.type) {
    case "blind-fail":
      return {id:"blind-fail",text:actor + " flipped a blind card that was not legal and collected " + countLabel(taken, "card") +
        " (pile and flipped card)." + eroded};
    case "take":
      return {id:"take",text:actor + " collected " + countLabel(taken, "card") +
        " from the pile. Any number can follow." + eroded};
    case "followup":
      return {id:"snap",text:"SNAP: " + actor + " added the matching " +
        (event.rank ? event.rank : "card") + " just drawn. " +
        (ruleSet === "under-five" && event.rank === 5
          ? "5 DOWN stays active: the next number must be 1–5."
          : "The next number must now be " + event.rank + " or higher.") +
        " The turn does not change."};
    case "slam":
      return {id:"slam",text:"SLAM: " + actor + " completed four matching cards, burned " +
        countLabel(event.burnedCount ?? taken, "card") + " out of the round, and " + again + "."};
    case "counter-dump":
      return {id:"counter-dump",text:"Counter DUMP: " + actor + " returned " +
        countLabel(taken, "card") + " to " + (targetName || "the attacker") + ", and " + again + "."};
    case "counter-pass":
      return {id:"counter-pass",text:actor + " kept the DUMP cards, so the attacker plays again."};
    case "play":
      if (event.action === "dump" || event.reason === "dump")
        return {id:"dump",text:"DUMP: " + actor + " sent the pile to " + (targetName || "an opponent") +
          ", who collected " + countLabel(taken, "card") + ". " +
          (you ? "You play again" : actor + " plays again") + " unless it comes back." + eroded};
      if (event.burned && event.reason === "four")
        return {id:"four",text:"Four matching cards: the pile (" +
          countLabel(event.burnedCount ?? 0, "card") + ") burned out of the round, and " + again + "."};
      if (event.action === "burn" || event.burned)
        return {id:"burn",text:"BURN: " + actor + " burned the pile (" +
          countLabel(event.burnedCount ?? 0, "card") + ") out of the round, and " + again + "."};
      if (ruleSet === "under-five" && event.rank === 5)
        return {id:"five-down",text:"5 DOWN: " + actor + " played a 5, so the next number must be 1–5. " +
          "Special cards still work, and another 5 keeps 5 DOWN active."};
      if (event.action === "reset")
        return {id:"reset",text:"RESET: " + actor + " cleared the restriction. Any number can follow."};
      if (event.action === "ghost")
        return {id:"ghost",text:"GHOST: " + actor + " played through without changing the current restriction."};
      if (event.action === "skip")
        return {id:"skip",text:"SKIP: " + actor + " skipped " +
          countLabel(event.skippedSeats?.length || event.count || 1, "player") + "."};
      if (event.action === "under")
        return {id:"under",text:"UNDER: " + actor + " set the next number to 1–4. Special cards still work."};
      return null;
    default:
      return null;
  }
}

function roundOutcome(game,me){
  if(game.phase!=="over")return null;
  const index=game.finishedOrder.indexOf(me);
  if(game.loser===me)return {kind:"loss",title:"You're the PILEHEAD!",description:"The pile got you this time. A fresh round is another chance."};
  if(index===0)return {kind:"first",title:"First out!",description:"You emptied all your cards before everyone else."};
  if(index>0)return {kind:"escaped",title:"You escaped the pile!",description:"You finished in place "+(index+1)+". The last player is the PILEHEAD."};
  return {kind:"neutral",title:"Round complete!",description:"Here is how everyone finished."};
}
/** Concise always-on guidance. Only server/engine-provided legality is used. */
function actionHint(game,{active,stage,selectedCount,canPlay,busy}){
  if(busy)return "Updating the table…";
  if(!active)return game.followup.length||game.slam.length?"A special move is available.":"";
  if(selectedCount&&!canPlay)return "Choose a legal group or clear your selection.";
  if(stage==="down")return "Flip a blind card on the table.";
  if(!game.legal.some(m=>m.type==="play")&&game.legal.some(m=>m.type==="take"))return "No legal card. Take the pile.";
  if(stage==="up")return "Choose a face-up card.";
  if(stage==="out")return "You have no cards left.";
  if(game.limit?.type==="under")return game.ruleSet==="under-five"?"5 DOWN: play 1–5 or a special card.":"Play 1–4 or a special card.";
  if(game.limit?.type==="min")return "Play "+game.limit.value+" or higher, or a special card.";
  return "Choose a playable card.";
}
// Compact feedback for the existing status strip, including when learning
// tips are disabled. Keep the engine as the sole source of legal move groups.
function selectionStatus(game,{active,busy,needsTarget,canPlay,selectedCards=[]}){
  if(game.phase!=="play")return null;
  if(busy)return "Updating the table…";
  if(needsTarget||game.pendingCounter||game.pendingDump||!active||!selectedCards.length)return null;
  const count=selectedCards.length;
  if(canPlay)return countLabel(count,"card")+" selected · Tap Play cards.";
  const card=selectedCards[0];
  const take=game.legal?.some(m=>m.type==="take")?" or take the pile":"";
  if(card.kind==="number"&&game.limit?.type==="under"&&card.rank>(game.ruleSet==="under-five"?5:4))
    return card.rank+" is too high · Play 1–"+(game.ruleSet==="under-five"?5:4)+", a special card"+take+".";
  if(card.kind==="number"&&game.limit?.type==="min"&&card.rank<game.limit.value)
    return (isFiveDown(game,card)?"5 DOWN counts as a 5: too low":card.rank+" is too low")+" · Play "+game.limit.value+"+, a special card"+take+".";
  return "Cannot play this selection · Choose another card"+take+".";
}
// A pending DUMP decision is not an ordinary turn. Match the heading
// to the actual recipient/chooser, even if game.turn points at that seat.
function turnTitle(game,{me,active,needsTarget,nameForSeat}){
  if(game.pendingCounter)return game.pendingCounter.seat===me?"Counter DUMP?":nameForSeat(game.pendingCounter.seat)+" is deciding.";
  if(game.pendingDump)return game.pendingDump.seat===me?"Choose a DUMP target.":nameForSeat(game.pendingDump.seat)+" is choosing.";
  if(needsTarget)return "Choose a DUMP target.";
  if(game.phase==="play"&&game.players?.[me]?.out)return "You're out! Finishing the round.";
  return active?"Your move.":nameForSeat(game.turn)+" is playing.";
}
module.exports={coachTip,roundOutcome,actionHint,eventExplanation,illegalSelectionText,selectionStatus,turnTitle,plural,countLabel,restrictionText};
