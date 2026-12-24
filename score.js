'use strict';
const ANSWER_SECONDS=10, FAST_GATE=2;

// About four runs of coins per question, with time to cross between lanes.
const coinGroup=count=>Math.max(5,Math.ceil(count/4));
function coinTime(i,count){
  const interval=Math.max(.15,Math.min(.30,5.8/count));
  const changes=Math.floor(i/coinGroup(count));
  return .95+(i-changes)*interval+changes*.55;
}

// Each completed card contributes 1/deckSize to the final score. Keep fractional
// values until display so an identical performance always gives the same result.
function gradeRound(r){
  const accuracy=r.ok ? 60/(1+r.wrong) : 0;
  const collection=r.slots ? 15*Math.min(1,coinTime(r.slots-1,r.slots)/r.collectSeconds) : 0;
  const speed=r.ok ? (r.slots?25:40)*FAST_GATE/Math.max(FAST_GATE,r.answerSeconds) : 0;
  const mistakes=4*r.wrong, retries=2*r.retries, timeout=r.timeout?6:0;
  const subtotal=accuracy+collection+speed-mistakes-retries-timeout;
  const floor=Math.max(0,5-subtotal);
  return {accuracy,collection,speed,mistakes,retries,timeout,floor,total:Math.max(5,subtotal)};
}
function scoreSummary(results,deckSize){
  const summary={accuracy:0,collection:0,speed:0,mistakes:0,retries:0,timeout:0,floor:0,total:0};
  for(const r of results){
    const grade=gradeRound(r);
    for(const k of Object.keys(summary))summary[k]+=grade[k]/deckSize;
  }
  return summary;
}
