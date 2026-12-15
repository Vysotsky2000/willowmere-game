import {drips,freed,knows,lead,still} from './journal.js?v=toma1';
import {lane} from './shore.js?v=toma1';

// Source art is loaded a room at a time, after an actual visit. The bank
// and swimmer are the ones already used by Fishing and the Current Dive.
const stock={bank:'../fishing-willow-bank.svg',swimmer:'../dive-hero-v1.svg',
  lean:'../../combat/lean-road-rat.svg',pale:'../../combat/sickly-road-rat.svg'};
export const source=id=>new URL(stock[id]||'./art/'+id+'.svg',import.meta.url).href;
const cast={
  bank:['toma','lean','pale','run','float'],cottage:['toma','ned','hug','stride-a','stride-b'],throat:['swimmer'],ledge:[],
  market:['rill','crowned','mallow'],cut:['fenn'],court:['king','charge'],
  nest:['seated','ned','boat'],well:['bowl','thief','reach','boat']
};
export async function loadRoom(id,q){
  const names=[id,...cast[id]];
  if(lead(q)||id==='nest')names.push('ned','stride-a','stride-b');
  if(q.boy==='thread')names.push('boat');
  const images={};
  await Promise.all([...new Set(names)].map(name=>new Promise((ok,fail)=>{
    const img=images[name]=new Image();
    img.onload=ok;img.onerror=()=>fail(Error('Missing '+name));img.src=source(name);
  })));
  return images;
}
export const cupSpot=slot=>({x:144+slot*184,y:533});
const tau=Math.PI*2;
const closeUps={
  rill:[614,900,1.7],mallow:[344,778,1.6],king:[512,600,1.22],
  fenn:[649,755,1.73],ned:[579,668,1.95],thief:[512,640,1.2]
};
function camera(id,focus){
  if(id==='bank'||!closeUps[focus])return {x:0,y:0,z:1};
  const [x,y,z]=closeUps[focus];
  return {x:Math.max(0,Math.min(1024-1024/z,x-512/z)),y:Math.max(0,Math.min(1536-1536/z,y-768/z)),z};
}
export function project(id,focus,point){
  const cam=camera(id,focus);
  return {x:(point.x-cam.x)*cam.z/1024,y:(point.y-cam.y)*cam.z/1536};
}
export function painter(canvas,atlas){
  const ctx=canvas.getContext('2d',{alpha:false});
  const heroArt=window.WillowmereAppearance;
  function light(x,y,r,color,opacity=1){
    const soft=ctx.createRadialGradient(x,y,0,x,y,r);
    soft.addColorStop(0,color);soft.addColorStop(1,'transparent');
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=opacity;
    ctx.fillStyle=soft;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function halo(x,y,w,h,color,weight){
    ctx.strokeStyle=color;ctx.lineWidth=weight;
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.stroke();
  }
  function actor(img,x,y,height,flip=false,ground=true) {
    const w=height*img.naturalWidth/img.naturalHeight;
    if(ground)heroArt.floorContact(ctx,x,y-3,w*.56,.2,.69);
    ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
    ctx.drawImage(img,-w/2,-height,w,height);ctx.restore();
  }
  function walker({x,y,face,steps=0,moving},height){
    const row=face==='up'?2:face==='down'?0:1;
    const frame=heroArt.stride(steps,height,moving);
    heroArt.draw(ctx,{x,y,face,row,frame,height,fallback:atlas,grounded:true});
  }
  function knock(x,y,time){
    if(time<0||time>640)return;
    const u=time/640;
    light(x,y,36+u*60,'#ffd696',.6*(1-u));
    halo(x,y,14+u*72,12+u*60,'rgba(255,226,155,'+(1-u)+')',4);
  }
  function family(art,q,tap) {
    if(q.boy==='home'){
      actor(art.hug,516,1448,960);
      knock(490,951,tap);return;
    }
    actor(art.toma,280,1422,810);
    if(q.boy==='inside'){
      actor(art.ned,715,1412,594,true);
      knock(679,1024,tap);
    }else walker({x:747,y:1434,face:'left'},812);
  }
  function rats(scene,now){
    const {art,q,reduced,hitAt,missAt}=scene;
    const beat=q.fight?.beat||0;
    const flee=reduced?1:Math.min(1,(now-hitAt)/420);
    const lunge=reduced?0:Math.sin(now*.012);
    const hurt=Math.max(0,1-(now-missAt)/350);
    const x=beat<2?783:512;
    actor(art.toma,237,1422,766);
    walker({x,y:1447,face:beat<2?'left':'right'},733);
    if(hurt)light(x,1265,192,'#ed6e3f',hurt*.64);
    if(!beat||beat===1&&flee<1){
      const u=beat?flee:0;
      actor(art.lean,495+u*719+7*lunge,1417-Math.sin(u*Math.PI)*62,112,!!beat);
    }
    actor(art.pale,(beat<2?548:813)+lunge*13,1509,129);
    if(beat===2)light(552,1245,151,'#f8d083',.39);
  }
  // The actual village painting and the clear lane around the garden.
  // The travelling shot never moves the hero or changes the village camera.
  function journey(scene,now){
    const {art,land,reduced}=scene;
    const elapsed=now-scene.runAt;
    const u=reduced?(elapsed<390?0:1):Math.min(1,Math.max(0,(elapsed-120)/2200));
    const x=lane[2].x+(lane.at(-1).x-lane[2].x)*u;
    const i=lane.findIndex(p=>p.x<=x);
    const from=lane[i-1],to=lane[i];
    const y=from.y+(to.y-from.y)*(from.x-x)/(from.x-to.x);
    const frame=[0,1,2,1][Math.floor(u*22)%4],step=art.run.naturalHeight;
    ctx.scale(1024/510,1024/510);ctx.translate(-862,-194);
    ctx.drawImage(land,0,0,1536,1024);
    if(!scene.q.rescue)actor(art.float,1353,509,21);
    walker({...scene.player,face:'left'},49.6);
    const fade=reduced?1-u:Math.max(0,Math.min(1,(2570-elapsed)/250));
    function label(text,x,y){
      ctx.font='bold 19px Georgia,serif';ctx.textAlign='center';ctx.lineJoin='round';
      ctx.lineWidth=5;ctx.strokeStyle='#24190e';ctx.fillStyle='#fff1c4';
      ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
    }
    label('Garden Cottage',961,376);
    if(fade){
      ctx.save();ctx.globalAlpha=fade;
      light(x,y-26,51,'#fdb445',.49);
      label('Toma',x,y-67);
      heroArt.floorContact(ctx,x,y,32,.2,.68);
      ctx.drawImage(art.run,step*frame,0,step,step,x-30,y-58,60,60);
      ctx.restore();
    }
    const a=.33+.44*u;
    light(956,511,54,'#ffb337',a);
    halo(957,508,23,30,'rgba(255,226,146,'+a+')',2);
  }
  function swim(art,depth,t){
    // Follow the same hanging rope through the silt to the air pocket.
    const d=depth/100,x=218+410*d,y=1490-533*d,h=605-319*d;
    actor(art.swimmer,x,y+Math.sin(t*.003)*8,h,false,false);
    for(let i=0;i<11;i++){
      const u=(i*.191+t*.00029)%1;
      halo(x+48+Math.sin(i*10+t*.002)*19-u*60,y-h*.85-u*280,3+i%6,3+i%7,
        'rgba(218,248,224,'+(.84-u*.8)+')',1.5);
    }
  }
  function pool(art,q,t){
    if(!still(q)){
      for(const i of drips){
        const {x,y}=cupSpot(i);
        const caught=q.cups?.includes(i);
        const streak=ctx.createLinearGradient(x,22,x,y);
        streak.addColorStop(0,'#c7edff00');streak.addColorStop(1,'#defaffbc');
        ctx.fillStyle=streak;ctx.fillRect(x-1,22,2,y-22);
        for(let n=0;n<3;n++){
          const u=(t*.00104+n/3+i*.15)%1;
          const drop=y-330+u*u*306;
          light(x,drop,15,'#bfdeff',.75);
          ctx.fillStyle='#eeffff';ctx.beginPath();ctx.ellipse(x,drop,5,12,0,0,tau);ctx.fill();
        }
        if(!caught)for(let j=0;j<3;j++){
          const u=(t*.00087+j/3)%1;
          halo(x,y,15+82*u,8+32*u,'rgba(182,229,255,'+(.98-u*.88)+')',4);
        }
      }
    }else{
      // The still pool returns the shaft of daylight to the hidden cord.
      ctx.save();ctx.translate(500,553);ctx.rotate(-.16);
      ctx.globalCompositeOperation='screen';
      const beam=ctx.createLinearGradient(-92,0,92,0);
      beam.addColorStop(0,'#d1edff00');beam.addColorStop(.5,'#f0fbff96');
      beam.addColorStop(1,'#d1edff00');
      ctx.fillStyle=beam;
      const power=freed(q) ? .18:q.fight?.beat===3 ? .38 : 1;
      for(let y=0;y<360;y+=5){
        ctx.globalAlpha=power*(1-y/360)*(.83+.13*Math.cos(t*.002));
        ctx.fillRect(-92,-y-5,184,5.8);
      }
      ctx.restore();
      light(501,544,132,'#accdfc',.49*power);
      halo(500,553,73,16,'#e0f9ff80',2.8);
    }
    for(const i of q.cups||[]){
      const {x,y}=cupSpot(i);
      actor(art.bowl,x,y+47,98,false,false);
    }
  }
  function binding(art,f,t,pose,drift){
    const hand=pose?474:494,handY=(pose?141:169)+drift;
    const held=pose?268:359,boatY=453+Math.sin(t*.002)*5;
    light(held,boatY-55,145,'#ffbd64',.58);
    actor(art.boat,held,boatY,137,false,false);
    ctx.save();ctx.shadowBlur=9;ctx.shadowColor='#ffb334';
    if(f?.beat===3)ctx.globalAlpha=.07;
    for(let i=0;i<3-Math.floor(((f?.beat||0)+1)/2);i++){
      ctx.strokeStyle='#ffe696';ctx.lineWidth=3;ctx.beginPath();
      ctx.moveTo(hand-10*i,handY);ctx.quadraticCurveTo(held-60+i*33,272,held+i*10,boatY-48);
      ctx.stroke();
    }
    ctx.restore();
  }
  function draw(scene,now){
    const {id,q,art,hero,ned,focus,tapAt,hitAt,missAt,reduced,depth}=scene;
    const t=reduced?0:now,cam=camera(id,focus);
    const tap=now-tapAt;
    ctx.setTransform(canvas.width/1024,0,0,canvas.height/1536,0,0);
    ctx.save();ctx.scale(cam.z,cam.z);ctx.translate(-cam.x,-cam.y);
    if(scene.runAt!=null){journey(scene,now);ctx.restore();return;}
    ctx.drawImage(art[id],0,0,1024,1536);
    if(id==='bank'&&q.rescue==='rats')rats(scene,now);
    else if(id==='bank'||id==='cottage'&&focus){
      family(art,q,tap);
      if(id==='bank'&&!reduced&&now-hitAt<400){
        const u=(now-hitAt)/400;
        actor(art.pale,796+420*u,1483-45*Math.sin(u*Math.PI),135,true);
      }
    }
    else if(id==='throat')swim(art,depth,t);
    else {
      const bodies=[],f=id==='cottage'?null:q.fight;
      const body=(y,paint)=>bodies.push({y,paint});
      const struck=Math.max(0,1-(now-hitAt)/400);
      const hurt=Math.max(0,1-(now-missAt)/330);
      const recoil=reduced?0:Math.sin(struck*Math.PI)*24;
      if(id==='ledge'){
        light(164,936,124,'#ed8a19',.19+Math.sin(t*.004)*.035);
        light(640,265,79,'#ffaa4d',.13);
      }
      if(id==='cottage'){
        body(914,()=>actor(q.boy==='home'?art.hug:art.toma,307,914,q.boy==='home'?268:300));
        if(q.boy==='inside')body(914,()=>actor(art.ned,451,914,184,true));
      }
      if(id==='market'){
        body(930,()=>actor(knows(q)?art.crowned:art.rill,710,930,209));
        body(803,()=>actor(art.mallow,242,803,190));
      }
      if(id==='cut')body(802,()=>actor(art.fenn,731,802,174));
      if(id==='court'&&q.crown!=='won'){
        const charge=f?.beat===1||f?.beat===3;
        const y=charge?779:638;
        body(y,()=>{
          const left=!!(f?.roll%2);
          // Rusk is tall enough to hide the entire walker behind his mantle.
          // Keep the hero visible while crossing that short stretch of floor.
          ctx.save();
          if(!f&&hero.y<y)ctx.globalAlpha=Math.min(1,.53+Math.abs(hero.x-511)/310);
          actor(charge?art.charge:art.king,511,y-recoil,charge?396:443,charge&&!left);
          ctx.restore();
          if(charge&&f.beat===1)light(left?263:759,y-110,162,'#ff7326',.34);
          if(struck)light(510,y-174,210,'#ffdb7e',struck*.72);
        });
      }
      if(id==='nest'&&!lead(q)&&q.boy!=='home'){
        body(698,()=>{
          const awake=q.boy==='awake';
          actor(awake?art.ned:art.seated,690,698,awake?213:171,true);
          knock(awake?670:661,awake?564:622,tap);
          if(awake)light(670,564,97,'#ffe7a0',.22);
        });
      }
      if(id==='well'){
        pool(art,q,t);
        if(!freed(q)){
          const pose=f?.beat===1||f?.beat===3;
          ctx.save();ctx.globalAlpha=still(q)?1:.68;
          const drift=Math.sin(t*.002)*9-recoil;
          actor(pose?art.reach:art.thief,516,428+drift,391,false,false);
          ctx.restore();
          if(still(q))binding(art,f,t,pose,drift);
          if(struck)light(473,280,230,'#ffd995',struck*.75);
        }
      }
      body(hero.y,()=>{
        const dodge=Math.sin(Math.PI*Math.min(1,(now-scene.evadeAt)/420));
        if(dodge>.01&&scene.evadeX&&!reduced){
          walker({...hero,x:hero.x+scene.evadeX*126*dodge,y:hero.y-38*dodge,
            face:scene.evadeX<0?'left':'right',moving:true,steps:130},258);
        }else{
          walker(hero,258);
          if(dodge>.01)light(hero.x,hero.y-152,182,'#87e8f4',.48*dodge);
        }
        if(q.boy==='thread'){
          const x=hero.x+(hero.x>762?-81:81),y=hero.y-131+7*Math.sin(t*.003);
          light(x,y-42,110,'#ffd479',.56);actor(art.boat,x,y,83,false,false);
        }
        if(hurt)light(hero.x,hero.y-103,156,'#f45631',.55*hurt);
      });
      if(ned)body(ned.y,()=>{
        const sprite=ned.moving?art[Math.floor(ned.steps/55)%2?'stride-a':'stride-b']:art.ned;
        actor(sprite,ned.x,ned.y,188,ned.face==='left');
      });
      bodies.sort((a,b)=>a.y-b.y).forEach(item=>item.paint());
      if(id==='nest'&&q.boy==='awake'&&now-scene.returnAt<1080){
        // The light the hero carried returns to the boat in Ned's hands.
        const u=reduced?1:Math.min(1,(now-scene.returnAt)/690);
        const x=670*u+(hero.x+81)*(1-u),y=564*u+(hero.y-176)*(1-u)-78*Math.sin(Math.PI*u);
        const strength=Math.min(1,(1080-(now-scene.returnAt))/400);
        light(x,y,103,'#ffae3d',strength*.72);light(x,y,27,'#fff6c9',strength);
      }
    }
    ctx.restore();
  }
  return draw;
}
