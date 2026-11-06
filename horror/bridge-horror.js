(()=>{'use strict';
const COOLDOWN=45*60*1000;
// Changes only earned XP and position. Call with a fresh save at resolution.
function outcome(state){const next={...state};const xp=Math.max(0,Math.floor(Number(state.xp)||0));next.xp=Math.max(0,xp-Math.min(2,xp));const healer=!!state.story?.healerRescued;next.villagePosition=healer?{x:438,y:563,face:'down'}:{x:260,y:216,face:'down'};return{state:next,healer,lost:xp-next.xp};}
function create({sprite,audio,storage,key,clock=Date.now,stopPlayer,wake}){
 let active=false,age=0,locked=false,impact=false,finished=false,nextStep=0,nextAllowed=0,prepared=null,preview=false;
 try{const saved=Number(storage.getItem(key));if(Number.isFinite(saved))nextAllowed=Math.min(saved,clock()+COOLDOWN);}catch{}
 const fade=document.createElement('div');fade.className='bridge-blackout';fade.hidden=true;fade.setAttribute('aria-hidden','true');document.body.append(fade);
 const onBridge=s=>s.hero.x>1185&&s.hero.x<1335&&s.hero.y>642&&s.hero.y<684;
 function start(s,r){if(!s.forced&&r()>.12)return false;active=true;age=0;locked=false;impact=false;finished=false;nextStep=4;fade.hidden=true;preview=!!s.preview;
  if(!preview){nextAllowed=clock()+COOLDOWN;try{storage.setItem(key,String(nextAllowed));}catch{}}
  return true;}
 function tick(dt,s){age+=dt;if(age<3&&!onBridge(s))return false;
  if(age>=3&&!locked){locked=true;stopPlayer();}
  if(age>=nextStep&&age<6.9){audio.sound('run',s.hero.x-65+(age-4)*20,s.hero.y+60,.65);nextStep=age+.26;}
  if(age>=7&&!impact){impact=true;audio.sound('impact',1265,765,.75);}
  if(age>=7.2){fade.hidden=false;fade.style.opacity=String(Math.min(1,(age-7.2)/1.5));}
  if(age>=10&&!finished){finished=true;if(!preview)wake(outcome);return false;}return true;
 }
 function draw(g){if(!active||age<2||!sprite.complete||!sprite.naturalWidth)return;
  if(!prepared){prepared=document.createElement('canvas');prepared.width=256;prepared.height=172;const c=prepared.getContext('2d');c.drawImage(sprite,0,0,256,172);c.globalCompositeOperation='destination-in';c.save();c.translate(128,86);c.scale(1,.67);const mask=c.createRadialGradient(0,0,48,0,0,126);mask.addColorStop(0,'#fff');mask.addColorStop(.65,'#ffffffd0');mask.addColorStop(1,'#ffffff00');c.fillStyle=mask;c.fillRect(-128,-128,256,256);c.restore();}
  g.save();g.beginPath();g.moveTo(1228,746);g.lineTo(1284,739);g.lineTo(1335,758);g.lineTo(1306,801);g.lineTo(1228,816);g.lineTo(1199,792);g.closePath();g.clip();
  const emerge=Math.max(0,Math.min(1,(age-5.8)/.65));g.globalAlpha=age<5.8?.09+Math.sin(age*2)*.025:.12+emerge*.48;const w=100+emerge*16,h=67+emerge*10;
  g.drawImage(prepared,1265-w/2,779-h/2-emerge*7,w,h);g.restore();
 }
 return{id:'bridge',cooldown:1800,intensity:2,eligible:s=>sprite.complete&&sprite.naturalWidth>0&&onBridge(s)&&(s.forced||s.moved>.01&&clock()>=nextAllowed),start,tick,draw,
  cancel(){active=false;locked=false;preview=false;fade.hidden=true;fade.style.opacity='0';audio.hush();},locked:()=>locked,isActive:()=>active,
  silence:()=>active?Math.min(1,age/2.5):0,torch:()=>active&&age>2?.35+.5*Math.abs(Math.sin(age*12)*Math.sin(age*7)):1,
  status:()=>({active,age,locked,nextAllowed,impact}),dispose(){this.cancel();fade.remove();}};
}
window.WillowmereBridgeHorror={create,outcome,COOLDOWN};
})();
