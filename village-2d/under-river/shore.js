// Village-side entry. The story button follows the existing fishing road.
// The hero has to walk up the bank and physically reach the marked water.
const title='The Boy Beneath the River';
const father={x:1280,y:596},bank={x:1313,y:508};
const near=(a,b,d)=>Math.hypot(a.x-b.x,a.y-b.y)<=d;
const source=name=>new URL('./art/'+name+'.svg',import.meta.url).href;
const record=s=>s.story?.riverBoy;
const home=q=>q?.boy==='home';
function objective(save) {
  const q=record(save);
  if(!q||home(q))return null;
  return q.boy==='bank'?'Bring Ned to Toma by the bridge.':
    q.room!=='bank'?'Return to the red float by the river.':
    q.rope?'Go back down the rope.':'Dive at the red float by the garden.';
}
function arrival(save,hero){
  const q=record(save);
  if(!q||home(q)||!near(hero,bank,138))return '';
  if(q.boy==='bank')return near(hero,father,56)?'Talk to Toma.':'Walk to Toma.';
  if(!near(hero,bank,21))return 'Walk to the red float.';
  return q.room!=='bank'?'Resume in the cave.':q.rope?'Swim down the rope.':'Follow Toma’s rope.';
}
function map(save) {
  if(save.testKit)return '';
  const q=record(save),line=objective(save)||(home(q)?'Ned is home. You can visit the rats.':'A father waits by the river above the bridge.');
  return '<section class="campaign-fishing-guide" aria-label="'+title+'"><strong>'+title+
    '</strong><p>'+line+'</p><button type="button" data-sheet-action="village-map-river-boy">'+
    (home(q)?'Visit Toma and Ned':q?.boy==='bank'||!q?'Find Toma by the river':'Follow the road to the red float')+'</button></section>';
}

export function attach(world) {
  const {hero,read,profiles,owner}=world;
  const valid=()=>profiles.selectedExplicitly()&&profiles.saveKey()===owner;
  const prompt=document.createElement('button');
  prompt.id='river-request';prompt.hidden=true;prompt.type='button';
  document.querySelector('.tools').append(prompt);
  let visit=null,loadedStyle=null,current,action,auto=true;
  const art={};
  function image(id) {
    if(!art[id]){
      const img=art[id]=new Image();
      img.fetchPriority='low';img.src=source(id);
    }
    return art[id];
  }
  function update(save){
    if(visit||save.testKit||!near(hero,bank,430)){prompt.hidden=true;return;}
    current=record(save);
    image(home(current)?'hug':'toma');
    if(current){image('float');if(current.boy==='bank')image('ned');}
    const atDad=near(hero,father,56),atFloat=near(hero,bank,21);
    if((!atDad&&!near(hero,bank,144))||!world.available()||!valid()||!world.byWater()){
      prompt.hidden=true;return;
    }
    const returning=current?.room&&current.room!=='bank';
    if(returning&&auto&&atFloat){auto=false;launch('resume');return;}
    const family=!current||current.boy==='bank';
    const label=family?atDad?'Talk to Toma':'Walk to Toma':
      atFloat?returning?'Resume in cave':current.rope?'Swim the rope':'Dive at red float':
      home(current)&&atDad?'Toma & Ned':'Walk to red float';
    action=label.startsWith('Walk')?(label.endsWith('Toma')?'father':'float'):
      family||home(current)&&atDad?'talk':returning?'resume':'swim';
    if(prompt.textContent!==label)prompt.textContent=label;
    if(prompt.hidden)prompt.hidden=false;
  }
  function draw(ctx,now,front) {
    if(visit||!near(hero,father,435))return;
    const put=(id,x,y,h,flip=false)=>{
      if((y>=hero.y)!==front)return;
      const img=art[id];if(!img?.naturalWidth)return;
      const w=h*img.naturalWidth/img.naturalHeight;
      ctx.save();ctx.translate(x,y);
      if(flip)ctx.scale(-1,1);
      ctx.fillStyle='#160e0a77';ctx.beginPath();ctx.ellipse(0,-1,w*.34,2.8,0,0,Math.PI*2);ctx.fill();
      ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();
    };
    put(home(current)?'hug':'toma',father.x,father.y,home(current)?43:51);
    if(current?.boy==='bank')put('ned',hero.x+18,hero.y+9,32,true);
    if(!current)return;
    const t=matchMedia('(prefers-reduced-motion: reduce)').matches?0:now/500;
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
      sheet.rel='stylesheet';sheet.href=new URL('./caves.css?v=boat1',import.meta.url).href;
      sheet.onload=resolve;sheet.onerror=()=>{sheet.remove();loadedStyle=null;reject(Error('Style unavailable'));};
      document.head.append(sheet);
    });
  }
  function launch(mode) {
    if(visit||!world.available()||!valid())return;
    const q=record(read());
    if(mode==='talk'?!near(hero,father,56):!q||!near(hero,bank,21)||!world.byWater())return;
    prompt.hidden=true;auto=false;world.saveBank();
    const host=world.open(),sheet=host.closest('[role="dialog"]');
    const oldLabel=sheet.getAttribute('aria-label');
    sheet.setAttribute('aria-label',title);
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
      Promise.all([import('./visit.js?v=boat1'),style()]).then(([{mount}])=>{
        if(!alive()){exit();return;}
        Object.assign(instance,mount(host,{...world,alive,exit,mode,
          visitRats(){exit();world.walkTo({...bank});}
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
    if(action==='father'||action==='float'){
      world.walkTo(action==='father'?{x:1301,y:574}:{...bank});
      return;
    }
    launch(action);
  };
  return {map,objective,arrival,draw,update,active:()=>!!visit,
    music:()=>visit?visit.music?.()||(visit.mode==='swim'?'diving':'mystery'):''};
}
