/* Registered outdoor plates only. Original map, depths, doors, saves and
 * collision are unchanged. All terrain is painted before the actor pass. */
(function(root){
  'use strict';
  const zone={x:468,y:306,w:407,h:424}, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const well=[[646,466],[654,456],[672,451],[695,452],[708,460],[715,475],
    [710,491],[695,501],[674,504],[653,495],[644,483]];
  const ground=[[500,377],[812,377],[849,465],[847,544],[810,572],[739,583],
    [667,587],[590,578],[523,562],[479,526]];
  function amount(x,y){
    const d=Math.hypot((x-676)/168,(y-474)/126);
    const a=clamp((1-d)/.31,0,1); return a*a*(3-2*a);
  }
  function motion(now,face,reduce){
    const t=now/1000,k=reduce?0:1;
    const lean=face==='left'?1:face==='right'?-1:face==='up'?-.73:.79;
    const angle=Math.atan2(.52,lean)+k*(.092*Math.sin(t*8.2)+.042*Math.sin(t*17.4+.6));
    return {dx:Math.cos(angle),dy:Math.sin(angle),
      length:91+k*(8.1*Math.sin(t*8.6)+4.3*Math.sin(t*15.6+.9)),
      gain:reduce?1:.93+.12*Math.sin(t*7.27)+.09*Math.sin(t*16.43+.8)+.055*Math.sin(t*26.7),
      x:reduce?0:1.6*Math.sin(t*9.9)+.75*Math.sin(t*16.3+.8),
      y:reduce?0:Math.sin(t*11.73)+.65*Math.sin(t*18.9)};
  }
  function path(g,points){
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  }
  const rays=Array.from({length:40},(_,i)=>i*Math.PI/20);
  function visible(x,y,r){
    const angles=rays.slice();
    for(const [a,b] of well){
      const k=Math.atan2(b-y,a-x);
      for(const j of [-.0008,0,.0008]) angles.push((k+j+2*Math.PI)%(2*Math.PI));
    }
    angles.sort((a,b)=>a-b);
    return angles.map(t=>{
      const dx=Math.cos(t),dy=Math.sin(t);let limit=r;
      for(let j=0;j<well.length;j++){
        const [a,b]=well[j],[c,d]=well[(j+1)%well.length],sx=c-a,sy=d-b,det=dx*sy-dy*sx;
        if(Math.abs(det)<.00001)continue;
        const q=((a-x)*sy-(b-y)*sx)/det,u=((a-x)*dy-(b-y)*dx)/det;
        if(q>0&&u>=0&&u<=1)limit=Math.min(limit,q);
      }
      return [x+dx*limit,y+dy*limit];
    });
  }
  function create({document,Image}){
    const plates={};
    const load=(key,name)=>{
      if(plates[key])return;
      const art=new Image();art.decoding='async';art.src='./'+name+'.svg';plates[key]=art;
    };
    const present=k=>plates[k]?.complete&&plates[k].naturalWidth>0;
    const inView=(v,x,y,w,h)=>v.left<x+w&&v.right>x&&v.top<y+h&&v.bottom>y;
    function prepaint(g,view,{rescued,plazaLit}){
      if(inView(view,485,335,378,292)){
        load('night','well-painted-night-v1');load('torch','well-painted-torch-v1');
        load('silhouette','well-hero-silhouette-v1');load('masonry','well-masonry-depth-v1');
        if(present('night')&&present('torch')&&present('silhouette')&&present('masonry'))
          g.drawImage(plates.night,zone.x,zone.y);
      }
      if(rescued&&inView(view,400,485,93,85)){
        load('sill','healer-painted-sill-v1');
        if(present('sill')){
          g.save();g.globalCompositeOperation='screen';g.drawImage(plates.sill,400,485);g.restore();
        }
      }
      if(plazaLit&&inView(view,684,342,106,91)){
        load('plaza','plaza-painted-spill-v1');
        if(present('plaza')){
          g.save();g.globalCompositeOperation='screen';g.drawImage(plates.plaza,684,342);g.restore();
        }
      }
    }
    let shadowInk;
    function silhouetteInk(){
      if(shadowInk)return shadowInk;
      // Blur each 180px atlas tile once. Keep a transparent gutter so the
      // softened silhouette cannot pick up a neighboring walking pose.
      shadowInk=[8,4].map(blur=>{
        const img=document.createElement('canvas');img.width=800;img.height=600;
        const g=img.getContext('2d');
        g.filter='blur('+blur+'px)';
        for(let row=0;row<3;row++)for(let frame=0;frame<4;frame++)
          g.drawImage(plates.silhouette,frame*180,row*180,180,180,frame*200+10,row*200+10,180,180);
        return img;
      });
      return shadowInk;
    }
    const buffer=()=>{const a=document.createElement('canvas');a.width=a.height=224;return a;};
    const reveal=buffer(),p=reveal.getContext('2d'),shadow=buffer(),s=shadow.getContext('2d');
    function clear(g){g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,224,224);}
    function paint(g,hero,flame,frame,now,power,reduce){
      const strength=amount(hero.x,hero.y);
      if(!(present('night')&&present('torch')&&present('silhouette')&&present('masonry'))||strength<.012)return 0;
      if(power<.015)return strength;
      const f=motion(now,hero.face,reduce);
      const x=flame.x+f.x,y=flame.y+f.y,ox=Math.floor(x)-112,oy=Math.floor(y)-112;
      const r=97+9*(f.gain-1);
      clear(p);p.save();p.translate(-ox,-oy);
      // Feather the light behind the well by accumulating three nearby rays.
      const theta=Math.atan2(478-y,677-x),px=-Math.sin(theta),py=Math.cos(theta);
      p.globalCompositeOperation='lighter';
      for(const [shift,weight] of [[-4,.23],[0,.54],[4,.23]]){
        path(p,visible(x+px*shift,y+py*shift,r+9));p.fillStyle='rgba(0,0,0,'+weight+')';p.fill();
      }
      p.globalCompositeOperation='destination-in';
      const a=p.createRadialGradient(x,y,0,x,y,r);
      for(const [i,k] of [[0,.99],[.33,.92],[.66,.48],[.91,.12],[1,0]])
        a.addColorStop(i,'rgba(0,0,0,'+clamp(k*f.gain,0,1)+')');
      p.fillStyle=a;p.fillRect(ox,oy,224,224);
      p.globalCompositeOperation='source-in';p.drawImage(plates.torch,zone.x,zone.y);p.restore();
      g.save();g.globalAlpha=strength*power;g.drawImage(reveal,ox,oy);g.restore();
      const sx=Math.floor(hero.x)-112,sy=Math.floor(hero.y)-112,{dx,dy,length}=f;
      clear(s);s.save();s.translate(-sx,-sy);path(s,ground);s.clip();
      const row=hero.face==='up'?2:hero.face==='down'?0:1;
      const ink=silhouetteInk();
      for(const [i,spread,alpha] of [[0,1.16,.28],[1,.81,.89]]){
        s.save();s.translate(hero.x,hero.y);
        s.transform(-dy*spread,dx*spread,-dx*length/49.6,-dy*length/49.6,0,0);
        if(hero.face==='left')s.scale(-1,1);
        s.globalAlpha=alpha;
        s.drawImage(ink[i],frame*200,row*200,200,200,-27.78,-52.38,55.56,55.56);
        s.restore();
      }
      s.globalCompositeOperation='destination-out';s.drawImage(plates.masonry,630,393);
      s.globalCompositeOperation='destination-in';
      const fade=s.createLinearGradient(hero.x,hero.y,hero.x+dx*length,hero.y+dy*length);
      for(const [i,k] of [[0,.81],[.44,.70],[.8,.40],[1,0]])fade.addColorStop(i,'rgba(0,0,0,'+k+')');
      s.fillStyle=fade;s.fillRect(sx,sy,224,224);s.restore();
      g.save();g.globalAlpha=strength*power*clamp(.91*f.gain,.68,1);g.drawImage(shadow,sx,sy);g.restore();
      return strength;
    }
    return {prepaint,paint};
  }
  const api={create,motion,amount,visible};
  root.WillowmereWellTorchlight=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
