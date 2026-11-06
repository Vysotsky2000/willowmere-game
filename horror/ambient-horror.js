(()=>{'use strict';
function create({audio,lamps,buildings,shadow}){
 let active=false,age=0,kind=0,source=null,nextSound=0,walked=0,alpha=0;
 function start(s,r){active=true;age=0;kind=s.intro||s.preview?5:Math.floor(r()*7);walked=0;nextSound=.4;
  const places=kind===2?lamps:buildings.map(b=>({x:b.entry[0],y:b.entry[1]-28}));
  const near=places.filter(p=>Math.hypot(p.x-s.hero.x,p.y-s.hero.y)<330);source=near[Math.floor(r()*near.length)]||{x:s.hero.x-100,y:s.hero.y-50};return true;}
 function tick(dt,s){age+=dt;alpha=Math.min(1,age/1.2,(10-age)/1.8);walked+=s.moved;
  if(age>nextSound){
   if(kind===0&&s.moved>.01&&walked>28){audio.sound('step',s.hero.x-75,s.hero.y+35);walked=0;nextSound=age+.4;}
   else if(kind===1){audio.sound('knock',source.x,source.y);nextSound=age+(age<2?.55:20);}
   else if(kind===3){audio.sound('scrape',source.x,source.y);nextSound=age+20;}
   else if(kind===4){audio.sound('run',source.x+(age-3)*35,source.y);nextSound=age+.24;}
   else if(kind===6){audio.sound('cloth',source.x,source.y);nextSound=age+20;}
  }return age<10;
 }
 function draw(g,hero){if(!active)return;g.save();
  if(kind===2){g.globalCompositeOperation='multiply';const r=56,a=Math.max(0,alpha)*(.7+.15*Math.sin(age*7));const shade=g.createRadialGradient(source.x,source.y,3,source.x,source.y,r);shade.addColorStop(0,`rgba(10,19,35,${a})`);shade.addColorStop(1,'rgba(10,19,35,0)');g.fillStyle=shade;g.fillRect(source.x-r,source.y-r,r*2,r*2);}
  if(kind===5&&shadow){g.globalAlpha=Math.max(0,alpha)*.88;g.translate(hero.x+Math.sin(age*.9)*12,hero.y);g.rotate(-.7+Math.sin(age*.4)*.6);g.drawImage(shadow,-20,-8,40,124);}
  g.restore();}
 return{id:'ambient',cooldown:130,intensity:.4,eligible:()=>true,start,tick,draw,cancel(){active=false;audio.hush();},silence:()=>active&&kind===6?Math.max(0,alpha):0,status:()=>active?{kind,age}:null};
}
window.WillowmereAmbientHorror={create};
})();
