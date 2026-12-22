import {lamps,weights,liftLevel} from './quay.js?v=quay1';
import {actors,camera,point,windows,archX,poolX} from './stage.js?v=quay1';
import {other} from './journal.js?v=quay1';
import {wet,depth} from './eels.js?v=keeps1';

const shared=new Set(['cottage','toma','ned','stride-a','stride-b','crowned']);
const cast={
  cottage:['toma','table','worry','lamp'],
  bank:['ferry','net','boot','paw','wool'],
  sluice:['ned','nera','signal','grip','pull','pebbles','eel','fin','paw'],
  mine:['stone','claw','pin','empty','cart','hide','crowned','bucket','cage','brass'],
  gallery:['ned','nera','moss','crouch','sprint','bound','stride-a','stride-b','run','race','flinch','shield','paw','boot'],
  echo:['toma','mimic','paw','mica','lamp'],
  quay:['deck','weight','lamp','brass','eel','fin','grip','flinch','shield','nera','run','race',
    'crouch','bound','sprint','stride-a','stride-b','boot','paw'],
  city:['sprint','bound','stride-a','stride-b','run','race','lamp']
};
export function source(id){
  return new URL(id==='nera'?'../../east-village/art/nera-standing.svg':
    (shared.has(id)?'../under-river/art/':'./art/')+id+'.svg',import.meta.url).href;
}
export async function loadRoom(id){
  const art={};
  await Promise.all([id,...cast[id]].map(name=>new Promise((ok,fail)=>{
    const img=art[name]=new Image();
    img.onload=ok;img.onerror=()=>fail(Error('Missing '+name));img.src=source(name);
  })));
  return art;
}

const tau=Math.PI*2;
function glow(ctx,x,y,r,alpha=.45,color='#ffa640'){
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,'transparent');
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function ring(ctx,x,y,r,alpha=.62,ratio=.34,color='#cdfcff',width=3){
  if(r<=0)return;
  ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;
  ctx.beginPath();ctx.ellipse(x,y,r,r*ratio,0,0,tau);ctx.stroke();ctx.restore();
}
function image(ctx,img,x,y,h,alpha=1,flip=false,angle=0){
  const w=h*img.naturalWidth/img.naturalHeight;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha=alpha;ctx.rotate(angle);
  if(flip)ctx.scale(-1,1);
  ctx.drawImage(img,-w/2,-h,w,h);ctx.restore();
}
function city(ctx,s,t){
  if(!s.q.done&&s.film?.id!=='street')return;
  const age=s.film?.id==='street'?s.film.time:9;
  for(const [when,x,y,w,h] of windows){
    if(age<when)continue;
    const a=s.reduced?1:Math.min(1,(age-when)*3.7)*(.92+.08*Math.sin(t*4+x));
    glow(ctx,x,y,w*3.4,.48*a,'#ed9340');
    glow(ctx,x,y,w*1.28,.72*a);
    const glass=ctx.createLinearGradient(x,y-h/2,x,y+h/2);
    glass.addColorStop(0,'#f69b41');glass.addColorStop(.68,'#fff0a7');glass.addColorStop(1,'#ffb043');
    ctx.save();ctx.globalAlpha=a;ctx.fillStyle=glass;
    for(const side of [-1,1]){
      const left=side===1?x+.8:x-w/2;
      ctx.fillRect(left,y-h/2,w/2-1,.42*h);
      ctx.fillRect(left,y-h*.08+1.2,w/2-1,h*.58-1.2);
    }
    ctx.restore();
  }
}
function paintWater(ctx,s,t){
  const p=s.pool,{art,reduced}=s;
  image(ctx,art.pebbles,131,1344,83);
  if(s.q.down){
    for(const [x,y,h] of [[784,545,40],[821,585,36],[871,645,39]])image(ctx,art.paw,x,y,h,.9);
  }
  for(const eel of p.eels){
    const id=Math.floor(t*5)%2?'eel':'fin';
    const height=id==='eel'?74:62;
    image(ctx,art[id],eel.x,eel.y+height/2,height,.82,eel.sign===-1);
    ring(ctx,eel.x-eel.sign*61,eel.y+6,62,.19,.16);
  }
  const peb=p.pebble;
  if(peb){
    const f=reduced?1:(p.time-peb.at)/.48;
    image(ctx,art.pebbles,peb.start.x+(peb.target.x-peb.start.x)*f,
      peb.start.y+(peb.target.y-peb.start.y)*f-Math.sin(Math.PI*f)*178,27);
  }
  for(const r of p.rings){
    const u=reduced?.61:(p.time-r.at)/1.1;
    ring(ctx,r.x,r.y,r.size*(.35+u),.93*(1-u));
    ring(ctx,r.x,r.y,r.size*(.15+u),.73*(1-u));
  }
  if(p.budget)ring(ctx,p.noise.x,p.noise.y,105+Math.sin(t*7)*11,.54);
}
function echo(ctx,s,t){
  const {q,art}=s,real=other(q.voice);
  const step=Math.sin(t*2.5);
  for(const side of ['left','right']){
    const x=poolX(side),sign=side==='left'?1:-1;
    for(const [dx,y,h] of [[82,684,43],[110,629,39],[108,570,35],[69,519,32]]){
      const at=x+sign*dx;
      if(side===real)glow(ctx,at,y-10,h,.36,'#8effec');
      image(ctx,art.paw,at,y,h,.87,sign===1,sign*.08);
    }
    if(side===real){
      for(let i=0;i<3;i++){
        const u=(t*.55+i/3)%1;
        ring(ctx,x,726,22+u*98,.85*(1-u*.92),.34,'#a7ffed',4);
      }
    }
  }
  if(q.revealed&&q.oil&&!q.mica){
    glow(ctx,641,1030,66,.53+step*.25,'#bdfaff');image(ctx,art.mica,637,1059,70);
  }
  const miss=s.film?.id==='shatter';
  if(q.lured||miss){
    const target=poolX(miss?other(q.voice):q.voice);
    const u=(!s.reduced&&s.film&&['lure','shatter'].includes(s.film.id))?Math.min(1,s.film.time/.48):1;
    const x=s.hero.x+(target-s.hero.x)*u,y=s.hero.y-78+(710-s.hero.y+78)*u;
    const a=miss?Math.max(.04,1-s.film.time):.91;
    image(ctx,q.oil?art.mica:art.lamp,x,y+27,72,a);
    glow(ctx,x,y,117,a,q.oil?'#93ebff':'#ffc454');
  }
  if(!q.tapped||s.focus==='ring'||s.pose==='ring'){
    ring(ctx,507,820,96,.46,.44,'#ddc497',3);
    ring(ctx,507,820,84,.58,.44,'#e0c282',2);
  }
}
function quay(ctx,s,t){
  const {art,q,film}=s;
  for(let i=0;i<lamps.length;i++){
    const [,x,y,h]=lamps[i];
    if(i<s.lit){
      glow(ctx,x,y-h*.26,h*1.76,.46);
      glow(ctx,x,y-h*.26,h*.67,.83+.05*Math.sin(t*4+i));
      image(ctx,art.lamp,x,y,h);
    }else{
      ctx.save();ctx.filter='grayscale(1) brightness(.42)';
      image(ctx,art.lamp,x,y,h,.76);ctx.restore();
    }
  }
  const tug=s.pose==='tug'&&!s.reduced?Math.min(1,(s.time-s.poseAt)/.55):1;
  const level=film?.id==='raise'&&!s.reduced?Math.min(1,film.time):liftLevel(q)*tug;
  // The deck starts underwater. Its top rises to the lip of the far bank.
  ctx.save();
  ctx.globalAlpha=.19+.81*level;
  ctx.drawImage(art.deck,475,473+94*(1-level),270,322-94*(1-level));
  ctx.restore();
  if(level<1){
    for(let i=0;i<3;i++)ring(ctx,610,607+42*i,85+9*Math.sin(t*2+i),.47,.12);
    glow(ctx,354,721,154,.36);
  }
  if(q.trail&&film?.id!=='undertow'){
    for(const [x,y] of [[455,420],[585,396],[715,363],[839,326]]){
      image(ctx,art.boot,x-12,y,50,.92,false,1);
      image(ctx,art.boot,x+22,y+21,39,.94,false,1);
      image(ctx,art.paw,x+52,y+45,34,.97);
    }
  }
  if(s.pose==='rig'||s.pose==='tug'){
    // Lines attach to the centres of the live, pressable iron weights.
    for(const [i,n] of weights.entries()){
      const x=1024*(.17+.22*i),end=1536*(q.weights?.includes(n) ? .83 : .69);
      ctx.save();ctx.lineWidth=8;ctx.strokeStyle='#1f1712';
      ctx.beginPath();ctx.moveTo(x,939);ctx.lineTo(x,end);ctx.stroke();
      ctx.lineWidth=4;ctx.strokeStyle='#b69257';ctx.setLineDash([8,3]);ctx.stroke();ctx.restore();
      image(ctx,art.brass,x,968,69);
    }
  }
}
function floor(ctx,s,t){
  const {art,id,q}=s;
  ctx.drawImage(art[id],0,0,1024,1536);
  if(id==='cottage'&&!q.promise){
    image(ctx,art.lamp,372,533,87);glow(ctx,372,507,62,.36);
  }
  if(id==='bank'){
    for(const [x,y,angle] of [[251,1291,.43],[285,1235,.61],[364,1185,.45],[385,1121,.38]])
      image(ctx,art.boot,x,y,70,.73,false,angle);
    for(const [x,y] of [[264,1259],[345,1178],[425,1095]])image(ctx,art.paw,x,y,53,.86,false,.4);
    image(ctx,art.wool,405,641,q.thread==='ferry'?48:72,.98);
    image(ctx,art.wool,903,867,q.thread==='net'?52:76,.98,true);
    image(ctx,art.wool,575,513,51,.84,true);
    if(q.reeds)for(const [x,y] of [[656,582],[723,541],[779,494]])image(ctx,art.paw,x,y,33,.95);
  }
  if(id==='sluice')paintWater(ctx,s,t);
  if(id==='mine'){
    if(!q.pin&&!q.route){
      glow(ctx,98,781,53,.38+.22*Math.sin(t*3));
      image(ctx,art.pin,98,807,70);
    }
    if(q.oil){
      const turning=s.film?.id==='hoist';
      const at=turning?Math.min(1,s.film.time/1.45):q.route==='side'?1:0;
      const u=s.reduced?Math.round(at):at,angle=(q.loaded?.53:0)+u*5.2;
      image(ctx,art.bucket,657,(q.loaded?429:315)-u*168,461);
      ctx.save();ctx.translate(940,332);ctx.scale(.78,1);ctx.rotate(angle);
      image(ctx,art.brass,0,50,100);ctx.restore();
      image(ctx,art.pin,943,352,43,.95);
      if(q.route==='side'){
        glow(ctx,832,366,123,.44,'#aaeecb');
        image(ctx,art.cage,835,215+u*212,231,Math.min(1,u*3));
      }
    }
    if(q.route==='rails')glow(ctx,461,330,107,.4);
  }
  if(id==='gallery'&&q.gone){
    for(const [x,y] of [[746,802],[804,724],[866,657],[914,588]]){
      glow(ctx,x,y,55,.25,'#8ad9ff');image(ctx,art.paw,x,y,42,.91);
      image(ctx,art.boot,x-61,y+12,51,.8,false,.59);
    }
  }
  if(id==='echo')echo(ctx,s,t);
  if(id==='city')city(ctx,s,t);
  if(id==='quay')quay(ctx,s,t);
}
function effects(ctx,s,t){
  const {hero,id}=s;
  if(id==='sluice'&&wet(hero)){
    ring(ctx,hero.x,hero.y,43+4*Math.sin(t*6),.6,.22);
    ring(ctx,hero.x,hero.y+2,60,.34,.24);
  }
  for(const {x,y,at,color} of s.pulses){
    const u=s.reduced?.52:(s.time-at)/.64;
    if(u<0||u>=1)continue;
    ring(ctx,x,y,32+u*136,1-u,.62,color,5);
    glow(ctx,x,y,94,.45*(1-u),color);
  }
}

export function painter(canvas,atlas){
  const ctx=canvas.getContext('2d',{alpha:false}),appearance=window.WillowmereAppearance;
  return function draw(s){
    const cam=camera(s),t=s.reduced?0:s.time,players=actors(s);
    ctx.setTransform(canvas.width*cam.z/1024,0,0,canvas.height*cam.z/1536,0,0);
    ctx.translate(-cam.x,-cam.y);
    floor(ctx,s,t);
    for(const a of players){
      const {x,y,h,id}=a;
      if(id==='hero'){
        const {face,steps,moving}=s.hero;
        const row=face==='up'?2:face==='down'?0:1;
        const frame=appearance.stride(steps,h,moving&&!s.reduced);
        // Lower only the walker into the water. The scene remains a single
        // background pass, with wakes drawn over the boot line afterwards.
        const water=s.id==='sluice'&&wet(s.hero);
        const sink=water?depth(s.hero)*h*.22:0;
        if(water){
          ctx.save();ctx.beginPath();ctx.moveTo(x-h,y-h);
          ctx.lineTo(x+h,y-h);ctx.lineTo(x+h,y);
          for(let i=10;i>=-10;i--)ctx.lineTo(x+i*h/10,y+2*Math.sin(t*4+i));
          ctx.closePath();ctx.clip();
        }
        appearance.draw(ctx,{x,y:y+sink,face,row,frame,height:h,fallback:atlas,grounded:true});
        if(water)ctx.restore();
        continue;
      }
      const img=s.art[id];
      const w=h*img.naturalWidth/img.naturalHeight;
      if(!a.flat&&(a.alpha==null||a.alpha>.45))appearance.floorContact(ctx,x,y-3,w*.49,.18,.6);
      // A nearby figure can hide the entire walker behind its coat. Keep
      // the hero legible on that short stretch, as in Chain Court.
      const behind=!s.film&&!s.q.fight&&s.id!=='city'&&!a.flat&&id!=='table'&&s.hero.y<y&&y-s.hero.y<h*.65;
      const fade=behind?Math.min(1,.51+Math.abs(s.hero.x-x)/w):1;
      if(a.angle){
        ctx.save();ctx.translate(x,y-h/2);ctx.rotate(a.angle);
        image(ctx,img,0,h/2,h,(a.alpha??1)*fade,a.flip);ctx.restore();
      }else image(ctx,img,x,y,h,(a.alpha??1)*fade,a.flip);
      if(id==='lamp')glow(ctx,x,y-h*.28,44+4*Math.sin(t*7),.87,'#ffb53f');
      if(id==='mimic')glow(ctx,x,y-h*.61,54,.25+.15*Math.sin(t*5));
    }
    effects(ctx,s,t);
    if(!s.speaker)return;
    if(s.speaker==='song')return point(cam,889,476);
    const a=players.find(p=>p.key===s.speaker);
    if(a){
      // Pair shots need room for the taller listener's head as well.
      const beside=s.speaker==='ned'&&['gallery','quay'].includes(s.id)?players.find(p=>p.key==='girl'):null;
      return point(cam,a.x,beside?beside.y-beside.h:a.y-.97*a.h);
    }
    if(s.speaker==='voice')return point(cam,archX(s.q.voice),330);
  };
}
