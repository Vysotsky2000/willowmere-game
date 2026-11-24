/* Local story responses. Typed text is classified and discarded, never echoed. */
(function(root){
 'use strict';
 const limit=120;
 const prompts=Object.freeze(['Are you really Moth?','Where are the shadows?','Is Alden safe?']);
 function answer(input,shades=0){
  const message=String(input??'').slice(0,limit).trim().toLowerCase().replace(/[’‘]/g,"'");
  if(!message)return null;
  const last=(shades&7)===7;
  if(/\b(?:alden|healer|barricade|boards|door)\b/.test(message))
   return '“He is behind the boards. I can hear his heart.” Moth’s own voice adds, very softly, “Please hurry.”';
  if(/\b(?:shadow\w*|sisters?|bed|table|corner|where|clue|hint)\b/.test(message)){
   if(last)return '“You put the others out. Look at my shadow, little hero. It is the only one still standing.”';
   const hiding=[[1,'beneath the sickbed'],[2,'under the treatment table'],[4,'in the dark corner']].filter(([bit])=>!(shades&bit)).map(([,spot])=>spot);
   const spots=hiding.length===1?hiding[0]:hiding.slice(0,-1).join(', ')+' and '+hiding.at(-1);
   return '“Listen '+spots+'. The quietest one is the one you should be afraid of.”';
  }
  if(/\b(?:moth|cat|name|who|really|possess\w*|real)\b/.test(message))
   return '“I know his name. That is not the same as being him.” His tail curls protectively around his paws.';
  if(/\b(?:help|save|free|fight|hurt|rescue|afraid|scared|okay)\b/.test(message))
   return last?'For just a breath, the cat’s own voice slips through. “Please. It’s the shadow you have to fight. Not me.”':'A tiny, ordinary mew interrupts the voice. Then it returns: “Find the others first. Then come back for me.”';
  if(/\b(?:dark|night|sun|dawn|morning|light|lantern)\b/.test(message))
   return '“I remember windows being warm.” For a moment the words sound like Moth’s. Then the shadow says, “That was a long time ago.”';
  if(/\b(?:hello|hi|hey|friend|goodbye|bye|purr|pet|milk|food)\b/.test(message))
   return 'He gives one small, ordinary chirrup. A second voice, much lower, says “Hello” a heartbeat late.';
  return 'Moth blinks. The shadow behind him doesn’t. “Ask me about Alden, the shadows, or who is speaking.”';
 }
 const api=Object.freeze({limit,prompts,answer});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereMothDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this);
