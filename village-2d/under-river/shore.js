// The existing bank, Garden Cottage doorstep and red float are three
// different walking destinations. No change to the village collision map.
const title='The Boy Beneath the River',sequel='What the River Keeps';
const revisit=q=>q?.boy==='home'&&!q.rescue;
const father={x:1280,y:596},bank={x:1313,y:508},door={x:978,y:554};
// Toma's run and the map walk share the same bends around the fenced
// garden. After a road encounter, rejoin the nearest clear part of the lane.
export const lane=[bank,{x:1301,y:574},father,{x:1257,y:597},{x:1234,y:604},
  {x:1204,y:607},{x:1142,y:611},{x:1086,y:616},{x:1047,y:594},{x:1003,y:570},door];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function open(a,b,free){
  const steps=Math.max(1,Math.ceil(3*gap(a,b)));
  for(let i=0;i<=steps;i++)if(!free(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps))return false;
  return true;
}
export function laneWalk(hero,goal,free){
  const last=goal==='Garden Cottage'?lane.length-1:goal==='Toma'?1:0;
  let start=-1,best=48;
  lane.forEach((p,i)=>{
    const d=gap(p,hero);
    if(d<best&&open(hero,p,free)){start=i;best=d;}
  });
  if(start<0)return null;
  return start<=last?lane.slice(start,last+1):lane.slice(last,start+1).reverse();
}

// Outside, Ned steps in the hero's tracks. Keep only the last few steps
// so a bend or a pause beside the fence never pulls him through the garden.
export function followNed(hero,free){
  const offset=[[18,8],[-18,8],[0,19],[0,-21],[-12,-16],[12,-16]]
    .map(([x,y])=>({x:hero.x+x,y:hero.y+y})).find(p=>open(hero,p,free))||hero;
  const ned={x:offset.x,y:offset.y,left:offset.x>hero.x,steps:0};
  const trail=[{x:hero.x,y:hero.y}];
  let length=gap(ned,hero);
  return ()=>{
    const moved=gap(hero,trail.at(-1));
    ned.moving=false;
    if(moved<.1)return ned;
    trail.push({x:hero.x,y:hero.y});length+=moved;
    while(length>22.01){
      const p=trail[0],d=gap(ned,p),step=Math.min(length-22,d);
      if(step){
        if(Math.abs(p.x-ned.x)>.2*d)ned.left=p.x<ned.x;
        ned.x+=(p.x-ned.x)*step/d;ned.y+=(p.y-ned.y)*step/d;
        ned.steps+=step;ned.moving=true;length-=step;
      }
      if(step===d)trail.shift();
    }
    return ned;
  };
}
const near=(a,b,d)=>gap(a,b)<=d;
const source=name=>new URL(name==='rat'?'../../combat/lean-road-rat.svg':'./art/'+name+'.svg',import.meta.url).href;
const record=s=>s.story?.riverBoy;
const danger=q=>!q||q.rescue==='rats';
const waiting=q=>q?.rescue==='safe'||q?.boy==='bank'||q?.boy==='inside';
export const atHome=save=>!save.testKit&&!danger(record(save));
export function objective(save) {
  const q=record(save);
  if(revisit(q)&&!save.testKit&&save.story.riverKeeps&&!save.story.riverKeeps.done&&q.room==='bank')
    return 'Continue the search at Garden Cottage.';
  if(!q||q.boy==='home')return null;
  if(danger(q))return 'Save Toma from the rats by the bridge.';
  if(q.rescue==='safe')return 'Ask Toma about Ned at Garden Cottage.';
  if(waiting(q))return q.boy==='inside'?'Join Ned inside Garden Cottage.':'Take Ned to Garden Cottage, west of the garden.';
  return q.room!=='bank'?'Return to the red float by the river.':
    q.rope?'Go back down the rope.':'Dive at the red float by the garden.';
}
export function arrival(save,hero){
  const q=record(save);
  if(atHome(save)&&near(hero,door,38))return 'Enter Garden Cottage.';
  if(!near(hero,bank,138)||save.testKit)return '';
  if(danger(q))return near(hero,father,56)?'Save Toma from the rats!':'Walk to Toma.';
  if(waiting(q))return 'Go west to Garden Cottage.';
  if(!near(hero,bank,21))return 'Walk to the red float.';
  return q.room!=='bank'?'Resume in the cave.':q.rope?'Swim down the rope.':'Follow Toma’s rope.';
}
export function map(save,{afterHealer=false}={}) {
  if(save.testKit)return '';
  const q=record(save),home=q?.boy==='home';
  const earlyLead=afterHealer&&!q;
  const chapter=revisit(q)&&save.story.riverKeeps;
  const heading=earlyLead?'River lead · For later':revisit(q)?sequel:title;
  const line=earlyLead?'Help Alden first, then look for Toma by the bridge.':objective(save)||(chapter?.done?'Their lantern is still moving. Return via Garden Cottage.':
    home?'A light still burns at Garden Cottage.':'Rats have trapped Toma by the river above the bridge!');
  const cottage='<button type="button" data-sheet-action="village-map-toma-home">'+
    (chapter?'Return to Garden Cottage':home?'Visit Toma and Ned':'Go to Garden Cottage')+'</button>';
  const river='<button type="button" data-sheet-action="village-map-river-boy">'+
    (earlyLead?'Find Toma by the bridge':danger(q)?'Save Toma from the rats':'Walk to the red float')+'</button>';
  const actions=danger(q)?river:waiting(q)?cottage:home?cottage+river:river+cottage;
  return '<section class="campaign-fishing-guide" aria-label="'+heading+'"><strong>'+heading+
    '</strong><p>'+line+'</p>'+actions+'</section>';
}

export function attach(world) {
  const {hero,read,profiles,owner}=world;
  const valid=()=>profiles.selectedExplicitly()&&profiles.saveKey()===owner;
  const prompt=document.createElement('button');
  prompt.id='river-request';prompt.hidden=true;prompt.type='button';
  document.querySelector('.tools').append(prompt);
  let visit=null,loadedStyle=null,current,follow,ned,action,auto=true,hidden=true;
  const art={};
  function image(id) {
    if(!art[id]){
      const img=art[id]=new Image();
      img.fetchPriority='low';img.src=source(id);
    }
    return art[id];
  }
  function update(save){
    hidden=!!save.testKit;
    if(visit||hidden){prompt.hidden=true;return;}
    current=record(save);
    if(current?.boy==='bank'&&world.onLand()){
      follow??=followNed(hero,world.free);
      image('ned');image('stride-a');image('stride-b');
    }else follow=null;
    if(!near(hero,bank,540)){prompt.hidden=true;return;}
    if(danger(current)){image('toma');image('rat');}
    else if(current.rescue!=='safe')image('float');
    const atDad=near(hero,father,56),atFloat=near(hero,bank,21);
    if((!atDad&&!near(hero,bank,144))||!world.available()||!valid()||!world.byWater()){
      prompt.hidden=true;return;
    }
    const returning=current?.room&&current.room!=='bank';
    if(returning&&auto&&atFloat){auto=false;launch('resume');return;}
    action=waiting(current)?'home':danger(current)?atDad?'rescue':'father':
      !atFloat?'float':returning?'resume':'swim';
    const label={home:'Go to Garden Cottage',rescue:'Save Toma',father:'Walk to Toma',
      float:'Walk to red float',resume:'Resume in cave',swim:current?.rope?'Swim the rope':'Dive at red float'}[action];
    if(prompt.textContent!==label)prompt.textContent=label;
    if(prompt.hidden)prompt.hidden=false;
  }
  function draw(ctx,now,front) {
    if(visit||hidden||(!follow&&!near(hero,bank,540)))return;
    const put=(id,x,y,h,flip=false)=>{
      if((y>=hero.y)!==front)return;
      const img=art[id];if(!img?.naturalWidth)return;
      const w=h*img.naturalWidth/img.naturalHeight;
      ctx.save();ctx.translate(x,y);
      if(flip)ctx.scale(-1,1);
      ctx.fillStyle='#160e0a77';ctx.beginPath();ctx.ellipse(0,-1,w*.34,2.8,0,0,Math.PI*2);ctx.fill();
      ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();
    };
    const t=matchMedia('(prefers-reduced-motion: reduce)').matches?0:now/500;
    if(follow){
      if(!front)ned=follow();
      const pose=t&&ned.moving?Math.floor(ned.steps/11)%2?'stride-a':'stride-b':'ned';
      put(art[pose]?.naturalWidth?pose:'ned',ned.x,ned.y,32,ned.left);
      if(!near(hero,bank,540))return;
    }
    if(danger(current)){
      put('toma',father.x,father.y,51);
      put('rat',1260+2*Math.sin(t*6),605,11,true);
      if(!current?.fight?.beat)put('rat',1304+2*Math.cos(t*5),598,11);
      return;
    }
    if(!front&&near(hero,door,200)&&waiting(current)){
      ctx.save();ctx.strokeStyle='#ffde8dcc';ctx.lineWidth=1.9;ctx.beginPath();
      ctx.ellipse(957,507,21+Math.sin(t),29+Math.sin(t),0,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    if(current.rescue==='safe')return;
    if(!front){
      ctx.save();ctx.strokeStyle='#ffecccba';ctx.lineWidth=1.1;ctx.beginPath();
      ctx.ellipse(1353,509,14+Math.sin(t)*3,4,0,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
    put('float',1353,509+Math.sin(t),21);
  }
  function style(){
    if(loadedStyle)return loadedStyle;
    return loadedStyle=new Promise((resolve,reject)=>{
      const sheet=document.createElement('link');
      sheet.rel='stylesheet';sheet.href=new URL('./caves.css?v=toma1',import.meta.url).href;
      sheet.onload=resolve;sheet.onerror=()=>{sheet.remove();loadedStyle=null;reject(Error('Style unavailable'));};
      document.head.append(sheet);
    });
  }
  function launch(mode) {
    if(visit||!world.available()||!valid())return;
    const q=record(read());
    if(mode==='cottage'){
      if(danger(q)||!near(hero,door,38)||!world.atDoor())return;
    }else if(!world.byWater()||(mode==='rescue'?(!danger(q)||!near(hero,father,56)):
      (danger(q)||waiting(q)||!near(hero,bank,21))))return;
    prompt.hidden=true;auto=false;world.saveBank();
    const host=world.open(),sheet=host.closest('[role="dialog"]');
    const oldLabel=sheet.getAttribute('aria-label');
    // Decide only on entry. The visit that pays for the reunion always
    // finishes the old scene, even after its final answering tap.
    const later=mode==='cottage'&&revisit(q);
    sheet.setAttribute('aria-label',later?sequel:title);
    if(later)host.setAttribute('aria-label',sequel);
    const token='river-'+Date.now();
    const alive=()=>visit?.host===host&&host.isConnected&&valid();
    const off=new AbortController(),opts={signal:off.signal};
    const instance=visit={host,mode};
    function exit(){
      if(visit!==instance)return;
      visit=null;off.abort();instance.stop?.();watcher.disconnect();
      sheet.setAttribute('aria-label',oldLabel);
      if(host.isConnected)world.close();
      if(history.state?.riverVisit===token)history.back();
      if(valid())update(read());
    }
    const watcher=new MutationObserver(()=>{if(!host.isConnected)exit();});
    watcher.observe(host.parentElement,{childList:true});
    const back=()=>instance.back?instance.back():exit();
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      // Let Escape dismiss the native entry film, not the sheet under it.
      e.stopPropagation();
      if(!window.WillowmereRiverEntry.isPlaying()){e.preventDefault();back();}
    },{...opts,capture:true});
    const push=()=>{
      try{
        const next={...history.state,riverVisit:token};
        if(history.state?.riverVisit)history.replaceState(next,'');
        else history.pushState(next,'');
      }catch{}
    };
    push();
    addEventListener('popstate',()=>{back();if(alive())push();},opts);
    addEventListener('storage',e=>{
      if(!valid()){exit();return;}
      if(e.key===owner)instance.sync?.();
    },opts);
    function load(){
      host.innerHTML='<p>Following the river…</p><button type="button">Back to the bank</button>';
      host.querySelector('button').onclick=exit;
      const code=later?import('../river-keeps/visit.js?v=quay1'):import('./visit.js?v=toma1');
      Promise.all([code,style()]).then(([{mount}])=>{
        if(!alive()){exit();return;}
        Object.assign(instance,mount(host,{...world,alive,exit,mode,
          visitRats(){exit();world.followRiver();},
          walkHome(){exit();world.followRiver(true);}
        }));
      }).catch(error=>{
        if(!alive()){exit();return;}
        console.error('River chapter unavailable',error);
        host.innerHTML='<p>The cave could not load. Your last step is safe.</p><button>Try again</button> <button>Bank</button>';
        host.querySelector('button').onclick=load;host.lastElementChild.onclick=exit;
      });
    }
    if(mode==='swim')world.splash(reason=>{
      if(!alive()||['pagehide','cancel','replaced'].includes(reason))exit();else load();
    });
    else load();
  }
  prompt.onclick=()=>{
    if(!world.available()||!valid())return;
    if(action==='home'){world.followRiver(true);return;}
    if(action==='father'||action==='float'){
      world.walkTo(action==='father'?{x:1301,y:574}:{...bank});
      return;
    }
    launch(action);
  };
  return {map,objective,arrival,draw,update,atHome,waiting,laneWalk,float:bank,enter:()=>launch('cottage'),active:()=>!!visit,
    music:()=>visit?visit.music?.()||(visit.mode==='swim'?'diving':'mystery'):''};
}
