

/* Independent original raster sprites; gameplay owns animation states. */
(function(M){
'use strict';
var B=M.BattleArt={canvas:null,ctx:null,w:0,h:0,images:{}};
var heroRects=[[0,0,350,490],[390,0,445,490],[835,0,290,490],[1180,0,356,490]];
var beetleRects=[[0,550,385,420],[390,550,430,420],[825,550,330,420],[1160,550,376,420]];
var foes={slime:[0,190,420,370],rat:[385,250,465,310],goblin:[855,40,399,520],bandit:[0,610,420,590],knight:[385,590,475,610],guardian:[865,590,389,610]};
function image(name,path){var im=new Image();B.images[name]=im;im.src=path;im.onerror=function(){M.toast('Combat artwork could not load. Please reload.',3000);};}
B.resize=function(){if(!B.canvas)return;var box=B.canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2);B.w=Math.round(box.width*d);B.h=Math.round(box.height*d);B.canvas.width=B.w;B.canvas.height=B.h;};
B.init=function(){B.canvas=M.$('battle-canvas');if(!B.canvas||!B.canvas.getContext)return;B.ctx=B.canvas.getContext('2d');image('combat','./assets/asset-7e8e866e56555c1b.webp');image('foes','./assets/asset-bfaaf01d04c7676e.webp');window.addEventListener('resize',B.resize);requestAnimationFrame(B.frame);};
function draw(im,r,x,y,width,alpha,flip,rotation){if(!im||!im.naturalWidth)return;var c=B.ctx,height=width*r[3]/r[2];c.save();c.globalAlpha=alpha;c.translate(x,y);if(flip)c.scale(-1,1);if(rotation)c.rotate(rotation);c.drawImage(im,r[0],r[1],r[2],r[3],-width/2,-height,width,height);c.restore();}
B.frame=function(t){requestAnimationFrame(B.frame);if(!B.ctx||!M.battle||document.hidden||M.$('battle').classList.contains('hidden'))return;
 if(!B.w||B.canvas.clientWidth*Math.min(window.devicePixelRatio||1,2)!==B.w)B.resize();
 var c=B.ctx,w=B.w,h=B.h,b=M.battle,anim=b.anim||'idle',age=t-(b.animAt||t),p=Math.min(1,age/240),pulse=Math.sin(p*Math.PI),floor=h*.68;
 c.clearRect(0,0,w,h);c.imageSmoothingEnabled=true;
 var hx=w*.24+(anim==='attack'?w*.14*pulse:anim==='hero-hit'?-w*.025*pulse:0),ex=w*.76-(anim==='enemy-attack'?w*.17*pulse:0)+(anim==='enemy-hit'?w*.025*pulse:0);
 var hw=Math.min(w*.43,h*.25),ew=Math.min(w*.46,h*.29);
 var hf=anim==='attack'?1:anim==='hero-hit'||anim==='defend'?2:anim==='defeat'?3:0;
 // Preserve physical scale when attack pose extends its sword.
 if(hf===1)hw*=1.27;
 [hx,ex].forEach(function(x){c.fillStyle='#07101788';c.beginPath();c.ellipse(x,floor,w*.115,h*.008,0,0,Math.PI*2);c.fill();});
 draw(B.images.combat,heroRects[hf],hx,floor+Math.sin(t/450)*1.4,hw,1,false,0);
 var dead=anim==='victory',hit=anim==='enemy-hit',ef=dead?3:hit?2:anim==='enemy-attack'?1:0;
 if(b.id==='beetle')draw(B.images.combat,beetleRects[ef],ex,floor,ew,dead?.6:1,false,0);
 else draw(B.images.foes,foes[b.id]||foes.rat,ex,floor,ew,dead?.35:1,false,dead?-.22:0);
 if(b.comboActive&&(anim==='attack'||hit)){c.save();c.globalCompositeOperation='screen';c.globalAlpha=Math.max(0,1-p);c.shadowColor='#ffc478';c.shadowBlur=18;c.strokeStyle=b.strikeIndex?'#b9e9ff':'#ffe0a0';c.lineWidth=5;c.beginPath();c.ellipse(ex-w*.03,floor-ew*.48,w*.19,h*.085,b.strikeIndex?-.7:.7,-1.5,1.3);c.stroke();c.lineWidth=1.5;c.strokeStyle='#ffffff';c.stroke();c.restore();}
 if(hit){c.save();c.globalAlpha=.8*(1-p);c.strokeStyle='#ffe6ad';c.lineWidth=3;for(var i=0;i<9;i++){var a=i*2.4;c.beginPath();c.moveTo(ex, floor-ew*.45);c.lineTo(ex+Math.cos(a)*w*.09*p,floor-ew*.45+Math.sin(a)*h*.055*p);c.stroke();}c.restore();}
};
})(window.MQ);


