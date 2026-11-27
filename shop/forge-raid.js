/* Shared progression for the shop and its combat route. Absence of the new
   field is a valid pre-raid save; old repair and ledger flags stay independent. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WornShieldRaid=api;
})(globalThis,function(){
 'use strict';
 function phase(s){
  if(s.story?.forgeRescue==='free')return 'free';
  if(s.story?.forgeRescue==='ropes')return 'ropes';
  // Completed older saves already earned the Bellkeeper handoff.
  if(s.story?.outfitterQuestComplete||s.story?.cottageComplete)return 'free';
  return s.story?.libraryQuestComplete||s.story?.outfitterQuest||s.testKit?'raid':'quiet';
 }
 function transition(s,from,to){
  if(phase(s)!==from||!(from==='raid'&&to==='ropes'||from==='ropes'&&to==='free'))return false;
  (s.story||={}).forgeRescue=to;
  return true;
 }
 function line(s,id,worn){
  if(id==='torren')return 'Help! By the forge!';
  if(id==='bristle')return s.shopOwned?.['duke-needle']||s.story?.tavernRatScoutsDefeated&&s.story?.tavernRatsCleared?'You beat the Rat King? So what?':'Try lifting this, hero!';
  return worn==='legacy-weapon-0'?'That twig’s your sword?':'You’re next, little hero.';
 }
 const facts=[[43,8],[62,7],[81,6],[54,9],[72,5],[36,8],[91,4],[53,7],[65,3],[47,5],[84,6],[32,9]];
 function shuffle(items,random){
  const copy=items.slice();
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
 }
 function deck(random=Math.random){
  const crosses=shuffle(facts.filter(([a,b])=>a%10<b),random);
  const easy=shuffle(facts.filter(([a,b])=>a%10>=b),random);
  crosses.splice(random()<.4?2:3,0,easy[0]);crosses.splice(8,0,easy[1]);
  return crosses.map(([a,b])=>{
   const answer=a-b;
   return {a,b,answer,choices:shuffle([answer,answer+10,answer+(a%2===0?-1:1)],random)};
  });
 }
 function clang(kind){
  window.WillowmereBattleMusic?.effect((ctx,out)=>{
   const pitch=kind==='shield'?116:kind==='rack'?169:241;
   const t=ctx.currentTime;
   for(const [delay,volume] of [[0,1],[.095,.32],[.19,.14]])for(const [ratio,gain] of [[1,.17],[2.71,.075],[4.17,.048],[6.84,.025]]){
    const note=ctx.createOscillator(),amp=ctx.createGain(),at=t+delay;
    note.type='triangle';note.frequency.value=pitch*ratio;
    amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(gain*volume,at+.004);
    amp.gain.exponentialRampToValueAtTime(.0001,at+.65/Math.sqrt(ratio));
    note.connect(amp);amp.connect(out);note.start(at);note.stop(at+.7);
   }
  });
 }
 return {phase,transition,line,deck,clang};
});
