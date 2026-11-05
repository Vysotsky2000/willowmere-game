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
