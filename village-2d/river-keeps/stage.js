import {other} from './journal.js?v=quay1';

const frames={
  fire:[495,782,1.36],table:[595,926,1.56],prints:[361,1148,2],
  ferry:[382,735,1.65],net:[666,991,1.65],mesh:[833,778,1.75],knot:[434,576,1.75],
  reeds:[668,505,1.72],arch:[734,444,1.57],hands:[470,411,2.02],steps:[672,460,1.46],
  cart:[248,713,1.79],wheel:[766,439,1.58],rill:[301,652,1.89],stone:[475,683,1.27],
  friends:[546,666,1.44],sing:[631,621,1.27],ring:[518,779,1.58],
  left:[217,582,1.54],right:[803,582,1.54],voice:[510,598,1.1],lure:[506,580,1.11]
};
const bounded=(n,max=1)=>Math.max(0,Math.min(max,n));
export function camera(s){
  const {focus,film,reduced}=s;
  if(film?.id==='undertow'){
    // One fixed view fits both landings and leaves headroom for the bubbles.
    if(reduced)return {x:78,y:0,z:1.18};
    const u=bounded((film.time-4.9)/3.3);
    return {x:116+240*u,y:0,z:1.55};
  }
  let [cx,cy,z]=frames[focus]||[512,768,1];
  // Leave space over the mimic's hood, even with the small phone's
  // two-line bubble. Its feet are part of the clue.
  if(s.speaker==='voice'&&s.q.revealed&&(focus==='left'||focus==='right'))cy=520;
  if(focus==='street'&&!reduced){
    const u=bounded((film?.time??7)/6.4);
    cx=250+560*u;cy=605-90*u;z=1.83;
  }
  return {x:bounded(cx-512/z,1024-1024/z),y:bounded(cy-768/z,1536-1536/z),z};
}
export function point(cam,x,y){
  return {x:(x-cam.x)*cam.z/1024,y:(y-cam.y)*cam.z/1536};
}

function track(path,time){
  for(let i=1;i<path.length;i++){
    const [a,x,y]=path[i-1],[b,u,v]=path[i];
    if(time<=b){
      const t=bounded((time-a)/(b-a));
      return [x+(u-x)*t,y+(v-y)*t];
    }
  }
  return path.at(-1).slice(1);
}
export const street=[[0,115,632],[1.8,310,681],[3.3,489,644],[4.67,664,622],[5.2,735,586],
  [5.8,750,544],[6.63,801,501],[7.3,822,452]];
export const windows=[
  [0,123,550,23,34],[.8,230,610,18,25],[1.4,355,569,17,27],[1.65,384,569,13,26],
  [2.45,475,595,12,20],[3.3,879,581,12,22],[3.59,853,581,11,22],[3.93,947,549,15,31],
  [4.8,717,500,10,15],[5.58,905,409,9,22],[6.01,949,395,13,20]
];
const steps=[[0,508,411],[.86,706,411],[1.15,759,440],[2.28,863,630],[2.78,947,631]];
export const archX=side=>side==='left'?176:846;
export const poolX=side=>side==='left'?112:912;
export function heroHeight(s){
  const y=s.hero.y;
  return s.id==='cottage'?249:s.id==='city'?218:
    s.id==='sluice'?153+bounded((y-469)/805)*68:178+bounded((y-480)/832)*55;
}
// The eel strikes the exact spot where Ned stood. The clasped-hand
// cutout faces left, so the girl on the right can haul him backwards.
function undertow(s,add){
  const elapsed=s.film?.id==='undertow'?s.film.time:0;
  const t=s.reduced?Math.floor(elapsed*2)/2:elapsed;
  const stride=offset=>!s.reduced&&Math.floor(t*7+offset)%2;
  const ripple=bounded((t-1.6)/.62);
  if(t<3.8){
    const [x,y]=track([[0,268,641],[1.5,280,548],[2.25,280,502],[2.8,280,534],[3.8,267,645]],t);
    add(stride(0)?'fin':'eel',x,y+43,84,{flat:true,alpha:.45+.55*ripple,angle:-1.37});
  }
  if(t<1.5){
    add('flinch',280,506,158,{key:'ned'});
    const reach=s.reduced?0:Math.max(0,1-t/1.35);
    add('shield',414+54*reach,493-35*reach,206,{flip:true,key:'girl'});
  }else if(t<3){
    const pull=bounded((t-1.55)/.76);
    add('grip',341+113*pull,503-87*pull,205,{flip:true});
  }else{
    const run=(key,start,x,y,h,a,b)=>{
      const u=bounded((t-start)/2.35);
      if(u===1)return;
      const [px,py]=track([[0,x,y],[.51,697,383],[.83,868,316],[1,889,220]],u);
      add(t<=start?(key==='ned'?'flinch':'nera'):stride(1)?a:b,px,py,h*(1-.38*u),
        {key,alpha:bounded((1-u)*7)});
    };
    run('girl',5,514,408,204,'run','race');
    run('ned',5.65,392,419,158,'stride-a','stride-b');
  }
  if(t<=5.2)add('crouch',216,353,74,{key:'moss'});
  else if(elapsed<8.6){
    const [x,y]=track([[5.2,216,353],[6.5,489,389],[7.8,839,316],[8.6,890,224]],t);
    add(stride(2)?'bound':'sprint',x,y,75-10*(t-5.2),{key:'moss',alpha:bounded((8.6-t)*4)});
  }
}
function bodies(s,add,t){
  const {q,film,pose,reduced}=s;
  const elapsed=film?.time||0,beat=film?.id;
  const girl=(id,x,y,h,flip=false,alpha=1)=>add(id,x,y,h,{flip,alpha,key:'girl'});
  const ned=(id,x,y,h,alpha=1)=>add(id,x,y,h,{alpha,key:'ned'});
  if(s.id==='sluice'&&!q.down){
    if(pose==='grip'||beat==='pull'){
      const run=beat==='pull',u=reduced?Math.floor(elapsed*2)/2:elapsed;
      const [x,y]=track(steps,u),bob=run&&!reduced?Math.abs(Math.sin(t*15))*6:0;
      const scale=run?.99-.18*bounded(u/2.8):1;
      add(run&&u>.16?'pull':'grip',x,y-bob,214*scale,{alpha:1-bounded((u-2.44)/.31)});
    }else{
      girl('nera',375,410,202);
      ned(q.hush||pose==='hush'?'signal':'ned',514,417,157);
    }
  }
  if(s.id==='gallery'&&!q.gone){
    const start=beat==='chase',afraid=start||q.call||pose==='fear'||pose==='answer';
    const at=reduced?Math.floor(elapsed*2)/2:elapsed;
    const line=(x,y,delay,len)=>track([[delay,x,y],[delay+len*.6,836,670],[delay+len,950,548]],at);
    const bob=offset=>reduced?0:5*Math.abs(Math.sin(at*16+offset));
    const stride=(d)=>Math.floor((at+d)*7)%2;
    if(start){
      if(at<1.39){
        const [x,y]=line(722,824,0,1.31);
        add(stride(0)?'sprint':'bound',x,y-bob(1),88-at*16,{alpha:bounded((1.39-at)*4),key:'moss'});
      }
      if(at>.7){
        if(at<2.95){
          const [x,y]=track([[.7,409,811],[1.2,567,874],[1.74,761,785],[2.4,892,638],[2.9,950,548]],at);
          ned(stride(.1)?'stride-a':'stride-b',x,y-bob(2),173-at*15,bounded((2.95-at)*4));
        }
      }else ned('flinch',404,811,164);
      if(at>1.29){
        if(at<3.48){
          const [x,y]=track([[1.29,551,788],[1.94,672,784],[2.69,832,698],[3.41,950,548]],at);
          girl(stride(.23)?'run':'race',x,y-bob(4),233-at*19,false,bounded((3.48-at)*4));
        }
      }else girl('shield',551,788,213);
    }else{
      const jump=afraid&&!reduced?bounded(1-(t-s.poseAt)*2.8)*13:0;
      ned(afraid?'flinch':'ned',409-jump,811,166);
      girl(afraid?'shield':'nera',556-jump,788,211);
      add(afraid?'crouch':'moss',722-jump,824,afraid?80:138,{key:'moss'});
    }
  }
  if(s.id==='city'&&(beat==='street'||q.done)){
    const u=beat==='street'?(reduced?Math.floor(elapsed*1.55)/1.55:elapsed):7.3;
    // The fixed reduced-motion shot has no tracking zoom.
    const stride=Math.floor(u*7)%2,scale=(reduced?1.34:1)*(1-.39*bounded((u-3)/4.3));
    const [x,y]=track(street,u),[a,b]=track(street,u-.3),[c,d]=track(street,u-.59);
    add(stride?'bound':'sprint',x,y,20*scale);
    add(stride?'stride-a':'stride-b',a,b,45*scale,{alpha:bounded((u-.18)*6)});
    add(stride?'run':'race',c,d,52*scale,{alpha:bounded((u-.46)*6)});
    add('lamp',a+14*scale,b-scale*(10+(reduced?0:Math.sin(t*12)*2)),27*scale,{flat:true,key:'lantern',depth:b+2});
  }
}

// Feet determine draw order, including during a rush, dodge or retreat.
// Actors carry their own transparent pixels. Floor decals are a separate pass.
export function actors(s){
  const {q,id,pose,hero,reduced,film}=s,t=s.time,age=film?.time||0,beat=film?.id;
  const list=[],add=(id,x,y,h,opts={})=>list.push({id,key:id,x,y,h,depth:y,...opts});
  if(id==='cottage'){
    const bow=pose==='grief'||pose==='note';
    add(bow?'worry':'toma',247,906,bow?287:302,{key:'toma'});
    add('table',700,1085,267);
  }
  if(id==='bank'){
    add('ferry',316,837,254,{flip:pose==='rope'});
    add('net',753,1157,270,{flip:pose==='net'});
  }
  bodies(s,add,t);
  if(id==='quay'){
    add('brass',354,807,159,{angle:s.film?.id==='raise'&&!reduced?s.film.time*4:0});
    if(!q.trail||beat==='undertow')undertow(s,add);
  }
  if(id==='mine'){
    if(s.crowned)add(pose==='hide'?'hide':'crowned',234,697,pose==='hide'?129:158,{key:'rill'});
    const f=q.fight,surge=Math.max(0,1-(t-s.hitAt)/.48);
    const won=beat==='ram',u=won?bounded((age-.56)/.63):0;
    const attack=f&&(surge>0||f.beat===3);
    if(q.route!=='rails'||won){
      const swing=attack&&f.beat===3?(f.roll%2?-1:1):0;
      const bounce=reduced?0:(surge*120+u*-184);
      add(attack?'claw':'stone',471+swing*46,624+bounce,attack?366:327,{flip:swing<0,alpha:1-u,key:'stone'});
    }
    if(f||won){
      const cars=won||f.beat>=3?2:1;
      for(let i=0;i<cars;i++){
        const travel=won?bounded(age/1.19):0;
        const y=982+176*i-travel*569;
        add(f?.beat===0?'empty':'cart',458,y,156+i*13-39*travel,{alpha:1-u});
      }
    }
  }
  if(id==='echo'){
    const from=archX(q.voice),to=archX(other(q.voice)),left=q.voice==='left';
    if(!q.revealed&&beat!=='snare'){
      add('toma',from,459,177,{key:'voice',alpha:.82,flip:!left,flat:true});
    }else{
      const snatch=beat==='snare',reveal=beat==='steal',lure=beat==='lure',shatter=beat==='shatter';
      const u=reduced?(age>.56?1:0):bounded(age/1.12);
      const toward=snatch?0:reveal?u:1;
      const reflection=q.lured?(lure?u:1):0;
      const attack=shatter?bounded((u-.18)*1.6):0;
      const target=to+(hero.x-(to>512?730:277))*.56;
      const x=from+(target-from)*toward+(poolX(q.voice)-target)*reflection+(hero.x-target)*attack;
      const shadow=snatch?bounded(age/.48)*122:Math.max(0,(hero.y-538)*.43);
      const y=490+shadow+(221-shadow)*reflection+(hero.y-490-shadow)*attack+(reduced?0:Math.sin(t*2.2)*5);
      add('mimic',x,y,snatch?329:270,{key:'voice',flat:true,flip:!left,alpha:1-reflection*.34});
    }
  }
  const dodge=!reduced?Math.max(0,1-(t-s.evadeAt)/.42):0;
  const battle=id==='mine'&&(q.fight||beat==='ram');
  const x=(battle?646:hero.x)+dodge*s.evade*98;
  add('hero',x,hero.y-dodge*31,heroHeight(s));
  return list.sort((a,b)=>a.depth-b.depth);
}
