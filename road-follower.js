(()=>{'use strict';
window.WillowmereRoadFollower={create({hero,buildings=[],bushes=[],coverBush=()=>{},hideBonus=()=>0,stopPlayer=()=>{},quiet,notify,attack,available=()=>true,intro=()=>false,introDistance=0,onStart=()=>1}){
 const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let active=false,walked=0,firstWalk=Number.isFinite(introDistance)?Math.max(0,Math.min(240,introDistance)):0,pace=1,cooldown=12+Math.random()*10,time=0,score=0,target=null,search=0,blocked=false,catching=false;
 let hiddenPlayer=false,checking=false,hiddenFor=0,hideCooldown=0,hiddenAt=null;
 let hide=null,hideWait=15+Math.random()*20,hideTime=0;
 let hearing=0,listen=0,roam=null,roamTime=0,reveal=0,nextReveal=3,searchMemory=null;
 let ghost={x:hero.x+150,y:hero.y-60},home={...ghost};
 const ui=document.createElement('div');ui.id='night-witness-road';ui.style.cssText='position:fixed;inset:0;z-index:12;pointer-events:none';ui.hidden=true;document.body.append(ui);
 const label=document.createElement('div');label.style.cssText='position:absolute;top:115px;left:12%;width:76%;text-align:center;color:#bdc6cfb0;text-shadow:0 2px 8px #000;font:15px Georgia';ui.append(label);
 const hideButton=document.createElement('button');hideButton.textContent='Hide · maths + d20';hideButton.style.cssText='position:absolute;bottom:150px;right:12px;pointer-events:auto;padding:12px;color:#e4ddc8;background:#182526e8;border:1px solid #9c957f;border-radius:12px';ui.append(hideButton);
 function coverNear(){return bushes.some(b=>Math.hypot(hero.x-b.x,hero.y-b.front)<65)||buildings.some(b=>{const p=b.footprint||b.shape;return p.some((a,i)=>{const z=p[(i+1)%p.length],dx=z[0]-a[0],dy=z[1]-a[1],t=Math.max(0,Math.min(1,((hero.x-a[0])*dx+(hero.y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(hero.x-a[0]-t*dx,hero.y-a[1]-t*dy)<55;});});}
 hideButton.onclick=()=>{if(!active||blocked||catching||checking||hideCooldown>0||!coverNear())return;if(hiddenPlayer){hiddenPlayer=false;label.textContent='You step out of hiding.';return;}checking=true;stopPlayer();window.WillowmereSkillChallenge.open({quickRules:true,witnessResult:true,title:'Hide from the Night Witness',skillName:'Hide',skillBonus:hideBonus(),dc:11,description:'Stay behind cover. Match the three answers.',onCancel:()=>{checking=false;hideCooldown=pace===1?3:1.5;},onComplete:r=>{checking=false;hideCooldown=pace===1?8:3;if(r.success){hiddenPlayer=true;hiddenAt={x:hero.x,y:hero.y};hiddenFor=0;hearing=0;target=null;hide=null;roam=null;searchMemory=null;label.textContent='Hidden · stay still and let it pass';}else{hearing=Math.min(1,hearing+.65);target={x:hero.x,y:hero.y};searchMemory={...target,until:time+14};label.textContent='A twig snaps. It heard you—move!';}}});};
 const spots=[[18,30],[65,32],[38,47],[73,57],[15,64],[49,70]];let buttons=[];
 function refresh(){buttons.forEach(b=>b.remove());buttons=[];const values=[7,14,21,28,35,42,49,56,63].sort(()=>Math.random()-.5).slice(0,3);while(values.length<6){const n=5+Math.floor(Math.random()*60);if(n%7&&!values.includes(n))values.push(n);}values.sort(()=>Math.random()-.5);
 values.forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-label','Shadow number '+n);b.style.cssText=`position:absolute;left:${spots[i][0]}%;top:${spots[i][1]}%;width:58px;height:58px;border:0;background:transparent;color:rgba(185,195,210,.66);font:34px Georgia;text-shadow:0 0 8px #8a9ab077,3px 4px 9px #000;pointer-events:auto;touch-action:manipulation;`;
 b.onpointerdown=e=>{e.stopPropagation();};b.onclick=e=>{e.stopPropagation();if(!active||blocked||catching||checking)return;hiddenPlayer=false;if(n%7===0){score++;hearing=Math.max(0,hearing-.5);b.remove();buttons=buttons.filter(x=>x!==b);label.textContent='Multiples of 7 · '+score+'/6';if(score>=6){finish();notify('The shadow recoils, then melts into the fog. You can breathe again.');}else if(!buttons.some(x=>Number(x.textContent)%7===0))refresh();}else{target={x:hero.x,y:hero.y};searchMemory={...target,until:time+14};hearing=Math.min(1,hearing+.65);listen=2;search=0;b.style.color='#ad7070';b.disabled=true;label.textContent='It heard you. Move away from this spot.';}};ui.append(b);buttons.push(b);});}
 function finish(){hiddenPlayer=false;checking=false;active=false;target=null;searchMemory=null;ui.hidden=true;cooldown=240+Math.random()*180;walked=0;}
 function begin(){
 pace=onStart();
 if(!(pace>0)){cooldown=3;firstWalk=Math.min(firstWalk,223);return;}
 firstWalk=0;ui.setAttribute('data-witness-pace',pace===1?'normal':pace<.4?'learning':'gentle');
 active=true;score=0;time=0;target=null;searchMemory=null;hearing=0;roam=null;roamTime=0;reveal=0;nextReveal=2;const edges=buildings.map(b=>({x:Math.max(...b.shape.map(p=>p[0]))+35,y:Math.max(...b.shape.map(p=>p[1]))-15}));home=edges.sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y))[0]||{x:hero.x+150,y:hero.y-40};ghost={...home};if(Math.hypot(ghost.x-hero.x,ghost.y-hero.y)<100)ghost.x+=110;ui.hidden=false;label.textContent=pace===1?'Tap only multiples of 7 · Stay quiet · 0/6':'Tap multiples of 7, or Hide behind cover · 0/6';refresh();}
 function tick(dt,moved,pause){blocked=pause;if(quiet()||!available()){if(active)finish();return;}ui.hidden=!active||pause;if(pause||catching||checking)return;
 cooldown=Math.max(0,cooldown-dt);
 if(!active){
   if(intro()){
     firstWalk=Math.min(240,firstWalk+moved);
     // Save synchronously on entry: an ordinary battle or a reload must not
     // erase the post-unlock walk or repeat an already counted appearance.
     if(firstWalk>=240&&moved>.01&&cooldown<=10)begin();
   }else{
     walked+=moved;if(!cooldown&&walked>350)begin();
   }
   return;
 }
 time+=dt;hideWait-=dt*pace;hideCooldown=Math.max(0,hideCooldown-dt);
 hideButton.hidden=!coverNear();hideButton.disabled=hideCooldown>0;hideButton.textContent=hiddenPlayer?'Leave hiding':hideCooldown>0?'Catch your breath…':'Hide · maths + d20';
 if(hiddenPlayer){if(Math.hypot(hero.x-hiddenAt.x,hero.y-hiddenAt.y)>5){hiddenPlayer=false;hearing=.35;label.textContent='You moved. Your hiding place is exposed.';}else{hiddenFor+=dt;if(hiddenFor>12){finish();notify('You stay still. The Witness drifts away.');return;}}}

 if(target)hide=null;
 if(!target&&!hide&&hideWait<=0){hideWait=25+Math.random()*30;const candidates=[...buildings.map(b=>({x:Math.max(...b.shape.map(p=>p[0]))-12,y:Math.max(...b.shape.map(p=>p[1]))-32})),...bushes.map(b=>({x:b.x,y:b.front-4,bush:b}))].filter(p=>Math.hypot(p.x-ghost.x,p.y-ghost.y)<230);if(candidates.length){hide=candidates[Math.floor(Math.random()*candidates.length)];hideTime=5+Math.random()*4;}}
 if(hide&&Math.hypot(hide.x-ghost.x,hide.y-ghost.y)<10){hideTime-=dt;if(hideTime<=0)hide=null;}

 // Keep the arithmetic targets stationary for players who request less motion.
 for(let i=0;i<buttons.length;i++){
   const lift=reducedMotion?.matches?'':'translateY('+Math.sin(time*.7*pace+i)*9+'px)';
   if(buttons[i].style.transform!==lift)buttons[i].style.transform=lift;
 }
 listen-=dt;roamTime-=dt;nextReveal-=dt;reveal=Math.max(0,reveal-dt);
 if(nextReveal<=0){reveal=1.1;nextReveal=4+Math.random()*5;}
 if(hearing>0&&moved>.1&&listen<=0&&Math.hypot(hero.x-ghost.x,hero.y-ghost.y)<360){const error=100*(1-hearing);target={x:hero.x+(Math.random()-.5)*error,y:hero.y+(Math.random()-.5)*error};searchMemory={...target,until:time+14};search=0;listen=2.5+Math.random()*2;}
 if(!roam||roamTime<=0){
   // After a wrong answer it investigates the LAST HEARD PLACE. Otherwise
   // following the hero immediately makes "move away" an impossible escape.
   const memory=searchMemory&&time<searchMemory.until?searchMemory:null;
   if(memory){const angle=Math.random()*Math.PI*2;roam={x:Math.max(40,Math.min(1496,memory.x+Math.cos(angle)*65)),y:Math.max(80,Math.min(984,memory.y+Math.sin(angle)*65))};roamTime=2+Math.random()*2;}
   else if(Math.hypot(ghost.x-hero.x,ghost.y-hero.y)>230){roam={x:hero.x+90,y:hero.y-50};roamTime=5;}
   else{const angle=Math.random()*Math.PI*2;roam={x:Math.max(40,Math.min(1496,ghost.x+Math.cos(angle)*150)),y:Math.max(80,Math.min(984,ghost.y+Math.sin(angle)*150))};roamTime=3+Math.random()*3;}
 }
 const dest=target||hide||roam;const dx=dest.x-ghost.x,dy=dest.y-ghost.y,d=Math.hypot(dx,dy),step=Math.min(d,dt*pace*(target?85:40));if(d){ghost.x+=dx/d*step;ghost.y+=dy/d*step;}
 if(!hiddenPlayer&&Math.hypot(hero.x-ghost.x,hero.y-ghost.y)<27){catching=true;finish();window.WillowmereMoonScare.play({omen:'It found you.',image:'/assets/night-witness-apparition.svg',alt:'The Night Witness, a ghostly face with black eyes and an impossibly deep mouth, materializes in the dark.'}).catch(()=>{}).then(()=>{catching=false;attack();});return;}
 if(target&&d<8){search+=dt;if(search>1){target=null;roam=null;label.textContent='It keeps searching. Quiet your trail: '+score+'/6';}}
 }
 function draw(g,now,map){if(!active||blocked||quiet())return;
 const x=ghost.x,y=ghost.y;g.save();const light=Math.sin(Math.PI*Math.min(1,reveal/1.1));
 // Overlapping soft volumes form a distorted, translucent presence, with no sprite edge.
 for(let i=0;i<11;i++){const sway=Math.sin(time*1.1*pace+i*.7)*(6+i*.9),cy=y-12-i*10,r=18+Math.sin(i*.7)*7;const fog=g.createRadialGradient(x+sway,cy,0,x+sway,cy,r*1.7);fog.addColorStop(0,'rgba(3,5,12,.48)');fog.addColorStop(.55,'rgba('+Math.round(55+light*105)+','+Math.round(65+light*105)+','+Math.round(80+light*105)+','+(.17+light*.23)+')');fog.addColorStop(1,'rgba(8,12,22,0)');g.fillStyle=fog;g.fillRect(x+sway-r*1.7,cy-r*1.7,r*3.4,r*3.4);}
 // Redraw only the intersecting building silhouettes over the shadow.
 if(map)for(const b of buildings){const xs=b.shape.map(p=>p[0]),ys=b.shape.map(p=>p[1]);if(x+55<Math.min(...xs)||x-55>Math.max(...xs)||y<Math.min(...ys)||y-155>Math.max(...ys)||y>Math.max(...ys)+8)continue;g.save();g.beginPath();b.shape.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.clip();g.drawImage(map,0,0);g.restore();}if(hide?.bush)coverBush(g,hide.bush);g.restore();
 }
 // Entering the river breaks the Witness's trail. The six-number challenge is
 // intentionally optional here: the player earned a different escape by
 // succeeding at Swim. The Witness can still return after its long cooldown.
 function escapeRiver(){if(catching||checking)return false;if(!active)return true;finish();notify('The black current swallows its whisper. The Witness cannot follow.');return true;}
 return{tick,draw,escapeRiver,introDistance:()=>firstWalk,isChecking:()=>checking,isHidden:()=>hiddenPlayer,isActive:()=>active||catching};
}};
})();
