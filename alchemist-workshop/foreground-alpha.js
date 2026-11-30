/* Each path is traced on the new native painting and rasterised once to alpha.
 * Separate walkable floor geometry follows the lower edges in room-layout.js. */
(function(root){
 'use strict';
 const W=1024,H=1536;
 const cut=(id,depth,box,path)=>({id,depth,box,path});
 const CUTOUTS=[
  cut('west-counter-back',841,[52,534,227,842],
   'M56 542 L219 535 L223 538 L223 550 L220 579 L221 598 L219 625 L216 652 L215 675 L213 693 L211 710 L209 733 L207 746 L205 766 L199 796 L192 835 L180 839 L54 812 Z'),
  cut('west-counter-middle',1040,[23,774,198,1042],
   'M26 775 L194 780 L191 802 L188 827 L183 853 L181 876 L177 892 L176 915 L170 940 L165 962 L161 987 L154 1013 L151 1037 L35 1036 Z'),
  cut('west-counter-end',1261,[22,1008,155,1263],
   'M24 1010 L152 1014 L148 1036 L145 1061 L139 1089 L134 1112 L130 1136 L124 1161 L120 1189 L115 1210 L112 1232 L106 1251 L103 1261 L87 1259 L72 1249 L68 1237 L55 1225 L46 1208 L37 1178 Z'),
  cut('front-west-rail',1452,[25,1241,373,1460],
   'M27 1250 L43 1243 L58 1243 L75 1250 L91 1254 L102 1264 L112 1274 L160 1275 L203 1277 L248 1277 L289 1278 L318 1277 L323 1263 L334 1262 L341 1263 L355 1262 L364 1264 L367 1268 L367 1296 L366 1301 L368 1340 L369 1378 L370 1401 L369 1432 L367 1448 L324 1448 L303 1447 L297 1439 L46 1439 Z'),
  cut('front-east-rail',1452,[647,1243,994,1460],
   'M650 1447 L651 1424 L649 1417 L650 1399 L652 1384 L652 1345 L653 1321 L653 1303 L654 1281 L654 1265 L659 1262 L669 1263 L692 1262 L699 1264 L702 1277 L726 1277 L759 1276 L810 1275 L858 1276 L899 1273 L916 1271 L911 1252 L923 1246 L940 1245 L957 1253 L977 1264 L990 1273 L985 1439 L703 1440 L699 1446 Z')
 ];
 const leafInfo=[
  {id:'attic',source:[5,5,125,270],x:217,y:151,hinge:221,far:339,lock:[316,309]},
  {id:'cellar',source:[177,5,118,280],x:735,y:257,hinge:847,far:740,lock:[758,408]}
 ];
 function makeLayers(image,factory){
  if(!image||(image.naturalWidth||image.width)!==W||(image.naturalHeight||image.height)!==H)
   throw new Error('Expected the native 1024×1536 workshop painting');
  const make=factory||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
  const layers=CUTOUTS.map(({id,depth,box,path})=>{
   const [x,y,right,bottom]=box,canvas=make(right-x,bottom-y),ctx=canvas.getContext('2d');
   ctx.translate(-x,-y);ctx.clip(new Path2D(path));ctx.drawImage(image,0,0);
   return {id,depth,x,y,right,bottom,canvas};
  });
  layers.open={};layers.lastTime=0;
  return layers;
 }
 function loadDoors(){
  return new Promise((resolve,reject)=>{
   const image=new Image();
   image.onload=()=>resolve(image);image.onerror=reject;
   image.src='./chase-door-leaves.svg';
  });
 }
 function doors(ctx,layers,state={},now=0){
  if(!layers.leaves?.complete||!layers.leaves.naturalWidth)return;
  const dt=Math.max(0,Math.min(80,now-layers.lastTime))/1000;
  layers.lastTime=now;
  for(const p of leafInfo){
   const target=Math.max(0,Math.min(1,Number(state[p.id])||0));
   // On initial paint a previously unlocked door is already ajar. During an escape it swings.
   const was=layers.open[p.id]??target,open=layers.open[p.id]=was+Math.sign(target-was)*Math.min(Math.abs(target-was),dt*2.7);
   const [sx,sy,w,h]=p.source;
   ctx.save();ctx.translate(p.hinge,0);
   ctx.transform(1-open*.79,-open*34/(p.far-p.hinge),0,1,0,0);
   ctx.drawImage(layers.leaves,sx,sy,w,h,p.x-p.hinge,p.y,w,h);
   if(open<.15){
    ctx.globalAlpha*=1-open/.15;
    ctx.drawImage(layers.leaves,311,15,70,80,p.lock[0]-p.hinge-19,p.lock[1]-8,35,40);
   }
   ctx.restore();
  }
 }
 function canDraw(item,hero,height=180,width=105){
  return hero.y<=item.depth&&hero.y>=item.y&&hero.y-height<item.bottom&&
   hero.x+width/2>=item.x&&hero.x-width/2<=item.right;
 }
 function draw(ctx,layers,hero,height,width){
  for(const item of layers)if(canDraw(item,hero,height,width))ctx.drawImage(item.canvas,item.x,item.y);
 }
 function drawMask(ctx,layers){for(const item of layers)ctx.drawImage(item.canvas,item.x,item.y);}
 const api={CUTOUTS,makeLayers,loadDoors,canDraw,doors,draw,drawMask};
 root.WillowmereAlchemistForeground=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
