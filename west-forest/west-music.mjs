import { westScores } from './west-score.mjs?v=roam1';

const muteKey='willowmere-overworld-music-enabled-v1';
const volumeKey='willowmere-west-music-volume-v1';
const engine=window.WillowmereBattleMusic;
let volume=1, exploration='west-hayloft', encounter='';
function readVolume() {
  try {
    const raw=localStorage.getItem(volumeKey);
    const n=raw===null?1:Number(raw);
    return Number.isFinite(n)?Math.max(0,Math.min(1,n)):1;
  } catch { return 1; }
}
volume=readVolume();
engine?.registerScores(westScores.map(score=>({...score,level:()=>volume})));
export function westScene(scene,moonlit) {
  exploration=scene==='forest'?(moonlit?'west-thicket-moon':'west-thicket'):'west-hayloft';
  engine?.scene(encounter||exploration);
  reflect();
}
export function westBattle(id='') {
  encounter=id;
  engine?.scene(encounter||exploration);
  reflect();
}
function reflect() {
  const state=engine?.status();
  const enabled=state?.enabled??false,ready=enabled&&state.unlocked;
  for(const btn of document.querySelectorAll('#music-toggle,[data-west-mute]')) {
    btn.textContent=!enabled?'♫ Off':ready?'♫ On':'♫ Play';
    btn.setAttribute('aria-label',!enabled?'Turn music on':ready?'Mute music':'Play music');
    btn.setAttribute('aria-pressed',String(ready));
  }
  for(const control of document.querySelectorAll('[data-west-volume]')) {
    control.value=String(Math.round(volume*100));
    const out=control.closest('label').querySelector('output');
    if(out)out.textContent=control.value+'%';
  }
}
export function westSoundSettings() {
  return '<div class="west-audio"><label>Music volume <output>'+Math.round(volume*100)+'%</output><input data-west-volume type="range" min="0" max="100" step="5" value="'+Math.round(volume*100)+'"></label><button type="button" data-west-mute aria-label="Mute music">♫</button></div>';
}
document.addEventListener('click',event=>{
  if(!event.target.closest?.('#music-toggle,[data-west-mute]'))return;
  const state=engine?.status();
  if(state){engine.setEnabled(!(state.enabled&&state.unlocked));engine.resume().then(reflect);}
  reflect();
});
document.addEventListener('input',event=>{
  if(!event.target.matches?.('[data-west-volume]'))return;
  volume=Number(event.target.value)/100;
  try {localStorage.setItem(volumeKey,String(volume));} catch {}
  engine?.refreshLevel();
  reflect();
});
window.addEventListener('storage',event=>{
  if(event.key===muteKey){engine?.sync();reflect();}
  if(event.key===volumeKey){volume=readVolume();engine?.refreshLevel();reflect();}
});
document.addEventListener('visibilitychange',reflect);
export const refreshWestSound=reflect;
