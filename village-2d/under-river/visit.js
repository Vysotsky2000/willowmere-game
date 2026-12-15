import {rooms,journal,apply,goal,allowed,lead,knows,drips,still} from './journal.js?v=toma1';
import {turn} from './duel.js?v=toma1';
import {points,inCottage} from './paths.js?v=toma1';
import {walkers} from './walk.js?v=toma1';
import {painter,loadRoom} from './paint.js?v=toma1';
import {panel} from './panel.js?v=toma1';
import {people} from './people.js?v=toma1';

const wayOut={ledge:'up',market:'ledge',court:'market',cut:'market',nest:'cut',well:'cut'};
const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
  a:'left',d:'right',w:'up',s:'down'};

export function mount(host,world){
  const {exit,alive}=world;
  let q=journal(world.read()),mode='load',walk,dive,scene,loading=0,stopped=false;
  let frame,previous=0,lastPaint=0,tapTimer=0;
  const off=new AbortController(),keys=new Set();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const ui=panel(host,back,(x,y)=>{if(x||y)manual();});
  const draw=painter(ui.canvas,world.atlas);
  const inside=()=>world.mode==='cottage';
  const floor=()=>inside()?inCottage(q):q;
  const cast=people({read:()=>q,show,save,explore,exit,visitRats:world.visitRats,knock,tone,challenge,inside,runHome});

  // Short effects share the original mixer's mute, fade and visibility bus.
  function tone(note){
    if(!world.sound())return;
    window.WillowmereBattleMusic?.effect?.((ac,bus)=>{
      const bell=note==='High'||note==='Low',start=ac.currentTime;
      const base=({High:659,Low:440,wood:255,break:321,slip:124})[note]||255;
      for(const ratio of [1,bell?2.02:1.43]){
        const osc=ac.createOscillator(),amp=ac.createGain();
        osc.type=bell?'sine':'triangle';
        osc.frequency.setValueAtTime(base*ratio,start);
        if(!bell)osc.frequency.exponentialRampToValueAtTime(base*.61*ratio,start+.09);
        amp.gain.setValueAtTime(.0001,start);
        amp.gain.exponentialRampToValueAtTime(.16/ratio,start+.005);
        amp.gain.exponentialRampToValueAtTime(.0001,start+(bell ? .7 : .13));
        osc.connect(amp);amp.connect(bus);osc.start(start);osc.stop(start+.75);
      }
    });
  }
  function knock(twice=false){
    scene.tapAt=performance.now();tone('wood');
    clearTimeout(tapTimer);
    if(twice)tapTimer=setTimeout(()=>{if(alive()&&scene.id==='nest')knock();},416);
  }
  function show(view){
    mode=view.mode;scene.focus=view.focus;
    walk?.stop();keys.clear();
    if(!view.walk)ui.keys.reset();
    ui.set({id:scene.id,title:rooms[q.room],goal:goal(q)[1],...view});
    lastPaint=0;
  }
  function sync(){
    if(!alive())return exit();
    const next=journal(world.read());
    if(next.version===q.version)return;
    q=next;
    if(inside()||q.room==='bank')exit();else enter(q.room);
  }
  function save(type,done,params={}){
    if(!alive())return exit();
    const current=world.read();
    if(journal(current).version!==q.version)return sync();
    const result=apply(current,q.version,{type,...params},window.WillowmereLegacyEncounters.defenseQuestion);
    if(!result)return back();
    if(!world.write(current)){
      mode='blocked';walk?.stop();
      ui.block('Could not save. Your last step is safe.',[
        ['Try saving again',()=>save(type,done,params)],['Leave',exit]
      ]);
      return;
    }
    q=scene.q=journal(current);walk?.update(floor());
    if(type==='escort')walk.follow({x:690,y:698});
    if(type==='restore')scene.returnAt=performance.now();
    done(result);
  }

  function runHome(){
    scene.runAt=performance.now();scene.land=world.land;scene.player=world.hero;
    show({mode:'run',title:'Toma runs home',goal:'Look for the red roof west of the garden.',
      note:'He’ll wait inside Garden Cottage.',backLabel:'Skip'});
  }
  function safe(){
    const ask=q.rescue==='safe';
    show({mode:'safe',title:'Garden Cottage',goal:'Toma is safe inside.',
      note:ask?'You can still ask him about Ned.':'His rope leads to the cave.',backLabel:'Leave',
      buttons:ask?[['Go to Garden Cottage',world.walkHome]]:[['Walk to the red float',world.visitRats]]});
  }

  // The rope holds a diver between strokes. No countdown while a child
  // reads the numbers. A missed stroke still costs air in the shared dive.
  function swim(miss=false){
    const v=dive.view(),bed=v.phase==='bed',out=v.phase==='drowned';
    scene.targetDepth=q.rope?100:v.depth;
    const ledge=()=>save('dive',()=>enter('ledge'),{bed});
    let buttons;
    if(out)buttons=[['Catch your breath',()=>{dive.retry();swim();}],['Leave',exit]];
    else if(q.rope||bed)buttons=[[q.rope?'Follow the rope':'Climb out',ledge]];
    else buttons=v.question.options.map(n=>[n,()=>{
      const result=dive.answer(n);
      if(result==='slip'||result==='drowned')tone('slip');
      swim(result==='slip');
    }]);
    show({mode:'swim',title:'Under the river',backLabel:'Surface',
      goal:out?'Get your breath at the red float.':q.rope||bed?'Climb onto the Dry Ledge.':'Follow Toma’s rope to the light.',
      note:out?'The rope brought you up.':q.rope?'Your rope is still tied.':bed?'Air! You can breathe here.':
        miss?'You slipped. Try the next stroke.':'One answer, one stroke. Take your time.',
      eq:q.rope?'':v.question?.text,status:q.rope?'':out?'Out of air':bed?'Dry Ledge':
        'Air '+Math.ceil(v.air/v.maxAir*100)+'%   ·   Depth '+v.depth+'%',buttons,primary:!v.question||!!q.rope});
  }
  function explore(message=''){
    const sites=points(floor());
    if(inside()){
      const toma=sites.find(p=>p.id==='toma');
      show({mode:'walk',title:'Garden Cottage',goal:q.boy==='bank'?'Bring Ned to his father.':'Walk over to Toma.',
        note:'Toma is by the fire.',walk:true,backLabel:'Leave',buttons:[['Talk to Toma',()=>choose(toma)]]});
      ui.map(sites,'toma',choose);
      return;
    }
    const [active,line]=goal(q),target=sites.find(p=>p.id===active);
    const extra=sites.some(p=>p.id==='mallow'||p.id==='fenn');
    show({mode:'walk',goal:line,backLabel:'Way out',walk:true,
      note:message||(lead(q)?'Keep Ned close.':extra?'Blue names are optional.':
        q.room==='ledge'?'Rest here. The rope is tied.':'Tap a name or walk with the stick.'),
      buttons:target?[[target.label,()=>choose(target)]]:[]});
    ui.map(sites,active,choose);
  }
  function choose(p){
    if(mode!=='walk')return;
    keys.clear();ui.keys.reset();
    const ok=walk.walk({x:p.tx,y:p.ty},()=>{
      walk.hero.face=p.x<walk.hero.x-80?'left':p.x>walk.hero.x+80?'right':'up';
      if(inside()){
        if(p.id==='outside')exit();
        else if(q.boy==='bank')save('arrive',cast.family);
        else cast.family();
      }else if(p.id==='up'){
        show({mode:'exit',title:'Dry Ledge',goal:'The rope goes back to the red float.',
          note:lead(q)?'You and Ned hold the rope.':'You can come back down this way.',
          buttons:[['Swim up',()=>save('swimUp',exit)],['Stay',()=>explore()]]});
      }else if(p.gate){
        if(!allowed(q,p.id)){
          explore(lead(q)?'Ned wants to go home.':p.id==='court'?
            q.crown==='won'||knows(q)?'Rusk is gone.':'Ask Rill about the red flags.':
            !knows(q)?'Rill knows how to open this arch.':'First, help the boy in Boat Nest.');
          return;
        }
        save('go',()=>enter(p.id),{to:p.id});
      }else if(p.id==='pool')pool();
      else if(p.id==='thief')challenge();
      else cast[p.id]();
    });
    ui.notice(ok?'Walking to '+p.label+'…':inside()?'Try the wooden floor.':'Try the open stone floor.');
  }
  function pool(line='Put a bowl under each drip.'){
    if(still(q))return explore('Light shows the golden cord!');
    show({mode:'pool',goal:'Catch both drips. Make the pool still.',
      note:line,status:(q.cups?.length||0)+' / 2 drips caught',buttons:[['Step back',()=>explore()]]});
    ui.cups(q,slot=>{
      if(!drips.includes(slot)){tone('slip');return pool('No drip there. Watch the ripples.');}
      save('cup',()=>{tone('High');pool('Catch the other drip.');},{slot});
    });
  }
  function challenge(){
    save('challenge',()=>fight());
  }
  function retreat(){
    save('flee',()=>q.rescue==='rats'?cast.family():explore('You stepped back. Try again here.'));
  }
  function fight(message=''){
    const f=q.fight,enemy=f.kind==='rats'?'Save Toma':f.kind==='king'?'King Rusk':'Memory Thief';
    const prompt=turn(f);
    if(!prompt){
      show({mode:'fight',focus:f.kind,title:enemy,goal:'Your guard broke. You are safe here.',
        note:'A fresh try gives you full Guard.',backLabel:'Retreat',
        buttons:[['Try again',()=>save('retry',()=>fight())],['Step back',retreat]]});
      return;
    }
    const target=f.kind==='rats'?'Rats':f.kind==='king'?'Locks':'Threads';
    show({mode:'fight',focus:f.kind,title:enemy,goal:prompt.instruction,backLabel:'Retreat',
      status:'Guard '+f.guard+' / '+(q.fed?4:3)+'    ·    '+target+' '+prompt.remaining+' / '+prompt.total,
      eq:prompt.text,note:message||(prompt.hit?'Strike':'Defend'),primary:false,
      buttons:prompt.options.map(value=>[value,()=>save('answer',result=>{
        if(result==='hit'||result==='won'){
          scene.hitAt=performance.now();tone('break');
        }
        if(result==='safe'){
          scene.evadeAt=performance.now();
          scene.evadeX=value==='Left'?-1:value==='Right'?1:0;
        }
        if(result==='miss'||result==='lost'){
          scene.missAt=performance.now();tone('slip');
        }
        if(result==='won'){
          if(f.kind==='rats'){cast.family();return;}
          explore(f.kind==='king'?'You have the crown. Take it to Rill.':'The memory is free. Carry it to Ned.');
        }else fight(result==='miss'?'Guard −1. Try that one again.':result==='safe'?'Safe!':result==='hit'?'One down!':'');
      },{value})])});
  }

  function clearInput(){
    ui.keys.reset();keys.clear();walk?.stop();
  }
  async function enter(id){
    const ticket=++loading;
    clearInput();mode='load';scene=null;
    clearTimeout(tapTimer);
    ui.block('Following the river…',[['Leave',exit]]);
    let art;
    try{art=await loadRoom(id,q);}
    catch{
      if(alive()&&ticket===loading)ui.block('This room could not load. Your place is saved.',
        [['Try again',()=>enter(id)],['Back to the bank',exit]]);
      return;
    }
    if(!alive()||ticket!==loading)return;
    walk=inside()||rooms[id]?walkers(floor()):null;
    scene={art,id,q,hero:walk?.hero,depth:0,targetDepth:0,
      tapAt:-Infinity,hitAt:-Infinity,missAt:-Infinity,returnAt:-Infinity,evadeAt:-Infinity};
    if(inside())explore();
    else if(id==='bank'){
      if(q.fight)fight();else cast.family();
    }
    else if(id==='throat'){
      dive=window.WillowmereCurrentDive.create({practice:false,clam:false,clapper:false});
      swim();
    }else if(q.fight)fight();
    else explore();
  }
  function back(){
    if(!scene||inside()||scene.id==='throat'||mode==='blocked')return exit();
    if(scene.id==='bank'&&!q.fight)return exit();
    if(q.fight)return retreat();
    if(mode==='walk'){
      const target=points(q).find(p=>p.id===wayOut[q.room]);
      show({mode:'exit',title:rooms[q.room],goal:'Follow the path back to the river.',
        note:'Your place is saved.',buttons:[['Walk to '+target.label,()=>{
          explore();choose(target);
        }],['Stay',()=>explore()]]});
    }else explore();
  }
  function manual(){
    if(mode==='talk'&&walk&&!inside())explore();
    if(mode==='walk')walk.stop();
  }
  ui.canvas.addEventListener('click',event=>{
    if(mode!=='walk')return;
    const rect=ui.canvas.getBoundingClientRect();
    const target={x:(event.clientX-rect.left)/rect.width*1024,y:(event.clientY-rect.top)/rect.height*1536};
    keys.clear();ui.keys.reset();
    const site=points(floor()).find(p=>Math.abs(target.x-p.x)<87&&
      (p.gate?Math.abs(target.y-p.y)<86:target.y<=p.y&&target.y>=p.y-184));
    if(site)return choose(site);
    if(!walk.walk(target))ui.notice(inside()?'Try the wooden floor.':'Try the open stone floor.');
  });
  const events={signal:off.signal,capture:true};
  for(const name of ['keydown','keyup'])document.addEventListener(name,event=>{
    const dir=arrows[event.key]||arrows[event.key.toLowerCase()];
    if(!dir||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();event.stopPropagation();
    if(name==='keyup')keys.delete(dir);
    else if(walk&&(mode==='walk'||mode==='talk')){manual();keys.add(dir);}
  },events);
  window.addEventListener('blur',clearInput,events);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearInput();else sync();
  },events);
  window.addEventListener('pageshow',sync,events);

  function tick(now){
    if(stopped)return;
    frame=requestAnimationFrame(tick);
    if(!scene||document.hidden||now-previous<30)return;
    const dt=Math.min(.07,(now-previous)/1000);
    previous=now;
    const moving=walk?.hero.moving||walk?.child?.moving;
    if(mode==='walk'){
      const d=dir=>Number(keys.has(dir));
      walk.tick(dt,ui.keys.x+d('right')-d('left'),ui.keys.y+d('down')-d('up'));
      if(!scene||stopped)return;
    }
    scene.reduced=motion.matches;scene.ned=walk?.child;
    if(mode==='run'&&now-scene.runAt>=(motion.matches?780:2900))safe();
    const delta=scene.targetDepth-scene.depth;
    const effects=now-Math.max(scene.tapAt,scene.hitAt,scene.missAt,scene.evadeAt)<680||now-scene.returnAt<1100;
    if(!lastPaint||mode==='run'||moving||scene.hero?.moving||scene.ned?.moving||delta||effects||
      !scene.reduced&&(['well','ledge','throat'].includes(scene.id)||q.rescue==='rats')||now-lastPaint>500){
      scene.depth+=motion.matches?delta:Math.sign(delta)*Math.min(Math.abs(delta),dt*82);
      draw(scene,now);lastPaint=now;
    }
  }
  enter(inside()?'cottage':q.room!=='bank'?q.room:world.mode==='swim'?'throat':'bank');
  frame=requestAnimationFrame(tick);
  return {back,sync,stop(){
    stopped=true;loading++;off.abort();ui.stop();clearTimeout(tapTimer);cancelAnimationFrame(frame);
  },music:()=>inside()?'mystery':q.fight?q.fight.kind==='thief'?'memory-thief':'rat':mode==='swim'?'diving':
    ['pool','favor'].includes(mode)?'puzzle':'mystery'};
}
