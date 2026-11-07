/* Pixel-level, touch-friendly inspector for the EXISTING healer painting.
 * This page is an offline authoring surface; it cannot overwrite game files.
 * Exported edits are applied by the separately reviewed alpha renderer. */
(()=>{'use strict';
 const W=1122,H=1402,codec=window.WillowmereOcclusionCodec,smart=window.WillowmereSmartMask,engine=window.WillowmereHealerForeground;
 const $=id=>document.getElementById(id),cv=$('view'),g=cv.getContext('2d');
 const room=window.WillowmereIndoorLayouts.healer,parts=room.cutouts;
 const map=new Image(),sprite=new Image();
 map.src='/healer/healer-house-v1.webp';sprite.src='/assets/hero-walk-painterly-v1.webp';
 let layers=[],selected='stone-alcove-wall-face',tool='pan',checker=false,pink=true,all=false,before=false,ready=false,frame=1;
 const hero={x:829,y:700},edits=new Map(),pointers=new Map(),view={width:W,height:H,scale:.35,panX:0,panY:0};
 const floorGuard=smart.makeGuard(W,H),userFloor=new Uint8Array(W*H),outlines=new Map();
 const cursor={x:840,y:560};let imagePixels=null,floorShown=false,floorTint=null,floorCandidate=[],candidateTint=null;
 let activePoint=null,loupe=null,pinch=null,stroke=false,panPoint=null;
 function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
 function status(msg){$('status').textContent=msg;}
 function current(){return layers.find(p=>p.id===selected);}
 function fit(){const r=cv.getBoundingClientRect();view.scale=Math.min((r.width-18)/W,(r.height-18)/H);view.panX=0;view.panY=0;render();}
 function sanitize(e){const q=e.mask.getContext('2d'),rgba=q.getImageData(0,0,e.w,e.h);
  const removed=smart.protectAlpha(rgba,{x:e.x,y:e.y,width:e.w,height:e.h},floorGuard,W);
  if(removed)q.putImageData(rgba,0,0);
  return removed;
 }
 function floorCanvas(indices){
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const q=c.getContext('2d'),d=q.createImageData(W,H);
  if(indices){for(const idx of indices){const p=idx*4;d.data[p]=65;d.data[p+1]=240;d.data[p+2]=255;d.data[p+3]=135;}}
  else for(let i=0;i<floorGuard.length;i++)if(floorGuard[i]){const p=i*4;d.data[p]=40;d.data[p+1]=198;d.data[p+2]=247;d.data[p+3]=90;}
  q.putImageData(d,0,0);return c;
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
 function draft(){return outlines.get(selected);}
 function drawDraft(){
  const d=draft();if(!d)return;
  g.lineWidth=2.5/view.scale;g.strokeStyle='#57fae0';g.fillStyle='#ffee66';
  for(let loop=0;loop<d.loops.length;loop++){
   const vertices=d.loops[loop];g.beginPath();g.moveTo(...vertices[0]);
   for(let i=1;i<vertices.length;i++)g.lineTo(...vertices[i]);g.closePath();g.stroke();
   for(let i=0;i<vertices.length;i++){
    const v=vertices[i],picked=d.active?.loop===loop&&d.active?.index===i;
    g.beginPath();g.arc(v[0],v[1],(picked?10:6)/view.scale,0,Math.PI*2);
    g.fillStyle=picked?'#fff':'#ffe66c';g.fill();g.strokeStyle='#293039';g.stroke();
   }
  }
 }
 function drawLoupe(rect,dpr){
  if(!loupe||!ready)return;
  const x=clamp(loupe.sx,69,rect.width-69),above=loupe.sy>150;
  const y=clamp(loupe.sy+(above?-104:104),66,rect.height-66),radius=58;
  g.save();g.setTransform(dpr,0,0,dpr,0,0);
  g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.clip();
  g.fillStyle='#222';g.fillRect(x-radius,y-radius,radius*2,radius*2);
  g.translate(x,y);g.scale(10,10);g.translate(-loupe.world.x,-loupe.world.y);
  g.drawImage(map,0,0);
  const p=current(),e=edits.get(selected);
  if(pink&&p){g.globalAlpha=.62;
   if(e?.dirty)g.drawImage(coloredMask(e),e.x,e.y);else g.drawImage(originalTint(p),p.x,p.y);
   g.globalAlpha=1;
  }
  g.restore();
  g.save();g.setTransform(dpr,0,0,dpr,0,0);
  g.strokeStyle='#ffec6a';g.lineWidth=2.5;g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.stroke();
  g.strokeStyle='#fff';g.lineWidth=1;g.beginPath();g.moveTo(x-15,y);g.lineTo(x+15,y);g.moveTo(x,y-15);g.lineTo(x,y+15);g.stroke();
  g.font='12px ui-monospace,monospace';g.textAlign='center';g.fillStyle='#fff';g.fillText(`${Math.round(loupe.world.x)}, ${Math.round(loupe.world.y)}`,x,y+radius+14);
  g.restore();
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
  if(floorShown){if(!floorTint)floorTint=floorCanvas();g.drawImage(floorTint,0,0);}
  if(floorCandidate.length){if(!candidateTint)candidateTint=floorCanvas(floorCandidate);g.drawImage(candidateTint,0,0);}
  const p=current(),e=edits.get(selected),b=e?.dirty&&!before?{left:e.x,top:e.y,right:e.x+e.w,bottom:e.y+e.h}:p?.bbox;
  if(b){g.strokeStyle='#ffeb6f';g.lineWidth=2/Math.max(view.scale,.1);g.setLineDash([9/view.scale,7/view.scale]);g.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);g.setLineDash([]);}
  if(!checker){g.beginPath();g.arc(hero.x,hero.y,7/Math.max(view.scale,.3),0,Math.PI*2);g.strokeStyle='#fff08f';g.lineWidth=2/view.scale;g.stroke();}
  drawDraft();
  if(tool==='cursor'||tool==='outline'){
   g.strokeStyle='#fffbcc';g.lineWidth=1.5/view.scale;g.beginPath();g.moveTo(cursor.x-9/view.scale,cursor.y);g.lineTo(cursor.x+9/view.scale,cursor.y);
   g.moveTo(cursor.x,cursor.y-9/view.scale);g.lineTo(cursor.x,cursor.y+9/view.scale);g.stroke();
  }
  $('position').textContent=`${selected} · cursor (${Math.round(cursor.x)}, ${Math.round(cursor.y)}) · ${Math.round(view.scale*100)}%${before?' · ORIGINAL':' · EDITED PREVIEW'}`;
  $('cursor-coords').textContent=`Precision cursor: X ${Math.round(cursor.x)} · Y ${Math.round(cursor.y)}. ${floorGuard[clamp(Math.round(cursor.y),0,H-1)*W+clamp(Math.round(cursor.x),0,W-1)]?'Protected floor: opacity forbidden.':'Unclassified or object pixel; inspect before adding opacity.'}`;
  drawLoupe(r,dpr);
 }
 function select(id){
  selected=id;const e=state(id);$('layer').value=id;$('depth').value=e.depth;$('depth-value').textContent=String(e.depth);
  before=false;$('before').setAttribute('aria-pressed','false');render();
 }
 function refresh(e){sanitize(e);e.paint=null;e.tint=null;e.dirty=true;render();}
 function pushUndo(e){const img=e.mask.getContext('2d').getImageData(0,0,e.w,e.h);
  e.undo.push(img);if(e.undo.length>10)e.undo.shift();e.redo.length=0;}
 function setPixel(x,y,opaque){
  const e=state(selected),wx=Math.floor(x),wy=Math.floor(y),px=wx-e.x,py=wy-e.y;
  if(px<0||py<0||px>=e.w||py>=e.h){status('Cursor is outside this mask’s edit area. Select a nearby point.');return;}
  if(opaque&&floorGuard[wy*W+wx]){status('This pixel is confirmed floor. It must remain transparent.');return;}
  pushUndo(e);const q=e.mask.getContext('2d');if(opaque){q.fillStyle='#fff';q.fillRect(px,py,1,1);}else q.clearRect(px,py,1,1);
  refresh(e);
 }
 function stamp(world){
  const e=state(selected),x=world.x-e.x,y=world.y-e.y,rad=Number($('brush').value),q=e.mask.getContext('2d');
  if(x < -rad||y < -rad||x>e.w+rad||y>e.h+rad)return;
  if(tool==='add'){
   const px=clamp(Math.floor(world.x),0,W-1),py=clamp(Math.floor(world.y),0,H-1);
   if(floorGuard[py*W+px]){status('Protected floor: adding opaque pixels here is blocked.');return;}
  }
  q.save();q.globalCompositeOperation=tool==='erase'?'destination-out':'source-over';
  if(rad===1){q.fillStyle='#fff';q.fillRect(Math.floor(x),Math.floor(y),1,1);}
  else{const grad=q.createRadialGradient(x,y,0,x,y,rad);grad.addColorStop(0,'#ffffffff');grad.addColorStop(.78,'#ffffffff');grad.addColorStop(1,'#ffffff00');
   q.fillStyle=grad;q.beginPath();q.arc(x,y,rad,0,Math.PI*2);q.fill();}
  q.restore();refresh(e);
 }
 function actStack(undo){const e=state(selected),from=undo?e.undo:e.redo,to=undo?e.redo:e.undo;
  if(!from.length)return;const q=e.mask.getContext('2d');to.push(q.getImageData(0,0,e.w,e.h));q.putImageData(from.pop(),0,0);refresh(e);}
 function copyLoops(loops){return loops.map(loop=>loop.map(p=>[...p]));}
 function recordOutline(d){d.undo.push(copyLoops(d.loops));if(d.undo.length>14)d.undo.shift();d.redo.length=0;}
 function undoOutline(undo){const d=draft();if(!d)return false;const from=undo?d.undo:d.redo,to=undo?d.redo:d.undo;
  if(!from.length)return false;to.push(copyLoops(d.loops));d.loops=from.pop();render();return true;}
 function closestPoint(world){const d=draft();if(!d)return null;let nearest=null,best=Infinity;
  d.loops.forEach((loop,li)=>loop.forEach((v,i)=>{const dist=Math.hypot(v[0]-world.x,v[1]-world.y);
   if(dist<best){best=dist;nearest={loop:li,index:i};}}));
  return best*view.scale<30?nearest:null;
 }
 function insertAtEdge(world){const d=draft();if(!d)return null;let best=Infinity,picked=null;
  d.loops.forEach((loop,li)=>loop.forEach((v,i)=>{
   const n=loop[(i+1)%loop.length],dx=n[0]-v[0],dy=n[1]-v[1];
   const t=clamp(((world.x-v[0])*dx+(world.y-v[1])*dy)/Math.max(1,dx*dx+dy*dy),0,1);
   const distance=Math.hypot(world.x-v[0]-t*dx,world.y-v[1]-t*dy);
   if(distance<best){best=distance;picked={loop:li,index:i+1};}
  }));
  if(best*view.scale>24)return null;
  recordOutline(d);d.loops[picked.loop].splice(picked.index,0,[Math.round(world.x),Math.round(world.y)]);
  return picked;
 }
 function proposeOutline(){
  const paths=engine.OUTLINES[selected],loops=smart.fromPaths(paths);
  if(!loops){status('This object has curved or compound edges. Automatic control points are currently supported for straight-edged wall fragments; use Pixel cursor for exact 1-pixel corrections.');return;}
  const corrected=loops.map(loop=>loop.map(([x,y])=>{
   const p=smart.snapEdge(imagePixels,W,H,x,y,floorGuard,5);return p?[p.x,p.y]:[x,y];
  }));
  outlines.set(selected,{loops:corrected,active:null,undo:[],redo:[]});toolButton('outline');
  status(`Suggested ${corrected.reduce((n,loop)=>n+loop.length,0)} boundary points from the painted wall and the existing silhouette. The proposal is not applied yet. Tap a yellow point to refine, then Apply outline.`);
  render();
 }
 function applyOutline(){const d=draft();if(!d){status('Choose Suggest from artwork first.');return;}
  const e=state(selected),q=e.mask.getContext('2d');pushUndo(e);
  const keepHoles=selected==='stone-alcove-wall-face'?['right-wall-lantern','hanging-dried-herbs'].map(id=>engine.OUTLINES[id].join(' ')):[];
  const blocked=smart.paintOutline(q,d.loops,{x:e.x,y:e.y,width:e.w,height:e.h},keepHoles,floorGuard,W);
  refresh(e);
  status(`Applied the reviewed wall outline. ${blocked} protected floor pixel${blocked===1?'':'s'} kept transparent. Use Before / after and Place hero before exporting.`);
 }
 function nudge(dx,dy){const d=draft();if(tool==='outline'&&d?.active){
   recordOutline(d);const v=d.loops[d.active.loop][d.active.index];v[0]=clamp(v[0]+dx,0,W-1);v[1]=clamp(v[1]+dy,0,H-1);
   cursor.x=v[0];cursor.y=v[1];
  }else{cursor.x=clamp(Math.round(cursor.x)+dx,0,W-1);cursor.y=clamp(Math.round(cursor.y)+dy,0,H-1);}render();
 }
 function suggestFloorHere(world){
  floorCandidate=smart.suggestFloor(imagePixels,W,H,world.x,world.y,95,Number($('floor-tolerance').value));
  candidateTint=null;$('confirm-floor').disabled=floorCandidate.length===0;
  status(`Suggested ${floorCandidate.length} connected floor pixels. Inspect the cyan patch before confirming; painted stone can resemble planks. Nothing has changed yet.`);
  render();
 }
 function confirmFloor(){
  for(const index of floorCandidate){floorGuard[index]=1;userFloor[index]=1;}
  const count=floorCandidate.length;floorCandidate=[];candidateTint=null;floorTint=null;
  $('confirm-floor').disabled=true;
  let removed=0;for(const e of edits.values()){const n=sanitize(e);if(n){removed+=n;refresh(e);}}
  status(`Protected ${count} additional floor pixels. Removed ${removed} newly forbidden alpha pixels. Opaque drawing is blocked here, including in exported masks.`);
  render();
 }
 function onCanvasPoint(event){return codec.position(event,cv.getBoundingClientRect(),view);}
 function toolButton(name){tool=name;for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===name));}
 function pointCursor(e,world){cursor.x=clamp(Math.round(world.x),0,W-1);cursor.y=clamp(Math.round(world.y),0,H-1);
  const r=cv.getBoundingClientRect();loupe={sx:e.clientX-r.left,sy:e.clientY-r.top,world:{x:cursor.x,y:cursor.y}};
 }
 function doPan(e){if(!panPoint)return;view.panX+=e.clientX-panPoint.clientX;view.panY+=e.clientY-panPoint.clientY;panPoint=e;render();}
 function pinchData(){const [a,b]=[...pointers.values()];return{dist:Math.hypot(a.x-b.x,a.y-b.y),scale:view.scale,panX:view.panX,panY:view.panY,mx:(a.x+b.x)/2,my:(a.y+b.y)/2};}
 cv.addEventListener('pointerdown',e=>{
  if(!ready)return;e.preventDefault();cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){stroke=false;activePoint=null;loupe=null;pinch=pinchData();return;}
  const world=onCanvasPoint(e);
  if(tool==='hero'){hero.x=clamp(world.x,0,W);hero.y=clamp(world.y,0,H);render();}
  else if(tool==='add'||tool==='erase'){pointCursor(e,world);const m=state(selected);pushUndo(m);stroke=true;stamp(world);}
  else if(tool==='cursor'){pointCursor(e,world);render();}
  else if(tool==='floor'){pointCursor(e,world);suggestFloorHere(world);}
  else if(tool==='outline'){
   pointCursor(e,world);const d=draft(),near=closestPoint(world);
   if(d&&near){recordOutline(d);d.active=near;activePoint=near;render();}
   else if(d){const inserted=insertAtEdge(world);
    if(inserted){d.active=inserted;activePoint=inserted;render();status('Inserted a new boundary point. Drag it, or use the arrows for exact one-pixel changes.');}
    else status('Tap a yellow point or a turquoise outline segment to adjust its boundary.');
   }else status('Choose Suggest from artwork first.');
  }
  else panPoint=e;
 });
 cv.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2&&pinch){const p=pinchData();view.scale=clamp(pinch.scale*p.dist/Math.max(1,pinch.dist),.12,12);
    view.panX=pinch.panX+p.mx-pinch.mx;view.panY=pinch.panY+p.my-pinch.my;render();return;}
  const w=onCanvasPoint(e);
  if(stroke){pointCursor(e,w);stamp(w);}
  else if(tool==='hero'){hero.x=clamp(w.x,0,W);hero.y=clamp(w.y,0,H);render();}
  else if(tool==='cursor'){pointCursor(e,w);render();}
  else if(tool==='outline'&&activePoint){
   pointCursor(e,w);const d=draft(),v=d.loops[activePoint.loop][activePoint.index];v[0]=cursor.x;v[1]=cursor.y;render();
  }
  else if(tool==='pan')doPan(e);
 });
 function pointerEnd(e){
  if(activePoint&&$('snap-points').checked){const d=draft(),v=d.loops[activePoint.loop][activePoint.index];
   const nearest=smart.snapEdge(imagePixels,W,H,v[0],v[1],floorGuard,4);
   if(nearest){v[0]=nearest.x;v[1]=nearest.y;cursor.x=v[0];cursor.y=v[1];}
  }
  pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;
  activePoint=null;loupe=null;stroke=false;panPoint=null;render();
 }
 cv.addEventListener('pointerup',pointerEnd);cv.addEventListener('pointercancel',pointerEnd);
 function download(name,contents){const blob=new Blob([contents],{type:'text/javascript;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500);}
 function exportMasks(){
  // Retain earlier approved masks when exporting a correction to just one
  // wall, so installing the exported file cannot accidentally revert them.
  const result={version:1,original:[W,H],masks:{...(window.WillowmereHealerMaskEdits?.masks||{})},
   protectedFloorRuns:smart.encodeBinary(userFloor)};
  for(const [id,e] of edits){if(!e.dirty)continue;
   sanitize(e);
   const rgba=e.mask.getContext('2d').getImageData(0,0,e.w,e.h);
   result.masks[id]={x:e.x,y:e.y,width:e.w,height:e.h,depth:e.depth,runs:codec.encode(rgba)};
  }
  const count=Object.keys(result.masks).length;
  if(!count&&!result.protectedFloorRuns.length){status('No edited layers or confirmed extra floor yet. Suggest an outline or mark floor first.');return;}
  download('foreground-mask-edits.js','/* Willowmere pixel-level foreground alpha; review before installing. */\nwindow.WillowmereHealerMaskEdits='+JSON.stringify(result)+';\n');
  status(`Exported ${count} layer${count===1?'':'s'}. This file replaces healer/foreground-mask-edits.js after PR review; the original artwork and saves remain untouched.`);
 }
 for(const piece of parts){const o=document.createElement('option');o.value=piece.id;o.textContent=piece.id;$('layer').append(o);}
 $('layer').addEventListener('change',e=>select(e.target.value));
 document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>toolButton(b.dataset.tool)));
 $('auto-outline').onclick=proposeOutline;
 $('apply-outline').onclick=applyOutline;
 $('discard-outline').onclick=()=>{outlines.delete(selected);activePoint=null;render();status('Discarded the uncommitted outline proposal. The current alpha is unchanged.');};
 for(const [id,dx,dy] of [['nudge-up',0,-1],['nudge-down',0,1],['nudge-left',-1,0],['nudge-right',1,0]])
  $(id).onclick=()=>nudge(dx,dy);
 $('pixel-add').onclick=()=>setPixel(cursor.x,cursor.y,true);
 $('pixel-erase').onclick=()=>setPixel(cursor.x,cursor.y,false);
 $('show-floor').onclick=()=>{floorShown=!floorShown;$('show-floor').setAttribute('aria-pressed',String(floorShown));render();};
 $('confirm-floor').onclick=confirmFloor;
 $('cancel-floor').onclick=()=>{floorCandidate=[];candidateTint=null;$('confirm-floor').disabled=true;render();status('Discarded the floor suggestion. Existing protected floor is unchanged.');};
 $('floor-tolerance').oninput=e=>$('floor-tolerance-value').textContent=e.target.value;
 $('brush').oninput=e=>$('brush-value').textContent=e.target.value+' px';
 $('depth').oninput=e=>{const v=Number(e.target.value),m=state(selected);m.depth=v;m.dirty=true;$('depth-value').textContent=String(v);render();};
 $('frame').oninput=e=>{frame=Number(e.target.value);$('frame-value').textContent=String(frame);render();};
 $('zoom-in').onclick=()=>{view.scale=clamp(view.scale*1.4,.12,12);render();};
 $('zoom-out').onclick=()=>{view.scale=clamp(view.scale/1.4,.12,12);render();};$('fit').onclick=fit;
 for(const [id,fn] of [['checker',()=>checker=!checker],['pink',()=>pink=!pink],['all',()=>all=!all],['before',()=>before=!before]])
  $(id).onclick=()=>{$(id).setAttribute('aria-pressed',String(fn()));render();};
 $('undo').onclick=()=>{if(!undoOutline(true))actStack(true);};
 $('redo').onclick=()=>{if(!undoOutline(false))actStack(false);};
 $('reset').onclick=()=>{const id=selected;edits.delete(id);state(id);select(id);status(`Reset ${id} to the current game mask.`);};
 $('export').onclick=exportMasks;
 window.addEventListener('resize',()=>render());
 Promise.all([new Promise((resolve,reject)=>{map.onload=resolve;map.onerror=reject;}),new Promise(resolve=>{sprite.onload=resolve;sprite.onerror=resolve;})]).then(()=>{
  layers=engine.create(map,parts);if(layers.length!==parts.length)throw new Error('Missing masks: editor needs one genuine foreground layer per cutout');
  const imageBuffer=document.createElement('canvas');imageBuffer.width=W;imageBuffer.height=H;
  const imgCtx=imageBuffer.getContext('2d',{willReadFrequently:true});imgCtx.drawImage(map,0,0);imagePixels=imgCtx.getImageData(0,0,W,H);
  smart.decodeBinary(userFloor,window.WillowmereHealerMaskEdits?.protectedFloorRuns||[]);
  for(let i=0;i<userFloor.length;i++)if(userFloor[i])floorGuard[i]=1;
  ready=true;select(selected);fit();status(`Loaded ${layers.length} original alpha layers. Verified floor is protected from opaque painting. Try Suggest from artwork, then adjust a few yellow points with the loupe and 1-pixel arrows.`);
 }).catch(error=>{status('Could not load editor: '+error.message);$('position').textContent='Artwork or alpha layer failed to load';});
})();
