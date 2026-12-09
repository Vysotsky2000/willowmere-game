
/* horror/horror-director.js */
/* No timers, storage writes or independent animation loops. Gameplay supplies time. */
(()=>{'use strict';
function create({events,random=Math.random,onFirstEvent=()=>{}}){
 let clock=0,next=30+random()*15,active=null,last='',intensity=0,still=0,lastArea='',blocked=true,firstPending=true;
 const cooldowns=new Map(),areas=new Map(),visits=new Map();
 function cancel(){if(active){active.cancel();active=null;}next=Math.max(next,clock+35+random()*40);}
 function start(event,state,rng=random){
  if(!event.start(state,rng))return false;
  active=event;last=event.id;intensity=Math.min(3,intensity+(event.intensity||1));
  cooldowns.set(event.id,clock+(event.cooldown||180));areas.set(state.area,clock+75);
  next=clock+45+random()*65;
  if(firstPending){firstPending=false;if(!state.preview)onFirstEvent(event.id);}
  return true;
 }
 function tick(dt,state){
  if(state.blocked||!Number.isFinite(dt)||dt>1){blocked=true;cancel();return;}
  if(state.suspended)return;
  blocked=false;dt=Math.max(0,Math.min(.1,dt));clock+=dt;intensity=Math.max(0,intensity-dt/45);
  still=state.moved>.01?0:still+dt;
  state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);
  state.still=still;state.revisited=visits.has(state.area)&&state.area!==lastArea;
  if(state.area!==lastArea){visits.set(state.area,clock);lastArea=state.area;if(visits.size>64)visits.delete(visits.keys().next().value);}
  if(active){if(!active.tick(dt,state)){active.cancel();active=null;next=Math.max(next,clock+40+random()*55);}return;}
  if(clock<next||intensity>1.5||(areas.get(state.area)||0)>clock)return;
  if(firstPending){
   // The first omen is always visible: prefer the Pilgrim or a window,
   // then fall back to the moving shadow if the player is far from buildings.
   const visible=events.filter(e=>(e.id==='pilgrim'||e.id==='windows')&&e.eligible(state));
   const fallback=events.find(e=>e.id==='ambient'&&e.eligible(state));
   const event=visible.find(e=>e.id==='pilgrim')||visible[0]||fallback;
   if(!event||!start(event,{...state,intro:true}))next=clock+5;
   return;
  }
  const eligible=events.filter(e=>e.id!==last&&(cooldowns.get(e.id)||0)<=clock&&e.eligible(state));
  if(!eligible.length){next=clock+10+random()*12;return;}
  const visual=eligible.filter(e=>e.id==='pilgrim'||e.id==='windows');
  const pool=visual.length&&random()<.7?visual:eligible;
  if(!start(pool[Math.floor(random()*pool.length)],state))next=clock+12+random()*12;
 }
 return{tick,cancel,isActive:()=>!!active,status:()=>({clock,next,event:active?.id||null,intensity,still,visited:visits.size,blocked,firstPending}),
  // Exposed only by the loopback development adapter, never by the public page.
  force(id,state,seed=1){let n=seed>>>0;const seeded=()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};if(state.blocked)return false;cancel();state.area=Math.floor(state.hero.x/180)+','+Math.floor(state.hero.y/180);const e=events.find(e=>e.id===id);state.forced=true;try{return !!e&&e.eligible(state)&&start(e,state,seeded);}finally{state.forced=false;}}};
}
window.WillowmereHorrorDirector={create};
})();

;

/* horror/watching-windows.js */
(()=>{'use strict';
// Survey of INNER glass at native 1536x1024; offsets relative to building entry.
// Mullions are repainted from the original map, never covered by a figure.
const survey=[
 {building:0,dx:-85,dy:-135,w:23,h:20},
 {building:0,dx:64,dy:-171,w:19,h:22},
 {building:3,dx:-33,dy:-89,w:19,h:22},
 {building:4,dx:-23,dy:-84,w:17,h:19},
 {building:5,dx:-25,dy:-91,w:18,h:19},
 {building:7,dx:55,dy:-140,w:20,h:23},
 {building:8,dx:-56,dy:-112,w:22,h:24},
 {building:9,dx:7,dy:-119,w:19,h:22}
];
function create({buildings,sprite,face}){
 const windows=survey.map((s,i)=>({...s,id:i,x:buildings[s.building].entry[0]+s.dx,y:buildings[s.building].entry[1]+s.dy,visits:0}));
 let chosen=null,age=0,duration=0,variant=0,shift=0,away=false,lastId=-1,others=[];
 const ready=()=>sprite.complete&&sprite.naturalWidth>0;
 function candidates(s){return windows.filter(w=>(!s.view||(Math.abs(w.x-s.view.x)<s.view.halfX-15&&Math.abs(w.y-s.view.y)<s.view.halfY-15))&&Math.hypot(w.x-s.hero.x,w.y-s.hero.y)<310&&Math.hypot(w.x-s.hero.x,w.y-s.hero.y)>65);}
 function start(s,r){let pool=candidates(s);if(pool.length>1)pool=pool.filter(w=>w.id!==lastId);if(!pool.length||!ready())return false;chosen=pool[Math.floor(r()*pool.length)];chosen.visits++;age=0;duration=3+r()*10;variant=Math.floor(r()*6);shift=0;away=false;lastId=chosen.id;others=variant===5?pool.filter(w=>w.id!==chosen.id&&Math.hypot(w.x-chosen.x,w.y-chosen.y)<250).slice(0,2):[];return true;}
 function tick(dt,s){age+=dt;const d=Math.hypot(chosen.x-s.hero.x,chosen.y-s.hero.y);if(d<75)duration=Math.min(duration,age+.6);
 const looking=(s.hero.face==='up'&&chosen.y<s.hero.y)||(s.hero.face==='down'&&chosen.y>s.hero.y)||(s.hero.face==='left'&&chosen.x<s.hero.x)||(s.hero.face==='right'&&chosen.x>s.hero.x);
 if(!looking)away=true;else if(away){shift=chosen.w*.15;away=false;}return age<duration;}
 function drawPane(g,map,pane,visibility=1){if(!pane||!ready())return;const {x,y,w,h}=pane,alpha=Math.min(1,age/.7,(duration-age)/.7)*visibility;if(alpha<=0)return;
 g.save();g.beginPath();g.moveTo(x-w/2,y+h/2);g.lineTo(x-w/2,y-h/2+3);g.quadraticCurveTo(x,y-h/2-2,x+w/2,y-h/2+3);g.lineTo(x+w/2,y+h/2);g.closePath();g.clip();
 g.fillStyle='rgba(5,9,18,'+(alpha*(variant===3?.93:.72))+')';g.fillRect(x-w/2,y-h/2,w,h);
 if(variant!==3){g.globalAlpha=alpha*.85;const art=variant===1&&face.complete&&face.naturalWidth?face:sprite;
 if(art===face)g.drawImage(art,x-w*.39+shift,y-h*.39,w*.78,h*.9);
 else{g.drawImage(sprite,0,0,sprite.naturalWidth,sprite.naturalHeight*.4,x-w*.44+shift,y-h*.48,w*.88,h*1.25);if(variant===4)g.drawImage(sprite,0,0,sprite.naturalWidth,sprite.naturalHeight*.4,x-w*.8,y-h*.4,w*.75,h*1.1);}}
 // A glass reflection and unchanged wooden glazing keep the figure indoors.
 g.globalAlpha=.12;g.fillStyle='#acb7cd';g.beginPath();g.moveTo(x-w/2,y-h/2);g.lineTo(x-w*.15,y-h/2);g.lineTo(x+w*.18,y+h/2);g.lineTo(x-w*.16,y+h/2);g.fill();
 g.globalAlpha=1;g.drawImage(map,x-1,y-h/2,2,h,x-1,y-h/2,2,h);g.drawImage(map,x-w/2,y, w,1,x-w/2,y,w,1);g.restore();}
 function draw(g,map){const visibility=variant===5?(age>2&&age<3||age>5&&age<5.5?1:.08):1;drawPane(g,map,chosen,visibility);for(const pane of others)drawPane(g,map,pane,visibility);}
 return{id:'windows',cooldown:150,intensity:.45,eligible:s=>ready()&&candidates(s).length>0,start,tick,cancel(){chosen=null;others=[];},draw,windows,status:()=>chosen?{id:chosen.id,variant,age,duration}:null};
}
window.WillowmereWatchingWindows={create,survey};
})();

;

/* village-2d/west-garden-fence.js */
(function(root){
  'use strict';

  // Atlas coordinates are separate from the original world placement.
  // The side rails have separate depth bands at their painted posts.
  const pieces=[
    {sx:3,sy:3,x:219,y:434,w:116,h:45,depth:478},
    {sx:125,sy:3,x:196,y:453,w:24,h:100,bands:[25,41,57,78,100]},
    {sx:151,sy:3,x:336,y:452,w:18,h:110,bands:[26,44,60,83,110]},
    {sx:3,sy:115,x:201,y:529,w:146,h:34,depth:560}
  ];

  function create(map,lightWood){
    const mask=new Image();
    mask.src='./west-garden-fence.svg';
    let layers;
    function prepare(){
      return pieces.flatMap(({sx,sy,x,y,w,h,depth,bands})=>(bands||[h]).map((end,index)=>{
        const start=index?bands[index-1]:0;
        const top=y+start,height=end-start;
        const source=document.createElement('canvas'),canvas=document.createElement('canvas');
        source.width=canvas.width=w;source.height=canvas.height=height;
        source.getContext('2d').drawImage(map(),x,top,w,height,0,0,w,height);
        return {sx,sy:sy+start,x,y:top,w,h:height,depth:depth??y+end,source,canvas,ctx:canvas.getContext('2d')};
      }));
    }
    function draw(g,feet,now){
      if(!mask.naturalWidth||feet.x<171||feet.x>379||feet.y<434||feet.y>=562)return;
      layers??=prepare();
      for(const {sx,sy,x,y,w,h,depth,source,canvas,ctx} of layers){
        if(feet.y<y||feet.y>=depth||feet.x+26<x||feet.x-26>x+w)continue;
        ctx.save();
        ctx.globalCompositeOperation='copy';
        ctx.drawImage(source,0,0);
        ctx.globalCompositeOperation='source-over';
        ctx.translate(-x,-y);
        lightWood(ctx,now);
        ctx.globalCompositeOperation='destination-in';
        ctx.drawImage(mask,sx,sy,w,h,x,y,w,h);
        ctx.restore();
        g.drawImage(canvas,x,y);
      }
    }
    return {draw};
  }

  root.WillowmereWestGardenFence={create};
})(typeof window!=='undefined'?window:globalThis);

;

/* village-2d/village-life.js */
/* Quest-sensitive village windows and rare shutter reactions.
   All paint is clipped inside the surveyed glass; the underlying ground and
   roofs remain the original illustration. Nothing is persisted per frame. */
(()=>{'use strict';
  const inhabited=[
    {building:0,flag:'tavernDoorOpen',kind:'tavern'},
    {building:4,flag:'healerRescued',kind:'healer'},
    {building:8,flag:'shopDoorOpen',kind:'shop'}
  ];
  function create({windows=[],random=Math.random,sound=()=>{}}={}){
    const panes=windows.filter(w=>inhabited.some(h=>h.building===w.building))
      .map(w=>({...w,...inhabited.find(h=>h.building===w.building)}));
    let story={},shutter=null,shutterRemaining=0,cooldown=38,firstKnock=false;
    function lit(p){return !!story[p.flag]||p.kind==='tavern'&&!!story.tavernVisited||p.kind==='shop'&&!!story.outfitterQuest;}
    function tick(dt,{hero,story:currentStory={},blocked=false}={}){
      story=currentStory;shutterRemaining=Math.max(0,shutterRemaining-dt);
      if(shutterRemaining===0)shutter=null;
      cooldown=Math.max(0,cooldown-dt);
      if(blocked||cooldown>0||!hero)return;
      const near=panes.filter(p=>!lit(p)&&Math.hypot(hero.x-p.x,hero.y-p.y)<145);
      if(!near.length)return;
      if(random()<dt*.08){
        shutter=near[Math.floor(random()*near.length)];shutterRemaining=6;
        cooldown=85+random()*80;
        sound('knock',shutter.x,shutter.y,.35);
        firstKnock=true;
      }
    }
    function panePath(g,p){
      const {x,y,w,h}=p;g.beginPath();g.moveTo(x-w/2+1,y+h/2-1);
      g.lineTo(x-w/2+1,y-h/2+4);g.quadraticCurveTo(x,y-h/2-2,x+w/2-1,y-h/2+4);
      g.lineTo(x+w/2-1,y+h/2-1);g.closePath();
    }
    function draw(g,time){
      for(const p of panes){
        const awake=lit(p),closed=!awake&&(p===shutter);
        const pulse=awake?(.84+Math.sin(time*.0021+p.id)*.13):1;
        g.save();panePath(g,p);g.clip();
        g.fillStyle=closed?'rgba(2,6,17,.92)':awake?
          'rgba(255,170,84,'+(.11*pulse)+')':'rgba(2,7,18,.25)';
        g.fillRect(p.x-p.w/2,p.y-p.h/2-3,p.w,p.h+6);
        g.restore();
        // Lit rooms give a restrained warm spill, not a pasted circle on the
        // terrain. Only after their rescue/unlocking do they feel inhabited.
        if(awake){
          const radius=p.kind==='tavern'?47:35;
          const glow=g.createRadialGradient(p.x,p.y,2,p.x,p.y,radius);
          glow.addColorStop(0,'rgba(247,169,92,'+(.21*pulse)+')');
          glow.addColorStop(1,'rgba(247,169,92,0)');
          g.save();g.globalCompositeOperation='screen';g.fillStyle=glow;
          g.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);g.restore();
        }
      }
    }
    return{tick,draw,status:()=>({lit:panes.filter(lit).length,shutter:shutter?.id??null,cooldown,firstKnock}),panes};
  }
  window.WillowmereVillageLife={create};
})();

;

/* village-2d/lane-woman.js */
/* A single optional sighting, with no dialogue, interaction or save fields. */
(function(root){
  'use strict';
  const route=[[324,317],[317,345],[286,358],[248,365],[212,366]].map(([x,y])=>({x,y}));
  const width=30,height=46,speed=12;
  function clearOfView(point,inside){
    // Conservative full sprite bounds, including the walk oscillation.
    return [-width/2,width/2].every(dx=>[-height-2,1].every(dy=>inside({x:point.x+dx,y:point.y+dy})));
  }
  function create({lineFree,inside,sprite,random=Math.random}){
    const valid=route.slice(1).every((p,i)=>lineFree(route[i],p))&&clearOfView(route.at(-1),inside);
    let age=0,leg=0,travel=0,walked=0,current=null,shown=false,paused=false;
    function tick(dt,{hero,nearView=false,enabled=false,blocked=false}={}){
      paused=blocked||!enabled||!nearView;
      if(paused||!valid)return;
      if(!current){
        age+=dt;
        if(shown||age<35||!hero||Math.hypot(hero.x-300,hero.y-351)>145||
          !sprite.complete||!sprite.naturalWidth||random()>=dt*.12)return;
        current={...route[0],height,phase:0,opacity:0};shown=true;
      }
      travel+=speed*dt;
      while(leg<route.length-1){
        const a=route[leg],b=route[leg+1],length=Math.hypot(b.x-a.x,b.y-a.y);
        if(travel>=length){travel-=length;walked+=length;leg++;continue;}
        const t=travel/length,d=walked+travel;
        current={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,height,phase:d*.21,opacity:Math.min(1,d/13)};
        return;
      }
      // Only ever reached if the whole sprite is already behind the roof.
      current=null;
    }
    function actor(){return paused?null:current;}
    function draw(g){
      const a=actor();if(!a)return;
      g.save();g.globalAlpha*=a.opacity;g.translate(a.x,a.y);
      g.rotate(Math.sin(a.phase)*.010);
      g.drawImage(sprite,-width/2,-height-Math.abs(Math.sin(a.phase))*.55,width,height);
      g.restore();
    }
    return{tick,actor,draw};
  }
  const api={route,width,height,clearOfView,create};
  root.WillowmereLaneWoman=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);

;

/* village-2d/lamp-lighting.js */
/* Tiny flames shimmer inside the original painted lanterns. At Garrick’s
 * gate the mill controls one pane of glass. Neither effect changes terrain. */
(function(root){'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  // Measured hot glass centres. The iron feet still determine depth.
  const paneCentres=new Map([['895,277',[892,250]],['968,280',[965,250]],['1346,642',[1344,634]]]);
  function create(posts,glassY,canGlow=()=>true){
    const lamps=posts.map(([x,y],i)=>{
      const key=`${x},${y}`;
      const [glassX,paneY]=paneCentres.get(key)||[x,glassY.get(key)];
      return {x,y,index:i,glassX,glassY:paneY,phase:i*2.379};
    }).filter(p=>Number.isFinite(p.glassY));
    function brightness(lamp,now){
      const t=now*.001;
      return clamp(.72+.18*Math.sin(t*3.3+lamp.phase)+
        .08*Math.sin(t*7.7+lamp.phase*.41),.45,.98);
    }
    function glimmer(g,now,actor,phase,view){
      for(const lamp of lamps){
        if(!canGlow(lamp.index))continue;
        const x=lamp.glassX,y=lamp.glassY;
        if(view&&(x<view.left-8||x>view.right+8||
          y<view.top-8||y>view.bottom+8))continue;
        // The existing iron lamp occlusion follows the hero's feet. Keep
        // this tiny accent on the same side of the actor as the painted glass.
        const front=actor.y<lamp.y-3;
        if((phase==='front')!==front)continue;
        const p=brightness(lamp,now),r=5.5;
        const wobble=Math.sin(now*.006+lamp.phase)*.35;
        g.save();
        // A small warm shimmer *within* the glass; not a halo, rectangle,
        // replacement bulb, or additive wash across the environment.
        const light=g.createRadialGradient(x+wobble,y-.5,.3,x,y,r);
        light.addColorStop(0,`rgba(255,216,129,${.14+.14*p})`);
        light.addColorStop(.45,`rgba(255,193,84,${.045+.075*p})`);
        light.addColorStop(1,'rgba(255,177,65,0)');
        g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
        g.restore();
      }
    }
    return {lamps,brightness,glimmer};
  }
  // Only the right-hand gate lantern at Garrick's cottage changes with the mill.
  // Its painted amber glass is already in the map. Lift the night shade off
  // those pixels on a win; before that, leave the same glass cold and dark.
  function garrickGate(paint,night,restored){
    const x=980,y=666,r=6;
    const g=restored?night:paint;
    g.save();
    g.globalCompositeOperation=restored?'destination-out':'source-over';
    const glass=g.createRadialGradient(x,y,1.8,x,y,r);
    glass.addColorStop(0,restored?'black':'#14191c');
    glass.addColorStop(.55,restored?'rgba(0,0,0,.91)':'rgba(21,27,30,.88)');
    glass.addColorStop(1,'transparent');
    g.fillStyle=glass;g.fillRect(x-r,y-r,2*r,2*r);
    g.restore();
  }
  const api={create,garrickGate};root.WillowmereLampLighting=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

;

/* village-2d/bridge-boundaries.js */
(function(root){
  'use strict';

  const southBase=[[1152,732],[1186,715],[1217,705],[1240,703],
    [1267,705],[1292,714],[1328,728]];

  function depthAt(profile,x){
    for(let i=1;i<profile.length;i++){
      const [left,y]=profile[i-1], [right,nextY]=profile[i];
      if(x<=right)return y+(nextY-y)*Math.max(0,(x-left)/(right-left));
    }
    return profile[profile.length-1][1];
  }

  function create(northBase,lightStone){
    let litMap;
    const layers=[
      {file:'bridge-north-parapet.svg',x:1155,y:615,base:northBase},
      {file:'bridge-south-parapet.svg',x:1148,y:673,base:southBase}
    ];
    function bake(layer){
      const {image,x,y}=layer;
      if(!litMap||!image.naturalWidth)return;
      const tiles=[document.createElement('canvas'),document.createElement('canvas')];
      for(const tile of tiles){tile.width=image.naturalWidth;tile.height=image.naturalHeight;}
      const [stone,canvas]=tiles;
      stone.getContext('2d').drawImage(litMap,x,y,stone.width,stone.height,0,0,stone.width,stone.height);
      Object.assign(layer,{stone,canvas,context:canvas.getContext('2d')});
    }
    for(const layer of layers){
      layer.image=new Image();
      layer.image.onload=()=>bake(layer);
      layer.image.src='./'+layer.file;
    }
    function prepare(map){
      litMap=map;
      layers.forEach(bake);
    }
    function draw(ctx,feet,now,frontFog){
      const half=feet.height?40:26;
      for(const {canvas,context,stone,image,x,y,base} of layers){
        if(!canvas||feet.x+half<x||feet.x-half>x+canvas.width||
           feet.y<y||feet.y>=depthAt(base,feet.x))continue;
        // Match the scene's weather and torch light before applying the
        // independently verified alpha. The composited layer contains stone only.
        context.save();
        context.globalCompositeOperation='copy';
        context.drawImage(stone,0,0);
        context.globalCompositeOperation='source-over';
        context.translate(-x,-y);
        lightStone(context,now,frontFog);
        context.globalCompositeOperation='destination-in';
        context.drawImage(image,x,y);
        context.restore();
        ctx.drawImage(canvas,x,y);
      }
    }
    return {prepare,draw};
  }

  root.WillowmereBridgeBoundaries={create};
})(typeof window!=='undefined'?window:globalThis);

;

/* village-2d/river-depth.js */
/* Only the waterborne actor goes behind the whole stone span. Mask a small
   personal layer so the weather, lamps and people already on the deck survive. */
(() => {
  'use strict';
  // Lossless (run length, alpha) pairs from bridge-river-span.svg. The
  // compositor only consumes alpha. Install it synchronously so an image
  // request or SVG decoder cannot expose a swimmer through stone on first use.
  const span = document.createElement('canvas');
  span.width = 320;
  span.height = 245;
  const mask = span.getContext('2d');
  const pixels = mask.createImageData(span.width, span.height);
  const coverage = pixels.data;
  const runs = atob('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');
  let pixel = 0;
  for (let i = 0; i < runs.length; i += 2) {
    const end = pixel + runs.charCodeAt(i);
    const alpha = runs.charCodeAt(i + 1);
    for (; pixel < end; pixel++) coverage[pixel * 4 + 3] = alpha;
  }
  mask.putImageData(pixels, 0, 0);
  const spanX = 1100, spanY = 575;
  const tile = document.createElement('canvas');
  const ink = tile.getContext('2d');

  // At this cross-section of the authored channel the entire swimmer and
  // trailing wake have cleared the arch. The route then bends in FRONT of
  // the west pier. The two downstream launch sites are already on that side.
  function behindSpan(hero, swim) {
    return hero.y < 774 && swim.status()?.throughArch;
  }

  function cameraSubject(hero, swim) {
    if (!swim.status()?.throughArch) return hero;
    // Let the swimmer move through a stationary landmark. Ease back into
    // normal follow after the hero and wake have cleared the opening.
    const hold = Math.max(0, Math.min(1, (hero.y - 550) / 64, (841 - hero.y) / 60));
    return {x: hero.x + (1248 - hero.x) * hold, y: hero.y + (688 - hero.y) * hold};
  }

  function torchVisibility(x, y, hero, swim) {
    if (!swim.isActive() || !behindSpan(hero, swim)) return 1;
    const cx = Math.round(x - spanX), cy = Math.round(y - spanY);
    let covered = 0;
    for (const dy of [-4, 0, 4]) for (const dx of [-4, 0, 4]) {
      const px = cx + dx, py = cy + dy;
      if (px >= 0 && py >= 0 && px < span.width && py < span.height)
        covered += coverage[4 * (py * span.width + px) + 3];
    }
    return 1 - covered / (9 * 255);
  }

  function drawBodyAndWake(g, hero, now, drawHero, swim) {
    if(!swim.drawSwimmer?.(g,now)){
      g.save();
      g.beginPath();
      g.rect(hero.x - 45, hero.y - 71, 90, 59);
      g.clip();
      drawHero(g, now);
      g.restore();
    }
    swim.draw(g, now);
  }

  function draw(g, hero, now, drawHero, swim) {
    // Includes the upstream tail even as the current changes direction.
    const x = Math.floor(hero.x) - 64, y = Math.floor(hero.y) - 80;
    const width = 128, height = 144;
    if (!behindSpan(hero, swim) || x + width < spanX || y + height < spanY ||
        x > spanX + span.width || y > spanY + span.height) {
      drawBodyAndWake(g, hero, now, drawHero, swim);
      return;
    }

    const scale = Math.max(1, Math.ceil(g.getTransform().a));
    if (tile.width !== width * scale || tile.height !== height * scale) {
      tile.width = width * scale;
      tile.height = height * scale;
    }
    ink.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    ink.clearRect(x, y, width, height);
    drawBodyAndWake(ink, hero, now, drawHero, swim);
    ink.save();
    ink.setTransform(scale, 0, 0, scale, 0, 0);
    ink.globalCompositeOperation = 'destination-out';
    ink.drawImage(span, spanX - x, spanY - y);
    ink.restore();
    g.drawImage(tile, x, y, width, height);
  }

  window.WillowmereRiverDepth = {draw, torchVisibility, cameraSubject};
})();

;

/* village-2d/river-entry.js */
/* A cosmetic cut on actual water entry. The skill check, breath and rewards
   stay with their callers. Only successful overworld travel waits for the cut. */
(() => {
  'use strict';
  const art = new Image();
  const ready = new Promise(resolve => {
    art.onload = () => resolve(true);
    art.onerror = () => resolve(false);
  });
  art.src = './river-entry-poses.svg';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const beatMs = 1400;
  // [time, painted cell, horizontal centre, lowest visible point]
  const step = [[0,0,130,114],[.32,1,154,121],[.74,1,169,132],[1,1,173,140]];
  const streamline = [[0,2,137,118],[.28,4,160,105],[.69,5,199,124],[1,5,202,139]];
  const tuck = [[0,2,137,118],[.23,3,158,89],[.50,4,180,94],[.75,5,205,124],[1,5,207,139]];
  const bottom = [122,118,117,91,108,115];
  let active;

  function play({rank, deepBank = false, map, fallback, onDone}) {
    active?.('replaced');
    const path = rank >= 4 && deepBank ? tuck : rank >= 2 ? streamline : step;
    const cut = document.createElement('dialog');
    cut.className = 'river-entry-beat';
    const title = path === tuck ? 'Tucked river entry' : path === streamline ? 'Streamline entry' : 'Step into the river';
    cut.setAttribute('aria-label', title);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 300;
    canvas.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = title;
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = 'Skip';
    bar.append(label, skip);
    cut.append(canvas, bar);
    document.body.append(cut);
    cut.showModal();
    const ink = canvas.getContext('2d');
    ink.scale(2, 2);
    let frame, timer;
    function stop(reason='played') {
      if (active !== stop) return;
      active = null;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageGone);
      cut.close();
      cut.remove();
      onDone?.(reason);
    }
    function visibility() { if (document.hidden) stop('hidden'); }
    function pageGone() { stop('pagehide'); }
    active = stop;
    skip.onclick = () => stop('skip');
    cut.oncancel = event => { event.preventDefault(); stop('cancel'); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pageGone);

    function bank() {
      ink.drawImage(map, 1282, 502, 145, 68, 0, 0, 320, 150);
    }
    bank();
    // On a cold connection the bank and current painted hero appear at once.
    // The pose clock starts only after the atlas is drawable, even on Firefox.
    if (fallback?.naturalWidth || fallback?.width) {
      const w = fallback.width / 4, h = fallback.height / 3;
      ink.drawImage(fallback, w, h, w, h, 76, 5, 111, 111);
    }
    // A stalled image request must also release the player without a tap.
    timer = setTimeout(stop, 4000);
    ready.then(loaded => {
      if (active !== stop) return;
      clearTimeout(timer);
      if (!loaded) { timer = setTimeout(stop, beatMs); return; }
      const started = performance.now();
      function paint(now) {
        const still = motion.matches;
        const t = still ? .4 : Math.min(1, (now - started) / beatMs);
        if (t >= 1) { stop(); return; }
        let i = 0;
        while (i + 2 < path.length && t >= path[i + 1][0]) i++;
        const [time, cell, x, y] = path[i], next = path[i + 1];
        const u = (t - time) / (next[0] - time);
        const cx = x + (next[2] - x) * u, feet = y + (next[3] - y) * u;
        bank();
        ink.save();
        ink.beginPath();
        ink.rect(0, 0, 320, 132);
        ink.clip();
        ink.globalAlpha = Math.min(1, (1 - t) / .13);
        ink.drawImage(art, cell % 3 * 128, Math.floor(cell / 3) * 128, 128, 128,
          cx - 64, feet - bottom[cell], 128, 128);
        ink.restore();
        if (still) timer = setTimeout(stop, beatMs);
        else frame = requestAnimationFrame(paint);
      }
      paint(started);
    });
  }

  window.WillowmereRiverEntry = {play, isPlaying: () => !!active};
})();

;
