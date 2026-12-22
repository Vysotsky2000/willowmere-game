import {district,lightStreet,lamps} from './quay.js?v=quay1';
import {journal,rooms,eligible,king,apply,allowed} from './journal.js?v=quay1';
import {sites,surface,hint} from './floor.js?v=quay1';
import {walkers} from '../under-river/walk.js?v=keeps1';
import {controls,layout} from './controls.js?v=quay1';
import {loadRoom,painter} from './paint.js?v=quay1';
import {upstream} from './bank.js?v=quay1';
import {below} from './mine.js?v=quay1';
import {depths} from './echo.js?v=quay1';
import {pool,swim,throwAt,landing,wet} from './eels.js?v=keeps1';
import {direct,mixer} from './cues.js?v=quay1';

const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
  a:'left',d:'right',w:'up',s:'down'};
const previousRoom=room=>Object.keys(rooms)[Object.keys(rooms).indexOf(room)-1];

export function mount(host,world){
  const {exit,alive,visitRats}=world;
  const off=new AbortController(),keys=new Set();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let q=journal(world.read()),mode='load',s,walk,loading=0,stopped=false;
  let frame,last=0,painted=0;
  const ui=controls(host,back,(x,y)=>{if(x||y)manual();});
  const draw=painter(ui.canvas,world.atlas),tone=mixer(world);
  const api={scene:()=>s,show,talk,save,explore,choose,go,resume,visitRats,film,observe,arm,tone,ringReset};
  const cast={...upstream(api),...below(api),...depths(api),...district(api)};
  const floor=()=>({surface:surface(s.id,q,s.crowned)});
  const points=()=>sites(s.id,q,s.crowned);

  function clear(){
    keys.clear();ui.keys.reset();walk?.stop();
  }
  function show(view){
    clear();mode=view.mode;
    s.focus=view.focus;s.pose=view.pose;s.speaker=view.speaker;s.poseAt=s.time;
    if(mode!=='film')s.film=null;
    ui.show(s,view);painted=0;
  }
  function talk(speaker,words,buttons,opts={}){
    const [say,...more]=Array.isArray(words)?words:[words];
    show({mode:'talk',speaker,say,...opts,
      buttons:more.length?[['Next',()=>talk(speaker,more,buttons,opts)]]:buttons});
  }
  function film(id,duration,view,done){
    const action=()=>{
      if(!s?.film)return;
      s.film.paused=!s.film.paused;
      host.querySelector('.ur-buttons button').textContent=s.film.paused?'Continue':'Pause';
    };
    s.film={id,duration,time:0,done};
    show({mode:'film',buttons:[['Pause',action]],...view});
  }
  function sync(){
    if(!alive())return exit();
    const state=world.read();
    if(!eligible(state)||journal(state).version!==q.version)exit();
  }
  function save(type,done,value){
    if(!alive())return exit();
    const current=world.read();
    if(!eligible(current)||journal(current).version!==q.version)return exit();
    const result=apply(current,q.version,{type,to:value,value},window.WillowmereLegacyEncounters.defenseQuestion);
    if(!result)return explore();
    if(journal(current).version===q.version)return done(result);
    if(!world.write(current)){
      const previous=mode;mode='blocked';clear();
      return ui.block('Could not save. Your last step is safe.',[
        ['Try saving again',()=>{
          ui.block('');mode=previous;
          save(type,done,value);
        }],['Leave',exit]
      ]);
    }
    q=s.q=journal(current);walk.update(floor());
    done(result);
  }

  function go(to){
    if(!allowed(q,to))return explore();
    save('go',()=>enter(to),to);
  }
  function resume(){enter(q.room);}
  async function enter(id){
    const ticket=++loading;
    clear();mode='load';s=null;
    ui.block('Following the river…',[['Leave',exit]]);
    let art;
    try{[art]=await Promise.all([loadRoom(id),layout()]);}
    catch{
      if(alive()&&ticket===loading)ui.block('This room could not load. Your place is saved.',
        [['Try again',()=>enter(id)],['Leave',exit]]);
      return;
    }
    if(!alive()||ticket!==loading)return;
    const state=world.read();
    if(!eligible(state)||journal(state).version!==q.version)return exit();
    s={id,q,art,time:0,lit:0,pulses:[],crowned:king(state),known:!!state.story.eastNera?.met,
      reduced:motion.matches,hitAt:-Infinity,evadeAt:-Infinity,evade:0,soft:!!q.crossed};
    walk=walkers(floor());s.hero=walk.hero;
    if(id==='quay'&&q.weights?.length&&!q.bridge){
      s.lit=lamps.length;
      return cast.canalWinch();
    }
    if(id==='sluice')s.pool=pool();
    if(id==='mine'&&q.fight)return cast.fight();
    if(id==='gallery'&&q.asked!=null&&!q.gone)return cast.group();
    if(id==='echo'&&!q.tapped)return talk('voice','Platon! I’ve found Ned. This way!',[
      ['Listen closely',()=>explore('Try the two taps Ned used at home.')]
    ],{focus:q.voice,goal:'That sounds like Toma.'});
    explore();
  }

  // Always enter the house first. Even a saved fight requires an explicit
  // Resume, and the old rope and warren stay accessible through Toma.
  function explore(message='',inStride=false){
    const id=s.id,buttons=[];
    if(id==='cottage'){
      if(q.room!==id)buttons.push(['Resume · '+rooms[q.room],resume]);
      else if(q.promise)buttons.push(['Walk to Willow Bend',()=>go('bank')]);
      else if(q.spoke&&!q.note)buttons.push(['Look at the bowls',()=>choose('table')]);
      else buttons.push([q.note?'Show Toma':'Talk to Toma',()=>choose('toma')]);
    }else if(id==='sluice'&&q.down&&!q.crossed){
      buttons.push([s.soft?'Normal steps':'Soft steps',()=>{
        s.soft=!s.soft;explore(s.soft?'Quiet feet. Tap a place on the far side.':'Your boots splash at this speed.');
      }],['Watch',observe],['Show names',()=>ui.labels()]);
    }else if(id==='city'){
      if(q.done)buttons.push(['Down to the street',()=>choose('descend')]);
      buttons.push([q.done?'Watch again':'Walk to the edge',()=>choose('edge')]);
    }else if(id==='quay'){
      const point=points()[0];
      buttons.push([point.label,()=>choose(point.id)],['Overlook',()=>choose('back')]);
    }else buttons.push(['Show names',()=>ui.labels()]);
    const view={mode:'walk',note:message||hint(id,q),backLabel:'Leave',buttons,walk:true,
      status:id==='sluice'&&!q.crossed&&q.down&&s.soft?'Soft steps':''};
    if(inStride)ui.show(s,view);else show(view);
    ui.map(points(),choose);
  }
  function choose(id){
    if(mode!=='walk')return;
    const p=points().find(item=>item.id===id);
    if(!p)return;
    keys.clear();ui.keys.reset();
    const ok=walk.walk({x:p.tx,y:p.ty},()=>{
      walk.hero.face=p.x<walk.hero.x-79?'left':p.x>walk.hero.x+79?'right':p.y>walk.hero.y?'down':'up';
      if(id==='back'){
        const to=previousRoom(s.id);
        return show({mode:'turn',goal:'Turn back?',note:'Your discoveries stay with you.',
          buttons:[['Back to '+rooms[to],()=>go(to)],['Stay',()=>explore()]]});
      }
      // One fast step may reach the arch and dry stone in the same tick.
      if(s.id==='sluice'&&q.down&&!q.crossed&&landing(walk.hero))return cross(cast[id]);
      cast[id]();
    });
    const step=id==='danger'?'Crossing the bridge…':id==='descend'?'Walking down to the street…':
      id==='back'&&s.id==='quay'?'Walking back to the overlook…':'Walking to '+p.label+'…';
    ui.notice(ok?step:'Find clear ground beside it.');
  }

  function observe(){
    if(wet(s.hero))return explore('Reach a dry step to watch the current.');
    s.pool=pool();
    film('drip',2.46,{goal:'Watch the blind eels.',note:'You are safe on the stone.'},()=>{
      explore('They follow splashes. Step softly or throw a pebble.');
    });
  }
  function arm(){
    show({mode:'throw',goal:'Tap the water to throw.',note:'A splash near the path will draw them to you.',
      buttons:[['Keep it',()=>explore()]]});
  }
  function castStone(at){
    if(!throwAt(s.pool,s.hero,at))return ui.notice('Aim at open water between the steps.');
    film('throw',1.14,{goal:'Watch where they turn.',note:'The pebble hits the water.'},()=>{
      explore('Walk past them. Stopping costs no distance.');
    });
  }
  function caught(){
    tone('low');
    show({mode:'bite',goal:'An eel catches your boot!',note:'Get back to dry stone. Try quiet feet or throw away from the path.',
      buttons:[['Try again',()=>{
        clear();s.pool=pool();s.soft=false;
        Object.assign(s.hero,{x:474,y:1152,face:'up'});
        explore('You’re safe here. Try Soft steps.');
      }]]});
  }
  function ringReset(){
    clear();Object.assign(s.hero,{x:510,y:923,face:'up'});
  }
  function back(){
    if(!s||mode==='blocked'||mode==='walk')return exit();
    if(s.id==='mine'&&q.fight)return cast.retreat();
    if(mode==='bite')return exit();
    if(mode==='film'&&['snare','shatter'].includes(s.film?.id))ringReset();
    if(mode==='film'&&s.film?.id==='undertow')s.edgeHeld=true;
    if(mode==='film'&&s.film?.id==='throw')s.pool=pool();
    explore();
  }
  function manual(){
    if(mode==='talk')explore();
    if(mode==='walk')walk.stop();
  }
  const events={signal:off.signal,capture:true};
  ui.canvas.addEventListener('click',event=>{
    if(!s||!['walk','throw','aim'].includes(mode))return;
    const box=ui.canvas.getBoundingClientRect();
    const x=(event.clientX-box.left)/box.width*1024,y=(event.clientY-box.top)/box.height*1536;
    if(mode==='throw')return castStone({x,y});
    if(mode==='aim'){
      if(y<466||y>925||x>257&&x<768)return ui.notice('Aim for water by one of the two arches.');
      return cast.castLight(x<512?'left':'right');
    }
    keys.clear();ui.keys.reset();
    const near=points().map(p=>({p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0];
    if(near?.d<100)return choose(near.p.id);
    if(walk.walk({x,y}))ui.notice(hint(s.id,q));
    else ui.notice('Try the open path or tap an object.');
  },events);
  for(const event of ['keydown','keyup'])document.addEventListener(event,e=>{
    const dir=arrows[e.key]||arrows[e.key.toLowerCase()];
    if(!dir||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();e.stopPropagation();
    if(event==='keyup')keys.delete(dir);
    else if(walk&&(mode==='walk'||mode==='talk')){manual();keys.add(dir);}
  },events);
  // Replacing a focused foot button can blur that element mid-step. Only
  // the window itself losing focus should stop a tap-to-walk route.
  window.addEventListener('blur',clear,{signal:off.signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clear();else sync();
  },events);
  window.addEventListener('pageshow',sync,events);

  function cross(done){
    save('cross',done,s.pool.budget?'stone':'soft');
  }
  function water(dt,distance){
    const outcome=swim(s.pool,dt,s.hero,distance,s.soft||!!q.crossed);
    if(outcome==='bite'&&!q.crossed)return caught();
    if(outcome==='splash')tone('splash');
    if(mode!=='walk'||!q.down||q.crossed)return;
    if(landing(s.hero)){
      // Keep walking to the tapped arch after the feet touch dry stone.
      return cross(()=>explore('Dry stone. Look for the pawprints.',true));
    }
    if(s.pool.budget)ui.caption('Eels at the splash');
    else if(wet(s.hero)&&!s.soft)ui.caption('Splash!');
    else ui.caption(s.soft?'Soft steps':'');
  }
  function tick(now){
    if(stopped)return;
    frame=requestAnimationFrame(tick);
    if(!s||document.hidden||now-last<29||s.film?.paused)return;
    const dt=Math.min(.07,(now-last)/1000);last=now;
    s.time+=dt;s.reduced=motion.matches;
    const moving=s.hero.moving,before=s.hero.steps;
    if(mode==='walk'){
      const d=dir=>Number(keys.has(dir));
      const slow=s.id==='sluice'&&wet(s.hero)&&s.soft;
      walk.tick(dt*(slow?.39:1),ui.keys.x+d('right')-d('left'),ui.keys.y+d('down')-d('up'));
      if(!s||stopped)return;
    }
    if(s.id==='quay'&&mode==='walk'){
      lightStreet(s,tone,ui);
      if(s.hero.y>508)s.edgeHeld=false;
      else if(q.bridge&&!q.trail&&!s.edgeHeld)cast.danger();
    }
    if(s.id==='sluice'&&(mode==='walk'||mode==='film'))water(dt,s.hero.steps-before);
    if(mode==='film')direct(s,dt,ui,tone);
    if(!s||stopped)return;
    s.pulses=s.pulses.filter(p=>s.time-p.at<.64);
    const effects=s.time-Math.max(s.poseAt,s.hitAt,s.evadeAt)<.65;
    const ambient=['sluice','echo','city'].includes(s.id)||s.id==='mine'&&!q.pin;
    if(!painted||effects||moving||s.hero.moving||s.film||s.pulses.length||(!s.reduced&&ambient)||now-painted>480){
      ui.anchor(draw(s));painted=now;
    }
  }
  enter('cottage');frame=requestAnimationFrame(tick);
  return {back,sync,stop(){
    stopped=true;loading++;off.abort();ui.stop();cancelAnimationFrame(frame);
  },music:()=>s?.id==='echo'&&!q.lured?'memory-thief':s?.id==='mine'&&q.fight?'rat':
    mode==='lift'||mode==='winch'?'puzzle':'mystery'};
}
