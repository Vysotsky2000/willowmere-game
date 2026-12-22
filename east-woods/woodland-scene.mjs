import {torchMotion,torchContour,castShadow,battleMotion} from './woodland-effects.mjs';
import {world,point,points,stops,navigable,distance} from './trail-layout.mjs';
import {zone,sample,finishLine} from './lantern-run.mjs';

const face=window.WillowmereAppearance,travel=window.WillowmereWoodlandTravel;
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxes={
  cross:[18,126,708,459],mossback:[740,109,810,511],fenlight:[1580,41,556,634]
};
const wildBoxes={thornboar:[0,0,300,300],gloamowl:[300,0,300,300],briarhart:[600,0,300,300]};
const locals=['cross','mossback','fenlight'];
// Traced front parapets, not the whole stone deck. Coordinates are from the
// original 1597 × 985 painting, including the raised near-side caps.
const nearRails=[
 {polygon:[[630,151],[638,144],[642,132],[650,126],[660,126],[666,137],[669,145],[694,145],[724,147],[758,146],[785,147],[803,145],[807,137],[808,130],[818,130],[829,139],[832,152],[831,169],[813,176],[804,166],[777,163],[741,162],[708,163],[675,163],[665,170],[651,174],[638,171]],bounds:[609,93,855,174]},
 {polygon:[[600,744],[613,737],[619,729],[628,728],[639,731],[644,741],[650,743],[677,743],[707,744],[738,744],[770,744],[788,741],[790,730],[796,725],[807,726],[816,738],[817,756],[807,766],[794,761],[782,757],[754,757],[725,756],[691,757],[661,758],[643,759],[636,768],[625,767],[613,764]],bounds:[583,683,840,767]}
];

const nooks={cross:[76,-5],mossback:[64,3],fenlight:[-80,6]};
const fern=[28,119,570,424],hazel=[615,676,614,502];
const leaves={
  'lane-fern':fern,'fork-fern':fern,'bank-bracken':fern,
  'shelf-juniper':hazel,'east-sapling':hazel,
  'slate-spruce':[70,604,495,615],'glade-blossom':[652,25,541,534]
};
const undergrowth=[
  ['lane-fern',124,472,42],['fork-fern',169,465,35],['slate-spruce',264,468,103],
  ['lane-fern',288,425,40],['shelf-juniper',381,304,58],['fork-fern',481,247,53],
  ['glade-blossom',509,213,50],['bank-bracken',580,169,44],['lane-fern',853,173,38],
  ['shelf-juniper',948,208,46],['fork-fern',1048,306,39],['glade-blossom',1067,372,45],
  ['east-sapling',1146,339,97],['bank-bracken',1041,506,46],['fork-fern',1140,686,50],
  ['shelf-juniper',1204,753,49],['lane-fern',1321,714,42],['glade-blossom',1415,466,39],
  ['lane-fern',1507,432,41],['bank-bracken',1457,450,44],['slate-spruce',1498,583,118],
  ['shelf-juniper',1389,674,45],['lane-fern',1014,786,40],['fork-fern',845,786,43],
  ['bank-bracken',589,765,51],['lane-fern',538,720,32],['bank-bracken',465,683,42],
  ['shelf-juniper',362,637,54],['glade-blossom',296,575,51],['fork-fern',282,558,47],
  ['east-sapling',478,542,107],['fork-fern',565,486,34],['lane-fern',398,459,44]
].map(([name,x,y,h])=>({name,...point(x,y),h})).filter(p=>!navigable(p));
undergrowth.push({name:'sign',...point(113,402),h:54});
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

async function load(src){
  const img=new Image();
  img.decoding='async';img.src=src;
  await img.decode();
  if(!img.naturalWidth)throw Error('Missing woodland art');
  // Rasterize the project's SVG transports just once at native resolution.
  // Alpha is preserved; no map region is ever used as a foreground mask.
  if(!src.endsWith('.svg'))return img;
  const c=document.createElement('canvas');
  c.width=img.naturalWidth;c.height=img.naturalHeight;
  c.getContext('2d').drawImage(img,0,0);
  return c;
}
function glow(g,x,y,r,colour){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,colour);light.addColorStop(1,'#ffb94500');
  g.fillStyle=light;g.fillRect(x-r,y-r,2*r,2*r);
}
function shadow(g,x,y,w,h){
  g.fillStyle='#160f096e';g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill();
}
function pip(g,x,y,r,fill){
  g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
}
function bubble(g,x,y,label,left,right,top){
  g.save();
  g.font='bold 15px Georgia, serif';g.textAlign='center';g.textBaseline='middle';
  const half=g.measureText(label).width/2+12;
  const cx=clamp(x,left+half+6,right-half-6),cy=y-31;
  if(cy>top+95){
    g.beginPath();g.roundRect(cx-half,cy-15,2*half,30,10);
    g.strokeStyle='#86683b';g.lineWidth=1.5;g.fillStyle='#fff0c8';g.fill();g.stroke();
    const base=clamp(x,cx-half+9,cx+half-9);
    g.beginPath();g.moveTo(base-6,cy+13);g.lineTo(x,y-5);g.lineTo(base+6,cy+13);g.fill();
    g.fillStyle='#342615';g.fillText(label,cx,cy+1);
  }
  g.restore();
}
export async function woodlandScene(canvas){
  const g=canvas.getContext('2d',{alpha:false});
  const urls={map:'trails.svg',atlas:'creatures.svg',wild:'wild-creatures.svg',foliage:'foliage.svg',sign:'/west-forest/bridle-sign.svg',
    pony:'/west-forest/pony.svg',fallback:'/assets/hero-walk-painterly-v1.webp'};
  const art=Object.fromEntries(await Promise.all(Object.entries(urls).map(async([id,url])=>[id,await load(url)])));
  // Render the very same painting into a permanent dark, cool-toned map.
  // The original painting is revealed in the moving torch pool, not replaced
  // with an opaque black vignette over every detail.
  const darkMap=document.createElement('canvas');darkMap.width=art.map.width;darkMap.height=art.map.height;
  const dark=darkMap.getContext('2d');
  dark.drawImage(art.map,0,0);
  dark.globalCompositeOperation='multiply';dark.fillStyle='#263747';dark.fillRect(0,0,darkMap.width,darkMap.height);
  dark.globalCompositeOperation='source-over';
  const lightLayer=document.createElement('canvas'),lg=lightLayer.getContext('2d');
  const maskLayer=document.createElement('canvas'),mg=maskLayer.getContext('2d');
  let camera={left:0,top:0,scale:1};
  function portrait(id){
    const c=document.createElement('canvas');c.width=420;c.height=280;c.className='portrait';
    c.setAttribute('aria-hidden','true');
    const [x,y,w,h]=boxes[id]??wildBoxes[id],k=Math.min(410/w,268/h);
    c.getContext('2d').drawImage(wildBoxes[id]?art.wild:art.atlas,x,y,w,h,(420-w*k)/2,(280-h*k)/2,w*k,h*k);
    return c;
  }
  function chart(p){
    const c=document.createElement('canvas');c.width=920;c.height=568;c.className='chart';
    c.setAttribute('aria-label','East Woods. You are the blue dot. Choose a numbered trail below.');
    const m=c.getContext('2d'),scale=c.width/world.width;
    m.drawImage(art.map,0,0,c.width,c.height);
    m.fillStyle='#08161940';m.fillRect(0,0,c.width,c.height);
    m.font='bold 30px Georgia,serif';m.textAlign='center';m.textBaseline='middle';
    stops.forEach(({at},i)=>{
      const x=points[at].x*scale,y=points[at].y*scale;
      pip(m,x,y,23,'#ffe7ac');pip(m,x,y,20,'#142d27');
      m.fillStyle='#ffe7ac';m.fillText(String(i+1),x,y+1);
    });
    let x=p.x*scale,y=p.y*scale;
    if(stops.some(s=>distance(p,points[s.at])*scale<32))y+=32;
    pip(m,x,y,14,'#163343');pip(m,x,y,10,'#93e4ff');
    return c;
  }
  function creature(id,x,y,h,right,jump=0,pose=null){
    const box=boxes[id]??wildBoxes[id],w=h*box[2]/box[3];
    shadow(g,x,y+1,w*.39*(1-jump/Math.max(1,h)*.24),h*.10);
    g.save();g.translate(x,y-jump);if(right)g.scale(-1,1);
    if(pose){g.rotate(pose.turn);g.scale(pose.scaleX,pose.scaleY);}
    if(id==='fenlight')glow(g,-w*.16,-h*.43,h*.93,'#e7d04a6a');
    if(id==='gloamowl'&&pose&&!still){
      // Three overlapping sections of the painted owl. Flex the actual
      // wings about their shoulders independently of the central torso.
      const k=w/300,ky=h/300,ox=-w/2,oy=-h;
      const drawWing=(sx,span,pivot,angle)=>{
        g.save();g.translate(ox+pivot*k,oy+149*ky);g.rotate(angle);
        g.drawImage(art.wild,300+sx,0,span,300,(sx-pivot)*k,-149*ky,span*k,h);
        g.restore();
      };
      drawWing(0,122,111,pose.wing);
      drawWing(178,122,189,-pose.wing);
      g.drawImage(art.wild,407,0,86,300,ox+107*k,oy,86*k,h);
    }else g.drawImage(wildBoxes[id]?art.wild:art.atlas,...box,-w/2,-h,w,h);
    if(id==='cross')glow(g,w*.27,-h*.62,h*.75,'#ffcf6996');
    g.restore();
  }
  function drawHero(p,bob){
    const {x,y,mounted,face:dir,stride,moving}=p;
    shadow(g,x,y+2,mounted?26:10,mounted?8:4);
    if(mounted){
      const pose=travel.riderPose(p);
      g.save();g.translate(x,y-bob);if(pose.face==='right')g.scale(-1,1);
      g.rotate(bob*.009);
      g.drawImage(art.pony,-33.48,-62,66.96,62);g.restore();
      face.draw(g,{...pose,y:pose.y-bob,height:49.6,fallback:art.fallback});
    }else{
      const row=dir==='up'?2:dir==='down'?0:1,frame=face.stride(stride,49.6,moving);
      face.draw(g,{x,y,face:dir,row,frame,height:49.6,grounded:true,laneFooting:true,fallback:art.fallback});
    }
  }
  function atCreature(p){
    for(const id of locals){
      const spot=points[id],[dx,dy]=nooks[id];
      const half=id==='cross'?29:id==='mossback'?43:30;
      const y=spot.y+dy-(id==='cross'?17:id==='mossback'?26:40);
      if(Math.abs(p.x-spot.x-dx)<=half&&Math.abs(p.y-y)<=half)return id;
    }
  }
  function draw(hero,now,{run,battle,mode,goal}){
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(1.7,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    const s=Math.max(w/world.width,h/world.height,battle?1.26:run?.83:clamp(w/416,.84,1.08));
    const wide=w/s,high=h/s;
    const battleDir=battle?.kind==='fenlight'||battle?.kind==='gloamowl'?-1:1;
    const portrait=h>=520;
    const left=clamp(hero.x+(battle?battleDir*42:0)-wide*(battle&&!portrait?.26:.5),0,world.width-wide);
    const top=clamp(hero.y-high*(battle&&portrait?.43:.5),0,world.height-high);
    camera={left,top,scale:s};
    const right=left+wide,bottom=top+high;
    const visible=(p,pad=115)=>p.x>left-pad&&p.x<right+pad&&p.y>top-pad&&p.y<bottom+pad;
    const time=still?0:now*.001;
    const pose=battle?battleMotion(battle,still):null;
    const paintedHero=pose?{...hero,x:hero.x+battleDir*pose.heroAdvance,y:hero.y+pose.heroSide,
      face:battleDir>0?'right':'left',moving:!!pose.heroAdvance,stride:hero.stride+Math.abs(pose.heroAdvance)*2}:hero;
    g.setTransform(ratio*s,0,0,ratio*s,-left*ratio*s,-top*ratio*s);
    g.imageSmoothingQuality='medium';
    const feet=Math.round(hero.x)+','+Math.round(hero.y);
    if(canvas.dataset.feet!==feet)canvas.dataset.feet=feet;
    const light=torchMotion(travel.flame(paintedHero,hero.mounted),mode==='moonlit'?115:148,time,still);
    g.drawImage(darkMap,0,0,world.width,world.height);
    const lw=Math.ceil(w*ratio),lh=Math.ceil(h*ratio);
    if(lightLayer.width!==lw||lightLayer.height!==lh){lightLayer.width=lw;lightLayer.height=lh;maskLayer.width=lw;maskLayer.height=lh;}
    lg.setTransform(ratio*s,0,0,ratio*s,-left*ratio*s,-top*ratio*s);
    lg.globalCompositeOperation='source-over';lg.clearRect(left,top,wide,high);
    lg.drawImage(art.map,0,0,world.width,world.height);
    mg.setTransform(ratio*s,0,0,ratio*s,-left*ratio*s,-top*ratio*s);
    mg.clearRect(left,top,wide,high);
    const radius=light.radius;
    mg.save();mg.translate(light.x,light.y);mg.rotate(.29+.17*Math.sin(light.phase));
    mg.scale(1.10+.045*Math.sin(light.phase*1.9),.91+.045*Math.cos(light.phase*1.5));
    const torch=mg.createRadialGradient(0,0,15,0,0,radius);
    for(const [f,a] of [[0,1],[.20,1],[.42,.78],[.66,.25],[.85,.06],[1,0]])torch.addColorStop(f,'rgba(255,255,255,'+Math.min(1,a*light.brightness)+')');
    mg.fillStyle=torch;
    // A soft scalloped edge: the radiating gradient fades before the ragged
    // perimeter of the pool, avoiding a mechanically perfect circle.
    mg.beginPath();
    for(let i=0;i<48;i++){
      const a=i/48*Math.PI*2,r=radius*torchContour(a,light.phase);
      const x=Math.cos(a)*r,y=Math.sin(a)*r;
      if(i)mg.lineTo(x,y);else mg.moveTo(x,y);
    }
    mg.closePath();mg.fill();mg.restore();
    // Grounded foliage and signposts throw soft, branching shadows away from
    // the torch. The light mask alone is cut; navigation and art stay intact.
    mg.save();mg.globalCompositeOperation='destination-out';mg.filter='blur(1.6px)';
    for(const obj of undergrowth){
      const o={x:obj.x,y:obj.y-obj.h*.30,h:obj.h};
      const sh=castShadow(light,o);if(!sh)continue;
      const {near,far,nx,ny,half,farHalf,strength}=sh;
      const fade=mg.createLinearGradient(near.x,near.y,far.x,far.y);
      fade.addColorStop(0,'rgba(0,0,0,'+strength+')');
      fade.addColorStop(.57,'rgba(0,0,0,'+(strength*.7)+')');
      fade.addColorStop(1,'rgba(0,0,0,0)');
      mg.fillStyle=fade;mg.beginPath();
      mg.moveTo(near.x+nx*half,near.y+ny*half);
      mg.lineTo(far.x+nx*farHalf,far.y+ny*farHalf);
      mg.lineTo(far.x-nx*farHalf,far.y-ny*farHalf);
      mg.lineTo(near.x-nx*half,near.y-ny*half);mg.closePath();mg.fill();
    }
    mg.restore();
    const lamp=point(1494,268);
    if(visible(lamp,120)){
      const pool=mg.createRadialGradient(lamp.x,lamp.y,4,lamp.x,lamp.y,85);
      pool.addColorStop(0,'rgba(255,255,255,.96)');pool.addColorStop(.4,'rgba(255,255,255,.66)');pool.addColorStop(1,'rgba(255,255,255,0)');
      mg.fillStyle=pool;mg.fillRect(lamp.x-85,lamp.y-85,170,170);
    }
    lg.globalCompositeOperation='destination-in';lg.save();lg.setTransform(1,0,0,1,0,0);lg.drawImage(maskLayer,0,0);lg.restore();
    lg.globalCompositeOperation='source-over';
    g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(lightLayer,0,0);g.restore();
    if(run){
      for(let v=Math.ceil((run.horse+21)/53)*53;v<Math.min(finishLine,run.horse+490);v+=53){
        const p=sample(v);
        if(!visible(p))continue;
        const gold=zone(v).gait==='canter';
        glow(g,p.x,p.y,18,gold?'#ffcd4599':'#8bedffae');
        pip(g,p.x,p.y,4.8,gold?'#9c6722':'#397c97');
        pip(g,p.x,p.y,3.3,gold?'#ffe388':'#a3edff');
      }
    }else if(goal?.length){
      const leg=goal[0],len=distance(hero,leg);
      for(let r=38;r<len;r+=36){
        const x=hero.x+(leg.x-hero.x)*r/len,y=hero.y+(leg.y-hero.y)*r/len;
        pip(g,x,y,3,'#33452777');pip(g,x,y,2,'#ffefa9bf');
      }
    }
    const layers=[];
    for(const obj of undergrowth)if(visible(obj,140)){
      const box=leaves[obj.name];
      if(box){
        const width=obj.h*box[2]/box[3];
        layers.push([obj.y,()=>g.drawImage(art.foliage,...box,obj.x-width/2,obj.y-obj.h,width,obj.h)]);
        continue;
      }
      const img=art[obj.name],width=obj.h*img.width/img.height;
      layers.push([obj.y,()=>g.drawImage(img,obj.x-width/2,obj.y-obj.h,width,obj.h)]);
    }
    const bob=still||!hero.moving?0:Math.abs(Math.sin(hero.stride/(hero.mounted?17:8)))*2.6;
    let speech;
    if(run){
      const p=sample(run.hare,-15);
      if(visible(p))layers.push([p.y,()=>creature('cross',p.x,p.y,33,p.face==='right',still?0:7*Math.abs(Math.sin(time*10)))]);
    }else for(const id of locals){
      const spot=points[id];
      if(!visible(spot,180))continue;
      let [dx,dy]=nooks[id];
      let y=spot.y+dy,x=spot.x+dx;
      const isHare=id==='cross',isFen=id==='fenlight';
      const fighting=battle?.kind===id;
      if(fighting)continue; // Draw every opponent through the same animated battle layer.
      const leap=isFen?9+Math.sin(time*3)*5:isHare?Math.max(0,Math.sin(time*3.8))*3:0;
      const height=isHare?32:isFen?60:53;
      layers.push([y,()=>creature(id,x,y,height,isFen,leap)]);
      if(isHare&&distance(hero,spot)<137)speech=[x-17,y-leap-16,hero.mounted?'Race me?':'Where’s your horse?'];
    }
    if(battle&&pose){
      const x=hero.x+battleDir*pose.gap,y=hero.y+3;
      const heights={briarhart:92,gloamowl:80,thornboar:65,mossback:55,fenlight:64};
      layers.push([y,()=>creature(battle.kind,x,y,heights[battle.kind]??58,battleDir<0,pose.jump,pose)]);
    }
    layers.push([paintedHero.y,()=>drawHero(paintedHero,bob+(pose?.heroJump??0))]);
    layers.sort((a,b)=>a[0]-b[0]);for(const [,paint] of layers)paint();
    // The foreground stone must hide feet or the horse's legs when they cross
    // behind it. Reuse precisely the already-lit map pixels so cutout edges
    // do not glow differently from the bridge underneath.
    for(const {polygon,bounds:[x0,y0,x1,y1]} of nearRails){
      const min=point(x0,y0),max=point(x1,y1);
      const behind=p=>p.x>=min.x&&p.x<=max.x&&p.y>=min.y&&p.y<=max.y;
      if(!behind(hero)&&!(run&&behind(sample(run.hare,-15))))continue;
      g.save();g.beginPath();
      polygon.forEach(([x,y],i)=>{const p=point(x,y);if(i)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);});
      g.closePath();g.clip();
      g.drawImage(darkMap,0,0,world.width,world.height);
      g.setTransform(1,0,0,1,0,0);g.drawImage(lightLayer,0,0);g.restore();
    }
    if(pose?.fx>0){
      const x=hero.x+battleDir*(pose.hit?pose.gap:Math.max(23,pose.gap-24)),y=hero.y-25-pose.jump*.32;
      const intensity=pose.fx;
      g.save();g.globalAlpha=Math.min(.88,intensity);g.lineCap='round';
      if(pose.hit){
        g.strokeStyle='#ffe9b0';g.lineWidth=2+intensity*3;
        g.beginPath();g.moveTo(x-battleDir*15,y+15);g.quadraticCurveTo(x+battleDir*19,y-38,x+battleDir*25,y-18);g.stroke();
        glow(g,x,y,13+25*intensity,'#ffe9a7a7');
      }else if(pose.fxKind==='dust'){
        for(let i=0;i<7;i++){const f=i/7,dx=battleDir*(18+f*35);pip(g,x+dx,hero.y+Math.sin(i*2.7)*9,2+intensity*(2+f*4),'#aa9470');}
      }else{
        const color=pose.fxKind==='reeds'||pose.fxKind==='vines'?'#9dbb72':pose.fxKind==='wings'?'#e1d3b3':'#d9b685';
        g.strokeStyle=color;g.lineWidth=2.3;
        for(let i=0;i<3;i++){g.beginPath();g.moveTo(x+battleDir*(14+5*i),y-23+i*10);g.quadraticCurveTo(x-battleDir*(27-i*4),y-5+i*10,x-battleDir*12,y+16+i*7);g.stroke();}
      }
      g.restore();
    }
    travel.shade(g,light,left,top,wide,high,mode==='moonlit'?.45:.20);
    glow(g,light.x,light.y,55*light.brightness+Math.sin(time*8)*3,'#ffa6294c');
    for(let i=0;i<123;i++){
      const p={x:(i*617.7)%world.width+Math.sin(time*.6+i)*7,y:(i*953.31)%world.height+Math.cos(time+i)*9};
      if(!visible(p,9))continue;
      const pulse=.5+.5*Math.sin(time*2.7+i*2.4);
      if(pulse<.35)continue;
      glow(g,p.x,p.y,8*pulse,'#ffd3447f');pip(g,p.x,p.y,1.6*pulse,'#ffe78e');
    }
    if(speech)bubble(g,...speech,left,right,top);
  }
  return {draw,chart,portrait,atCreature,at(x,y){return {x:camera.left+x/camera.scale,y:camera.top+y/camera.scale};}};
}
