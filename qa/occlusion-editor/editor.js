/* Pixel-level, touch-friendly inspector for the EXISTING healer painting.
 * This page is an offline authoring surface; it cannot overwrite game files.
 * Exported edits are applied by the separately reviewed alpha renderer. */
(()=>{'use strict';
 const W=1122,H=1402,codec=window.WillowmereOcclusionCodec,engine=window.WillowmereHealerForeground;
 const $=id=>document.getElementById(id),cv=$('view'),g=cv.getContext('2d');
 const room=window.WillowmereIndoorLayouts.healer,parts=room.cutouts;
 const map=new Image(),sprite=new Image();
 map.src='/healer/healer-house-v1.webp';sprite.src='/assets/hero-walk-painterly-v1.webp';
 let layers=[],selected='stone-alcove-wall-face',tool='pan',checker=false,pink=true,all=false,before=false,ready=false,frame=1;
 const hero={x:829,y:700},edits=new Map(),pointers=new Map(),view={width:W,height:H,scale:.35,panX:0,panY:0};
 let pinch=null,stroke=false,panPoint=null,needsPaint=false;
 function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
 function status(msg){$('status').textContent=msg;}
 function current(){return layers.find(p=>p.id===selected);}
 function fit(){const r=cv.getBoundingClientRect();view.scale=Math.min((r.width-18)/W,(r.height-18)/H);view.panX=0;view.panY=0;render();}
 function rgbaMask(c){
  const m=document.createElement('canvas');m.width=c.width;m.height=c.height;
  const mg=m.getContext('2d');mg.drawImage(c,0,0);mg.globalCompositeOperation='source-in';mg.fillStyle='white';mg.fillRect(0,0,m.width,m.height);
  mg.globalCompositeOperation='source-over';return m;
 }
 function state(id){
  if(edits.has(id))return edits.get(id);
  const p=layers.find(x=>x.id===id);if(!p)throw new Error('Unknown foreground mask: '+id);
  const pad=35,x=Math.max(0,p.x-pad),y=Math.max(0,p.y-pad);
  const w=Math.min(W,p.bbox.right+pad)-x,h=Math.min(H,p.bbox.bottom+pad)-y;
  const m=document.createElement('canvas');m.width=w;m.height=h;
  const mg=m.getContext('2d');mg.drawImage(p.canvas,p.x-x,p.y-y);
  mg.globalCompositeOperation='source-in';mg.fillStyle='#fff';mg.fillRect(0,0,w,h);mg.globalCompositeOperation='source-over';
  const value={id,x,y,w,h,mask:m,paint:null,tint:null,depth:p.depth,undo:[],redo:[],dirty:false};
  edits.set(id,value);return value;
 }
 function coloredMask(e){
  if(e.tint)return e.tint;
  const c=document.createElement('canvas');c.width=e.w;c.height=e.h;
  const q=c.getContext('2d');q.fillStyle='#ff00ac';q.fillRect(0,0,e.w,e.h);
  q.globalCompositeOperation='destination-in';q.drawImage(e.mask,0,0);q.globalCompositeOperation='source-over';
  e.tint=c;return c;
 }
 function paintedMask(e){
  if(e.paint)return e.paint;
  const c=document.createElement('canvas');c.width=e.w;c.height=e.h;
  const q=c.getContext('2d');q.drawImage(map,-e.x,-e.y);
  q.globalCompositeOperation='destination-in';q.drawImage(e.mask,0,0);q.globalCompositeOperation='source-over';
  e.paint=c;return c;
 }
 function activePiece(p){
  const e=edits.get(p.id);
  if(!e||!e.dirty||(before&&p.id===selected))return p;
  return {id:p.id,depth:e.depth,x:e.x,y:e.y,canvas:paintedMask(e),bbox:{left:e.x,top:e.y,right:e.x+e.w,bottom:e.y+e.h}};
 }
 function originalTint(p){
  if(p._tint)return p._tint;
  const c=document.createElement('canvas');c.width=p.canvas.width;c.height=p.canvas.height;
  const q=c.getContext('2d');q.fillStyle='#ff00ac';q.fillRect(0,0,c.width,c.height);
  q.globalCompositeOperation='destination-in';q.drawImage(p.canvas,0,0);q.globalCompositeOperation='source-over';
  return p._tint=c;
 }
 function fillChecks(ctx){
  for(let y=0;y<H;y+=26)for(let x=0;x<W;x+=26){ctx.fillStyle=(x/26+y/26)%2===0?'#c8c3ce':'#f5f0f4';ctx.fillRect(x,y,26,26);}
 }
 function drawHero(){
  if(!sprite.complete||!sprite.naturalWidth)return;
  const sw=sprite.naturalWidth/4,sh=sprite.naturalHeight/3,w=290*sw/sh;
  g.fillStyle='#06070b66';g.beginPath();g.ellipse(hero.x,hero.y-2,26,8,0,0,Math.PI*2);g.fill();
  g.drawImage(sprite,frame*sw,sh,sw,sh,hero.x-w/2,hero.y-290,w,290);
 }
 function render(){
  if(!ready)return;
  const r=cv.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
  const cw=Math.round(r.width*dpr),ch=Math.round(r.height*dpr);
  if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;}
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#17111e';g.fillRect(0,0,r.width,r.height);
  g.translate(r.width/2+view.panX,r.height/2+view.panY);g.scale(view.scale,view.scale);g.translate(-W/2,-H/2);
  if(checker){fillChecks(g);}else{g.drawImage(map,0,0);drawHero();for(const p of layers){
    const piece=activePiece(p);if(engine.canDraw(piece,hero,290,257))g.drawImage(piece.canvas,piece.x,piece.y);
  }}
  if(pink){const subjects=all?layers:[current()];g.save();g.globalAlpha=checker?.93:all?.36:.52;
   for(const p of subjects){if(!p)continue;const e=edits.get(p.id);
    if(e?.dirty&&!(before&&p.id===selected))g.drawImage(coloredMask(e),e.x,e.y);
    else g.drawImage(originalTint(p),p.x,p.y);
   }g.restore();}
  const p=current(),e=edits.get(selected),b=e?.dirty&&!before?{left:e.x,top:e.y,right:e.x+e.w,bottom:e.y+e.h}:p?.bbox;
  if(b){g.strokeStyle='#ffeb6f';g.lineWidth=2/Math.max(view.scale,.1);g.setLineDash([9/view.scale,7/view.scale]);g.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);g.setLineDash([]);}
  if(!checker){g.beginPath();g.arc(hero.x,hero.y,7/Math.max(view.scale,.3),0,Math.PI*2);g.strokeStyle='#fff08f';g.lineWidth=2/view.scale;g.stroke();}
  $('position').textContent=`${selected} · hero feet (${Math.round(hero.x)}, ${Math.round(hero.y)}) · ${Math.round(view.scale*100)}%${before?' · ORIGINAL':' · EDITED PREVIEW'}`;
 }
 function select(id){
  selected=id;const e=state(id);$('layer').value=id;$('depth').value=e.depth;$('depth-value').textContent=String(e.depth);
  before=false;$('before').setAttribute('aria-pressed','false');render();
 }
 function refresh(e){e.paint=null;e.tint=null;e.dirty=true;needsPaint=true;render();}
 function pushUndo(e){const img=e.mask.getContext('2d').getImageData(0,0,e.w,e.h);
  e.undo.push(img);if(e.undo.length>10)e.undo.shift();e.redo.length=0;}
 function stamp(world){
  const e=state(selected),x=world.x-e.x,y=world.y-e.y,rad=Number($('brush').value),q=e.mask.getContext('2d');
  if(x < -rad||y < -rad||x>e.w+rad||y>e.h+rad)return;
  q.save();q.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';
  if(rad===1){q.fillStyle='#fff';q.fillRect(Math.floor(x),Math.floor(y),1,1);}
  else{const grad=q.createRadialGradient(x,y,0,x,y,rad);grad.addColorStop(0,'#ffffffff');grad.addColorStop(.78,'#ffffffff');grad.addColorStop(1,'#ffffff00');
   q.fillStyle=grad;q.beginPath();q.arc(x,y,rad,0,Math.PI*2);q.fill();}
  q.restore();refresh(e);
 }
 function actStack(undo){const e=state(selected),from=undo?e.undo:e.redo,to=undo?e.redo:e.undo;
  if(!from.length)return;const q=e.mask.getContext('2d');to.push(q.getImageData(0,0,e.w,e.h));q.putImageData(from.pop(),0,0);refresh(e);}
 function onCanvasPoint(event){return codec.position(event,cv.getBoundingClientRect(),view);}
 function toolButton(name){tool=name;for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===name));}
 function doPan(e){if(!panPoint)return;view.panX+=e.clientX-panPoint.clientX;view.panY+=e.clientY-panPoint.clientY;panPoint=e;render();}
 function pinchData(){const [a,b]=[...pointers.values()];return{dist:Math.hypot(a.x-b.x,a.y-b.y),scale:view.scale,panX:view.panX,panY:view.panY,mx:(a.x+b.x)/2,my:(a.y+b.y)/2};}
 cv.addEventListener('pointerdown',e=>{
  if(!ready)return;e.preventDefault();cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){stroke=false;pinch=pinchData();return;}
  const world=onCanvasPoint(e);
  if(tool==='hero'){hero.x=clamp(world.x,0,W);hero.y=clamp(world.y,0,H);render();}
  else if(tool==='add'||tool==='erase'){const m=state(selected);pushUndo(m);stroke=true;stamp(world);}
  else panPoint=e;
 });
 cv.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2&&pinch){const p=pinchData();view.scale=clamp(pinch.scale*p.dist/Math.max(1,pinch.dist),.12,12);
    view.panX=pinch.panX+p.mx-pinch.mx;view.panY=pinch.panY+p.my-pinch.my;render();return;}
  if(stroke)stamp(onCanvasPoint(e));else if(tool==='hero'){const w=onCanvasPoint(e);hero.x=clamp(w.x,0,W);hero.y=clamp(w.y,0,H);render();}
  else if(tool==='pan')doPan(e);
 });
 function pointerEnd(e){pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;stroke=false;panPoint=null;}
 cv.addEventListener('pointerup',pointerEnd);cv.addEventListener('pointercancel',pointerEnd);
 function download(name,contents){const blob=new Blob([contents],{type:'text/javascript;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500);}
 function exportMasks(){
  // Retain earlier approved masks when exporting a correction to just one
  // wall, so installing the exported file cannot accidentally revert them.
  const result={version:1,original:[W,H],masks:{...(window.WillowmereHealerMaskEdits?.masks||{})}};
  for(const [id,e] of edits){if(!e.dirty)continue;
   const rgba=e.mask.getContext('2d').getImageData(0,0,e.w,e.h);
   result.masks[id]={x:e.x,y:e.y,width:e.w,height:e.h,depth:e.depth,runs:codec.encode(rgba)};
  }
  const count=Object.keys(result.masks).length;
  if(!count){status('No edited layers yet. Use a brush, eraser, or adjust depth first.');return;}
  download('foreground-mask-edits.js','/* Willowmere pixel-level foreground alpha; review before installing. */\nwindow.WillowmereHealerMaskEdits='+JSON.stringify(result)+';\n');
  status(`Exported ${count} layer${count===1?'':'s'}. This file replaces healer/foreground-mask-edits.js after PR review; the original artwork and saves remain untouched.`);
 }
 for(const piece of parts){const o=document.createElement('option');o.value=piece.id;o.textContent=piece.id;$('layer').append(o);}
 $('layer').addEventListener('change',e=>select(e.target.value));
 document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>toolButton(b.dataset.tool)));
 $('brush').oninput=e=>$('brush-value').textContent=e.target.value+' px';
 $('depth').oninput=e=>{const v=Number(e.target.value),m=state(selected);m.depth=v;m.dirty=true;$('depth-value').textContent=String(v);render();};
 $('frame').oninput=e=>{frame=Number(e.target.value);$('frame-value').textContent=String(frame);render();};
 $('zoom-in').onclick=()=>{view.scale=clamp(view.scale*1.4,.12,12);render();};
 $('zoom-out').onclick=()=>{view.scale=clamp(view.scale/1.4,.12,12);render();};$('fit').onclick=fit;
 for(const [id,fn] of [['checker',()=>checker=!checker],['pink',()=>pink=!pink],['all',()=>all=!all],['before',()=>before=!before]])
  $(id).onclick=()=>{$(id).setAttribute('aria-pressed',String(fn()));render();};
 $('undo').onclick=()=>actStack(true);$('redo').onclick=()=>actStack(false);
 $('reset').onclick=()=>{const id=selected;edits.delete(id);state(id);select(id);status(`Reset ${id} to the current game mask.`);};
 $('export').onclick=exportMasks;
 window.addEventListener('resize',()=>render());
 Promise.all([new Promise((resolve,reject)=>{map.onload=resolve;map.onerror=reject;}),new Promise(resolve=>{sprite.onload=resolve;sprite.onerror=resolve;})]).then(()=>{
  layers=engine.create(map,parts);if(layers.length!==parts.length)throw new Error('Missing masks: editor needs one genuine foreground layer per cutout');
  ready=true;select(selected);fit();status(`Loaded ${layers.length} genuine alpha layers at ${W} × ${H} original pixels. The right stone wall is included. Zoom in and trace any incorrect edge.`);
 }).catch(error=>{status('Could not load editor: '+error.message);$('position').textContent='Artwork or alpha layer failed to load';});
})();
