"use strict";
/* Everything is placed in the original 1024-square painting. Feet, hit areas
   and speech all use the same actor pose and the same camera transform. */
window.WornShieldRoom=function({read,write,smith,fore,hero,drawHero,engage,change,guide,questObjective}){
 const raid=window.WornShieldRaid,art={};
 let mode=raid.phase(read()),time=0,lastCrash=-1,speech=null,release=-10,nextLine=.5;
 if(mode==='quiet'||mode==='free')return null;
 for(const id of ['bristle','hook','rope','hammer','rack']){
  const image=new Image();image.src='./forge/'+id+'.svg';art[id]=image;
 }
 const smithPos={x:545,y:421,w:97,h:166};
 const order=['torren','bristle','hook'];
 let seen=Number(read().story?.forgeVoices)||0;
 const ropeButton=document.querySelector('#forge-rope');
 const bubble=document.querySelector('#forge-speech'),bubbleText=bubble.querySelector('span');
 const tails=bubble.querySelector('path');
 function draw(g,image,x,y,w,h,angle=0){
  if(!image?.naturalWidth)return;
  g.save();g.translate(x,y);g.rotate(angle);g.drawImage(image,-w/2,-h,w,h);g.restore();
 }
 function shadow(g,x,y,rx){
  g.save();g.translate(x,y-2);g.scale(1,.22);
  const d=g.createRadialGradient(0,0,1,0,0,rx);d.addColorStop(0,'#150b08a6');d.addColorStop(1,'#150b0800');
  g.fillStyle=d;g.fillRect(-rx,-rx,rx*2,rx*2);g.restore();
 }
 function poses(){
  const wave=(1-Math.cos(time*1.25))/2,drag=(1-Math.cos(time*.98))/2;
  const stomp=Math.sin(time*8);
  return {
   torren:{...smithPos,mx:549,my:smithPos.y-145},
   bristle:{x:401+wave*55,y:550-wave*136,w:123,h:145,mx:0,my:0,angle:stomp*.018-wave**8*.12},
   hook:{x:600+drag*43,y:521+drag*42,w:107,h:112,mx:0,my:0,angle:Math.sin(time*5.5)*.034}
  };
 }
 function mouth(p,id){
  if(id==='torren')return [p.mx,p.my];
  // Source mouth relative to the sprite's bottom-centre rotation pivot.
  const u=p.w*(id==='bristle'?.23:.055),v=-p.h*(id==='bristle'?.674:.75);
  return [p.x+u*Math.cos(p.angle)-v*Math.sin(p.angle),p.y+u*Math.sin(p.angle)+v*Math.cos(p.angle)];
 }
 function stop(){bubble.hidden=true;speech=null;}
 function freeSmith(){
  if(mode!=='ropes')return;
  const s=read();if(!raid.transition(s,'ropes','free'))return;
  release=time;mode='fall';write(s);ropeButton.hidden=true;
  speech={id:'torren',text:'Thank you, friend!',until:time+2.5};
  change();raid.clang('tool');
 }
 ropeButton.onclick=freeSmith;
 function tap(x,y){
  if(mode==='ropes'&&Math.abs(x-smithPos.x)<57&&y>smithPos.y-155&&y<smithPos.y-26){freeSmith();return true;}
  if(mode==='raid'){
   const actors=poses();
   for(const id of ['bristle','hook']){
    const p=actors[id];if(Math.abs(x-p.x)<p.w/2&&y<=p.y&&y>=p.y-p.h){engage();return true;}
   }
  }
  return false;
 }
 function hud(){return mode==='raid'?'Face the raiders':mode==='ropes'?'Walk to Torren’s ropes':null;}
 function active(){return mode!=='free';}
 function overlay(p,zoom,camera){
  const screen=([x,y])=>[(x-camera.x)*zoom+innerWidth/2,(y-camera.y)*zoom+innerHeight/2];
  const [rx,ry]=screen([smithPos.x,smithPos.y-84]);
  if(mode==='ropes'){
   const offscreen=rx<32||rx>innerWidth-32||ry<130||ry>innerHeight-135;
   ropeButton.hidden=offscreen;guide.hidden=!offscreen;questObjective.hidden=!offscreen;
   ropeButton.style.left=rx+'px';ropeButton.style.top=ry+'px';
  }
  if(speech&&time>=speech.until)stop();
  if(!speech&&mode==='raid'&&time>=nextLine){
   for(const [i,id] of order.entries()){
    if(seen&(1<<i))continue;
    const [sx,sy]=screen(mouth(p[id],id));
    if(sx<16||sx>innerWidth-16||sy<120||sy>innerHeight-140)continue;
    const s=read();speech={id,text:raid.line(s,id,window.WillowmereInventory.wornId(s,'weapon')),until:time+3};
    seen|=1<<i;(s.story||={}).forgeVoices=(s.story.forgeVoices||0)|seen;write(s);
    nextLine=time+3.55;break;
   }
  }
  if(!speech){bubble.hidden=true;return;}
  const [x,y]=screen(mouth(p[speech.id],speech.id));
  if(x<4||x>innerWidth-4||y<120||y>innerHeight-138){bubble.hidden=true;return;}
  bubble.hidden=false;
  if(bubbleText.textContent!==speech.text)bubbleText.textContent=speech.text;
  const w=bubble.offsetWidth,h=bubble.offsetHeight,smithScreen=screen(mouth(p.torren,'torren'));
  const side=x<smithScreen[0]?-1:1;
  const preferred=speech.id==='torren'?x-w/2:side<0?x-w+15:x-15;
  let left=Math.max(6,Math.min(innerWidth-w-6,preferred));
  // Lift the whole bubble above Torren's head if it would obscure his face.
  let top=y-h-22;
  if(left<smithScreen[0]+28&&left+w>smithScreen[0]-28){
   if(speech.id!=='torren'&&y>smithScreen[1]+95&&speech.id==='hook'){
    top=screen([p.hook.x,p.hook.y])[1]+6;left=Math.max(6,Math.min(innerWidth-w-6,x+25));
   }else top=Math.min(top,smithScreen[1]-h-19);
  }
  top=Math.max(113,top);
  bubble.style.transform='translate('+left+'px,'+top+'px)';
  const tx=x-left,ty=y-top,base=Math.max(12,Math.min(w-12,tx));
  const edge=ty<0?1:h-2;
  tails.setAttribute('d','M '+(base-5)+' '+edge+' L '+tx+' '+ty+' L '+(base+6)+' '+edge);
 }
 function render(g,dt,zoom,camera,foreground,racks){
  time+=dt;
  if(mode==='fall'&&time-release>2.5){mode='free';stop();change();return;}
  const p=poses(),entries=[];
  const add=(feet,paint)=>entries.push({feet,paint});
  for(const part of foreground)add(part.always?Infinity:part.feet,()=>g.drawImage(part.canvas,part.x,part.y));
  fore.drawRackShadows(g,racks);for(const rack of racks)add(rack.feet,()=>fore.drawRack(g,rack));
  const escape=mode==='fall'?Math.min(1,Math.max(0,(time-release-1.55)/.95)):0;
  p.torren.x+=63*escape;p.torren.y-=46*escape;p.torren.w+=35*escape;p.torren.h+=39*escape;
  p.torren.mx+=63*escape;p.torren.my-=78*escape;
  shadow(g,p.torren.x,p.torren.y,28);add(p.torren.y,()=>{
   const a=p.torren;draw(g,smith,a.x,a.y,a.w,a.h);
   const t=mode==='fall'?Math.min(1,(time-release)*1.7):0;
   draw(g,art.rope,smithPos.x+2,smithPos.y-72+68*t*t,60+10*t,31-19*t,.09+t*.25);
  });
  if(mode==='raid'){
   for(const id of ['bristle','hook']){
    const a=p[id];shadow(g,a.x,a.y,a.w*.42);add(a.y,()=>draw(g,art[id],a.x,a.y,a.w,a.h,a.angle));
   }
   const x=p.hook.x+54,y=p.hook.y+3;
   shadow(g,x,y,32);add(y,()=>draw(g,art.rack,x,y,84,86,Math.sin(time*5.5)*.045));
   const phase=(time*1.25/(Math.PI*2)+.5)%1; // impact as Bristle reaches the bench
   const fall=Math.min(1,phase*4.2);
   for(let i=0;i<2;i++){
    const f=Math.max(0,Math.min(1,fall*1.25-i*.25)),x=448+i*18-27*f;
    add(phase>.69?396:425,()=>draw(g,art.hammer,x,phase>.69?271:271+142*f*f,26,34,(i?-.8:.6)+f*2.2));
   }
   const cycle=Math.floor(time*1.25/(Math.PI*2)+.5);
   if(cycle!==lastCrash){if(lastCrash>=0)raid.clang('tool');lastCrash=cycle;}
  }
  add(hero.y,drawHero);entries.sort((a,b)=>a.feet-b.feet).forEach(e=>e.paint());
  overlay(p,zoom,camera);
 }
 return {active,hud,tap,freeSmith,render,get mode(){return mode;}};
};
