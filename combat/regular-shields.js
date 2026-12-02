/* Ordinary encounters borrow the Bellwraith's math block. This file only
 * decides when that existing defense may replace an already incoming hit. */
(function(root,factory){
  const inventory=root.WillowmereInventory||(typeof module==='object'&&module.exports?require('../assets/willowmere-inventory.js'):null);
  const api=factory(root,inventory);
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.WillowmereShields=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root,inventory){
  'use strict';
  const families=new Set(['slime','rat','beetle','crow','hound','veilmoth','briar-revenant']);
  const regular=b=>!!b&&((b.source==='roam'&&families.has(b.id))||
    (b.source==='garden'&&['briar-husk','seedglass-spider'].includes(b.id)));
  const equipped=s=>!!inventory?.hasEquippedShield?.(s);
  const magic = b => ['veilmoth','cottage-wisp','ink-wraith'].includes(b?.id);
  function eligible(b,s){
    return regular(b)&&!s?.testKit&&Number(s?.roamWins)>0&&equipped(s);
  }
  function choose(b,s,random=Math.random){
    if(typeof b.regularShieldSelected!=='boolean')b.regularShieldSelected=eligible(b,s)&&random()<.5;
    return b.regularShieldSelected;
  }
  function take(b,s){
    if(!b?.regularShieldSelected||b.regularShieldUsed||!eligible(b,s))return false;
    b.regularShieldUsed=true;
    return true;
  }

  // Unlock on the answer's gesture, then play at the painted point of contact.
  // A short low wooden knock and a quieter iron rattle need no audio download.
  let audio=null,armed=false;
  function unlock(){
    try{
      const Engine=root.AudioContext||root.webkitAudioContext;
      if(!Engine)return;
      if(!audio)audio=new Engine();
      if(audio.state==='suspended')audio.resume()?.catch(()=>{});
    }catch{}
  }
  function armSound(){
    if(armed||!root.document?.addEventListener)return;
    armed=true;
    root.document.addEventListener('pointerdown',unlock,{passive:true});
    root.document.addEventListener('keydown',unlock);
  }
  function impact(){
    if(!audio||audio.state!=='running'||root.document?.hidden)return;
    try{
      const t=audio.currentTime,body=audio.createOscillator(),gain=audio.createGain();
      body.type='triangle';body.frequency.setValueAtTime(155,t);body.frequency.exponentialRampToValueAtTime(63,t+.12);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.21,t+.004);gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
      body.connect(gain);gain.connect(audio.destination);body.start(t);body.stop(t+.23);
      const ring=audio.createOscillator(),rim=audio.createGain();
      ring.type='sine';ring.frequency.setValueAtTime(730,t);ring.frequency.exponentialRampToValueAtTime(410,t+.10);
      rim.gain.setValueAtTime(.045,t);rim.gain.exponentialRampToValueAtTime(.0001,t+.16);
      ring.connect(rim);rim.connect(audio.destination);ring.start(t);ring.stop(t+.17);
      body.onended=()=>{body.disconnect();gain.disconnect();};
      ring.onended=()=>{ring.disconnect();rim.disconnect();};
    }catch{}
  }
  return Object.freeze({regular,magic,equipped,eligible,choose,take,armSound,impact});
});
