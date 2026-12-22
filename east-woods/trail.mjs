import {points,stops,navigable,step,mountedFootprint,planRoute,distance} from './trail-layout.mjs';
import {eastWoodsSeam,villagePath} from './save-seam.mjs';
import {createLedger,racePrize,stakeList} from './trail-ledger.mjs?v=wild1';
import {wildKinds,createWildPacing} from './wild-encounters.mjs';
import {woodlandScene} from './woodland-scene.mjs?v=flicker-combat1';
import {startRun,changeGait,tickRun,zone,sample,finishLine} from './lantern-run.mjs';
import {duel,foes,answer,tickDuel,isWoodlandRematch} from './woodland-duel.mjs?v=flicker-combat1';
import {westScene,westBattle} from '../west-forest/west-music.mjs?v=roam1';

const $=id=>document.getElementById(id);
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
const profiles=window.WillowmereProfiles,travel=window.WillowmereWoodlandTravel;
const inventory=window.WillowmereInventory,trained=s=>window.WillowmereHerdState.progress(s).trained;
const owner=profiles.saveKey();
const wildKey=owner+'-east-woods-roaming-v1';
const roaming=createWildPacing({read:()=>JSON.parse(sessionStorage.getItem(wildKey)||'null'),write:v=>sessionStorage.setItem(wildKey,JSON.stringify(v))});
let wild=null;
const seam=eastWoodsSeam({profiles,ss:sessionStorage,ls:localStorage,trainedRule:trained});
const ledger=createLedger({owner,read:seam.readForUpdate,commit:seam.commit,inventory,trained});
const sheet=$('sheet'),content=$('sheet-content'),view=$('woods');
const hero={...seam.load(),moving:false,stride:0};
const axes={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
const held=new Set();
let scene,goal=[],destination='',near='',gait='trot',breath=1,nextSave=0,last=0;
let state=seam.readForUpdate(),mode=travel.lightMode(owner),canRide=trained(state);
let active=true,run=null,battle=null,ticket=null,finished=false,paused=false;
let untimed=matchMedia('(prefers-reduced-motion: reduce)').matches;
const stick=window.WillowmereIndoorJoystick.attach($('stick'),(x,y)=>{if(x||y)cancelWalk();});
function cancelWalk(){goal=[];destination='';}
function stop(){
  held.clear();stick.reset();cancelWalk();hero.moving=false;gait='trot';
}
function remember(){
  return active&&!run&&!battle&&seam.remember(hero);
}
function depart(){
  active=false;stop();ledger.cancel();location.replace(villagePath);
}
function refresh(){
  state=seam.readForUpdate();
  if(!state){depart();return false;}
  canRide=trained(state);
  if(!canRide){hero.mounted=false;gait='trot';}
  return true;
}
let cueUntil=0;
function cue(msg,ms=3800){text('trail-cue',msg);cueUntil=performance.now()+ms;}
function create(tag,body,cls){
  const node=document.createElement(tag);node.textContent=body;
  if(cls)node.className=cls;
  return node;
}
function add(tag,body,cls){
  const node=create(tag,body,cls);content.append(node);return node;
}
function button(label,id,fn,cls='brass'){
  const b=create('button',label,cls);
  b.type='button';b.dataset.act=id;
  b.onclick=()=>{if(active&&b.isConnected&&sheet.open&&!finished)fn();};
  content.append(b);
  return b;
}
function close(){if(sheet.open)sheet.close();last=performance.now();}
function intro(title,art,tag='East Woods'){
  if(!run&&!battle)stop();else{held.clear();stick.reset();}
  content.replaceChildren();
  add('div',tag,'eyebrow');add('h2',title).id='heading';
  if(art)content.append(scene.portrait(art));
}
function show(){
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;sheet.querySelector('button')?.focus({preventScroll:true});
}
function notice(title,message){
  intro(title);add('p',message);button('Back to the trail','close',close);show();
}
function safety(){
  if(!refresh())return;
  notice('The trail changed','Nothing was taken. Check your bag before trying again.');
}
const isWild=kind=>wildKinds.includes(kind);
const atStop=()=>stops.find(s=>distance(hero,points[s.at])<(s.at==='gate'?58:63));
const clearance=()=>hero.mounted?mountedFootprint:0;
const walkable=at=>navigable(at,clearance());
const canMove=()=>active&&!run&&!battle&&!sheet.open&&!finished&&!!scene;
function follow(to){
  if(!canMove())return;
  const path=planRoute(hero,to,clearance());
  if(!path){cue('Reach the centre of the trail, then try Paths again.');return;}
  held.clear();stick.reset();goal=path;
  destination=stops.find(s=>s.at===to)?.name||'';
  if(destination)cue('Following the path to '+destination+'.',18000);
  else cue('');
}
function showMap(){
  if(!canMove())return;
  intro('Follow a path',null,'East Woods');
  content.append(scene.chart(hero));
  add('p','You’re the blue dot. Pick a stop or steer to take over.','small');
  const list=add('div','');list.id='destinations';
  stops.forEach((s,i)=>{
    const b=button('',s.at,()=>{close();follow(s.at);},'');
    b.append(create('b',String(i+1)),create('span',s.name));
    list.append(b);
  });
  button('Keep exploring','close',close,'secondary');show();
}
function returnHome(){
  if(!canMove()||atStop()?.at!=='gate')return;
  stop();
  if(!seam.returnToVillage(hero)){cue('Could not save your place. Try again.');return;}
  depart();
}
function mount(){
  if(!canMove()||!refresh()||!canRide)return;
  if(!hero.mounted&&!navigable(hero,mountedFootprint)){
    cue('Move onto the middle of the trail to mount Bracken.');return;
  }
  stop();hero.mounted=!hero.mounted;remember();near='';exploreUI();
}
function exploreUI(){
  if(!active)return;
  $('explore').hidden=false;
  const stop=goal.length?null:atStop(),id=stop?.at||'';
  const actions={gate:'Return to village',cross:'Talk to hare',mossback:'Track Mossback',fenlight:'Watch Fenlight',sentry:'Search garden'};
  const rematch=isWoodlandRematch(state,id);
  $('watch-door').hidden=id!=='sentry';$('pool-look').hidden=id!=='fenlight';
  $('action').hidden=!actions[id];text('action',rematch?'Spar with '+foes[id].name+' again':actions[id]||'');
  if(id!==near){
    near=id;
    if(stop)cue(rematch?'The path is clear. You can spar again.':stop.at==='gate'?'Follow the trail east to the white hare.':stop.clue);
    else if(!goal.length)cue('');
  }
  text('place',stop?.name||destination||(hero.mounted?'Bridle trails':'Forest path'));
  $('mount').hidden=!canRide;text('mount',hero.mounted?'Dismount':'Mount Bracken');
  $('gait').hidden=!hero.mounted;
  text('gait',gait==='trot'?'Canter':'Ease to trot');
  $('gait').disabled=gait==='trot'&&breath<.2;
  $('breath').hidden=!hero.mounted;
  $('breath').querySelector('progress').value=breath;
  text('motion',hero.mounted?'RIDE':'WALK');
  if(cueUntil&&performance.now()>cueUntil){text('trail-cue','');cueUntil=0;}
}
function move(dt,now){
  let dx=stick.x,dy=stick.y;
  for(const key of held){dx+=axes[key][0];dy+=axes[key][1];}
  const queued=goal[0];
  if(queued){dx=queued.x-hero.x;dy=queued.y-hero.y;}
  const len=Math.hypot(dx,dy);
  hero.moving=false;
  if(len>.01){
    const speed=travel.pace(state,hero.mounted)*(gait==='canter'?1.34:1);
    // Exact endpoints, including the final few fractions of a world unit.
    const delta=queued?Math.min(dt,len/speed):dt;
    const p=step(hero,queued?dx/len:dx,queued?dy/len:dy,delta,speed,clearance());
    const moved=distance(p,hero);hero.moving=moved>.02;hero.stride+=moved;
    // Side-view riding pose: face the direction of the turn, not left
    // every time the trail becomes steeper than 45 degrees.
    if(hero.mounted){
      if(Math.abs(dx)>.01)hero.face=dx<0?'left':'right';
    }else hero.face=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
    const before={x:hero.x,y:hero.y};
    Object.assign(hero,p);
    const surprise=roaming.advance(before,p);
    if(surprise&&refresh()){
      remember();wild=surprise;wildEncounter();return;
    }
    if(queued&&moved<.005&&dt>.001&&len>1){
      cancelWalk();cue('A bend blocks the path. Try Paths to go around.');
    }
    if(!queued&&hero.moving&&near==='gate')cue('');
    if(hero.moving&&now>=nextSave){remember();nextSave=now+2300;}
  }
  if(queued&&distance(hero,queued)<.02){
    Object.assign(hero,{x:queued.x,y:queued.y});goal.shift();
    if(!goal.length){destination='';near='';remember();}
  }
  if(hero.moving&&gait==='canter'){
    breath=Math.max(0,breath-dt/4.4);if(!breath)gait='trot';
  }else breath=Math.min(1,breath+dt/3.3);
  exploreUI();
}
async function garden(){
  if(!canMove()||atStop()?.at!=='sentry'||!refresh())return;
  stop();
  if(stakeList(state,inventory).length){
    notice('Old Watch','Your pack already has food. Leave the last roots for the next rider.');return;
  }
  finished=true;
  const taken=await ledger.gather().catch(()=>false);
  finished=false;
  if(!refresh())return;
  notice('Old Watch',taken?'You pull up a crooked carrot. One garden vegetable goes in your pack. The hare will race you now.':
    'No spare roots here. Find food on the village riverbank.');
}
function hare(){
  if(!active||finished||run||battle||!refresh()||atStop()?.at!=='cross')return;
  intro('The Lanternhare','cross','The Lantern Run');
  if(!hero.mounted){
    add('p','“On two feet? I’d be home before you got round the bend. Bring me four.”');
    if(canRide)button('Mount Bracken','mount',()=>{close();mount();if(hero.mounted)hare();});
    else{
      add('p','At West Stable, bring all three horses home. Help the farrier fit Ripple’s shoe, then shoe Bracken and learn to ride.','small');
      button('Follow the village trail','home',()=>{close();follow('gate');});
    }
  }else{
    const offer=ledger.preview(true);
    if(offer.ok){
      add('p','“Two bridges. First back to this tree wins. I can smell your supper.”');
      add('p','Win: '+racePrize.gold+' gold + '+racePrize.xp+' XP. Lose: one random provision.','stake');
      add('p','At stake: '+offer.list.map(x=>x.label.toLowerCase()+' × '+x.qty).join(', ')+'. Your sword and gear are safe.','small');
      add('p','Bracken steers. Tap Canter on gold trails and Trot on blue bridges.');
      button('Accept and race','accept',()=>beginRun(offer));
    }else if(offer.why==='empty'){
      add('p','“What am I to nibble if I win? No food, no race!”');
      add('p','Look in the old garden by the watchtower.','small');
      button('Follow path to Old Watch','watch',()=>{close();follow('sentry');});
    }else add('p','Check your saddle and your pack before the race.');
  }
  button('Not now','close',close,'secondary');show();
}
function beginRun(offer){
  if(run||battle||!hero.mounted||atStop()?.at!=='cross'||!refresh())return;
  ticket=ledger.accept(offer,hero.mounted);
  if(!ticket){safety();return;}
  close();stop();Object.assign(hero,points.cross,{face:'right'});remember();
  run=startRun(travel.pace(state,true));paused=false;
  $('explore').hidden=true;$('race').hidden=false;
  westBattle('west-tackling');raceUI();
}
function raceUI(){
  const target=zone(run.horse);
  $('race').dataset.zone=target.gait;
  $('us').value=run.horse/finishLine;$('them').value=run.hare/finishLine;
  $('count').hidden=run.countdown<=0;text('count',String(Math.ceil(run.countdown)));
  text('command',target.name+' · '+(target.gait==='canter'?'Canter':'Trot'));
  for(const id of ['canter','trot']){
    const pressed=String(id===run.gait);
    if($(id).getAttribute('aria-pressed')!==pressed)$(id).setAttribute('aria-pressed',pressed);
  }
  $('wind').value=run.breath;
  $('canter').disabled=run.breath<.2&&run.gait!=='canter';
}
function ride(dt){
  const prev=run.horse;
  tickRun(run,dt);
  const pos=sample(run.horse,10);
  Object.assign(hero,pos);
  hero.stride+=run.horse-prev;hero.moving=prev<run.horse;
  raceUI();
  if(run.outcome)resolve(run.outcome);
}
function inspectPool(){
  if(!canMove()||atStop()?.at!=='fenlight'||!refresh())return;
  const calmed=state.story?.eastWoods?.fenlightCalmed||isWoodlandRematch(state,'fenlight');
  notice('The Lily Pool',calmed?'Fenlight leaves you in peace, but the ring of reeds will not open. Stone steps disappear beneath the lilies. What is it waiting for?':'The strange light moves between you and the water. It will not let you pass.');
}
function inspectWatch(){
  if(!canMove()||atStop()?.at!=='sentry')return;
  notice('The Old Watch','The heavy door is barred from within. A lamp still burns in the upper window. Who lit it?');
}
function wildEncounter(){
  if(!active||finished||run||battle||!isWild(wild))return;
  const kind=wild,foe=foes[kind];
  intro(foe.name,kind,'A creature blocks the trail');
  add('p',foe.approach);
  add('p',hero.mounted?'Bracken stamps and tosses his head. Dismount to face it.':foe.defend+' first, then counter. Three hits to drive it off.','small');
  button(hero.mounted?'Dismount and fight':'Stand and fight','fight-wild',()=>{
    close();
    if(hero.mounted){hero.mounted=false;remember();}
    beginDuel(kind);
  });
  button(hero.mounted?'Ride away':'Back away','retreat-wild',()=>{wild=null;close();cue('The creature disappears into the trees.');},'secondary');
  show();
}
function track(kind){
  if(!active||finished||run||battle||atStop()?.at!==kind||!refresh())return;
  const foe=foes[kind];intro(foe.name,kind,kind==='mossback'?'Fern Hollow':'Lily Pool');
  const rematch=isWoodlandRematch(state,kind);
  add('p',rematch?foe.rematch:foe.approach);
  if(hero.mounted){
    add('p','Leave Bracken out of the fight.','small');
    button('Dismount','dismount',()=>{close();mount();track(kind);});
  }else{
    add('p',foe.defend+' first. Land three hits before three mistakes. Retreat anytime.','small');
    button((rematch?'Spar with ':'Fight ')+foe.name,'fight',()=>beginDuel(kind));
  }
  button('Walk away','close',close,'secondary');show();
}
function beginDuel(kind){
  if(hero.mounted||battle||run||(isWild(kind)?wild!==kind:atStop()?.at!==kind)||!refresh())return;
  ticket=ledger.challenge(kind,hero.mounted);
  if(!ticket){safety();return;}
  close();stop();
  hero.face=kind==='mossback'?'right':'left';remember();
  battle=duel(kind,window.WillowmereLegacyEncounters.defenseQuestion,untimed);
  paused=false;$('explore').hidden=true;$('fight').hidden=false;
  westBattle(kind==='mossback'||kind==='thornboar'||kind==='briarhart'?'west-roam-root':'west-roam-light');
  text('enemy',foes[kind].name);$('answers').replaceChildren();fightUI();
}
function fightUI(){
  const b=battle;
  text('score','Hits '+b.hits+'/3 · Misses '+b.misses+'/3');
  text('charge',b.feedback||b.cue);
  text('verb',b.action+':');text('question',b.exercise.question);
  $('fight').dataset.resolved=b.correct===null?'':b.correct?'right':'wrong';
  $('clock').value=b.remaining/b.limit;$('clock').hidden=b.untimed;
  text('timing',b.untimed?'Use timer':'Untimed');
  if($('answers').firstChild?.dataset.beat!==String(b.beat)){
    const beat=b.beat;
    $('answers').replaceChildren(...b.choices.map(value=>{
      const btn=create('button',String(value));btn.dataset.beat=String(beat);
      btn.onclick=()=>{
        if(battle===b&&!finished&&!paused&&answer(b,value,beat)){
          if(!b.correct)btn.dataset.wrong='';
          fightUI();
        }
      };
      return btn;
    }));
  }
  for(const btn of $('answers').children){
    btn.disabled=!!b.flash;
    if(b.flash&&Number(btn.textContent)===b.exercise.answer)btn.dataset.right='';
  }
}
function clearChallenge(){
  const raced=!!run;
  ledger.cancel();run=null;battle=null;ticket=null;wild=null;paused=false;finished=false;
  stop();
  if(raced)Object.assign(hero,points.cross,{face:'right'});
  breath=1;near='';$('race').hidden=true;$('fight').hidden=true;
  westBattle();remember();exploreUI();
}
function pause(){
  if(paused||finished||(!run&&!battle))return;
  paused=true;
  const raced=!!run;
  intro(raced?'Race paused':'Fight paused');
  add('p',raced?'You can leave without giving up a provision.':'The same question will be waiting.');
  button('Resume','resume',()=>{close();paused=false;last=performance.now();});
  button(raced?'Leave race':'Retreat','cancel',()=>{close();clearChallenge();cue('Back on the trail. Nothing taken.');},'secondary');
  show();
}
async function resolve(outcome){
  if(finished||!ticket)return;
  finished=true;
  const kind=ticket.kind,raced=kind==='race',won=outcome==='won';
  const result=!raced&&!won?{ok:true}:await ledger.finish(ticket,outcome,hero.mounted).catch(()=>({ok:false}));
  if(!active)return;
  clearChallenge();
  if(!refresh())return;
  if(!result.ok){safety();return;}
  near='';exploreUI();
  const receipt=result.receipt;
  if(raced){
    intro(won?'You beat the hare!':'The hare wins','cross','The Lantern Run');
    add('p',won?'“You slowed down for the stones. Clever.” The hare drops a little purse by your stirrup.':
      receipt.item?'“Fair’s fair.” A white tail vanishes into your saddlebag.':'The hare sniffs your bag and finds nothing it can take.');
    add('p',won?'+'+receipt.gold+' gold · +'+receipt.xp+' XP':receipt.item?'Taken: '+receipt.label+' × 1':'No item taken.','stake');
    button('Talk to the hare','again',hare);
  }else{
    intro(won?'The path is clear':'You fall back',kind,foes[kind].name);
    add('p',foes[kind][outcome]);
    add('p',won?'+'+receipt.xp+' XP'+(receipt.gold?' · +'+receipt.gold+' gold':''):'Nothing lost.','stake');
    if(!won&&!isWild(kind))button('Try again','retry',()=>track(kind));
  }
  button('Back to the trail','close',close,won&&!raced?'brass':'secondary');show();
}
$('action').onclick=()=>{
  if(!canMove()||goal.length)return;
  const id=atStop()?.at;
  if(id==='gate')returnHome();
  else if(id==='cross')hare();
  else if(id==='sentry')garden();
  else if(foes[id])track(id);
};
$('watch-door').onclick=inspectWatch;$('pool-look').onclick=inspectPool;
$('paths').onclick=showMap;$('mount').onclick=mount;
$('gait').onclick=()=>{
  if(canMove()&&hero.mounted&&(gait==='canter'||breath>=.2)){
    gait=gait==='canter'?'trot':'canter';exploreUI();
  }
};
for(const id of ['canter','trot'])$(id).onclick=()=>{
  if(run&&!paused&&!finished){changeGait(run,id);raceUI();}
};
$('pause').onclick=pause;
$('leave').onclick=()=>{if(battle&&!finished&&!paused){clearChallenge();cue('You step away. Nothing lost.');}};
$('timing').onclick=()=>{if(battle&&!finished&&!paused){untimed=!untimed;battle.untimed=untimed;fightUI();}};
sheet.addEventListener('cancel',e=>{if(paused||finished)e.preventDefault();else if(wild&&!battle){wild=null;}});
view.addEventListener('pointerdown',e=>{
  if(!canMove())return;
  const p=scene.at(e.clientX,e.clientY);
  const actor=scene.atCreature(p);
  if(actor){
    if(atStop()?.at!==actor)follow(actor);
    else if(actor==='cross')hare();
    else track(actor);
    return;
  }
  if(walkable(p))follow(p);
  else cue('Stay on the trail, or choose Paths.');
});
addEventListener('keydown',e=>{
  if(!canMove()||!Object.hasOwn(axes,e.key)||e.target===$('stick'))return;
  e.preventDefault();held.add(e.key);cancelWalk();
});
addEventListener('keyup',e=>held.delete(e.key));
function suspend(){
  if(!active)return;
  held.clear();stick.reset();
  if(run||battle)pause();
  else{gait='trot';remember();}
}
addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)suspend();
  else if(active){last=performance.now();refresh();}
});
addEventListener('storage',()=>{
  if(!active||!refresh())return;
  if(run&&!hero.mounted){close();clearChallenge();cue('Bracken needs a rest. Race cancelled.');}
  mode=travel.lightMode(owner);westScene('forest',mode==='moonlit');
});
addEventListener('pagehide',()=>{
  if(!active)return;
  // A new document must make a fresh offer; never settle abandoned timers.
  roaming.persist();remember();active=false;ledger.cancel();
});
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
function frame(now){
  if(!active)return;
  const dt=Math.max(0,Math.min(.07,(now-last)/1000));
  if(!document.hidden&&!sheet.open&&!paused&&!finished){
    if(run)ride(dt);
    else if(battle){
      tickDuel(battle,dt);fightUI();
      if(battle.outcome)resolve(battle.outcome);
    }else move(dt,now);
    scene.draw(hero,now,{run,battle,mode,goal});
  }
  last=now;requestAnimationFrame(frame);
}
async function enter(){
  if(!hero.fromVillage||!state){depart();return;}
  scene=await woodlandScene(view);
  if(!active||!refresh())return;
  westScene('forest',mode==='moonlit');
  $('loading').hidden=true;exploreUI();
  last=performance.now();requestAnimationFrame(frame);
}
enter().catch(()=>text('load-text','The woods did not load. Refresh or return to the village.'));
