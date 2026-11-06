// Inspect the real painted master beneath every building and its foreground
// occlusion mask. Diagnostic-only; never modifies production artwork or saves.
const fs=require('node:fs');
const vm=require('node:vm');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const html=fs.readFileSync('village-2d/index.html','utf8');
const start=html.indexOf('const buildings=[');
const end=html.indexOf('    // Skill checks use the same',start);
const founding=html.slice(html.indexOf('const foundations=['),html.indexOf('    buildings.forEach(',start));
const scope={};
vm.runInNewContext(`const poly=(...p)=>p;${html.slice(start,end)}${founding};globalThis.review={buildings,foundations};`,scope);
const {buildings,foundations}=scope.review;
(async()=>{
 const img=await loadImage('village-2d/willowmere-overworld-lamps-v2.png');
 const cutout=process.env.HOUSE_CUTOUT==='1';
 const detail=Number(process.env.HOUSE_DETAIL);
 if(Number.isInteger(detail)&&detail>=1&&detail<=buildings.length){
  const b=buildings[detail-1],poly=b.shape;
  const lowX=Math.floor((Math.min(...poly.map(v=>v[0]))-36)/20)*20;
  const highX=Math.ceil((Math.max(...poly.map(v=>v[0]))+36)/20)*20;
  const lowY=Math.floor((Math.min(...poly.map(v=>v[1]))-36)/20)*20;
  const highY=Math.ceil((Math.max(...poly.map(v=>v[1]))+36)/20)*20;
  const scale=3,canvas=createCanvas((highX-lowX)*scale,(highY-lowY)*scale),g=canvas.getContext('2d');
  g.scale(scale,scale);g.translate(-lowX,-lowY);
  g.drawImage(img,lowX,lowY,highX-lowX,highY-lowY,lowX,lowY,highX-lowX,highY-lowY);
  g.lineWidth=.4;g.strokeStyle='rgba(255,255,255,.48)';g.font='6px Arial';g.fillStyle='#fff';
  for(let x=lowX;x<=highX;x+=20){g.beginPath();g.moveTo(x,lowY);g.lineTo(x,highY);g.stroke();g.fillText(x,x+1,lowY+8);}
  for(let y=lowY;y<=highY;y+=20){g.beginPath();g.moveTo(lowX,y);g.lineTo(highX,y);g.stroke();g.fillText(y,lowX+2,y-2);}
  g.beginPath();poly.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.strokeStyle='#fff13f';g.lineWidth=1.8;g.stroke();
  g.beginPath();foundations[detail-1].forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.strokeStyle='#55ffbd';g.stroke();
  const filename=`/tmp/willowmere-qa/house-${detail}-detail.png`;
  fs.mkdirSync('/tmp/willowmere-qa',{recursive:true});fs.writeFileSync(filename,canvas.toBuffer('image/png'));
  console.log(`${b.name} ${filename}`);return;
 }
 const out=createCanvas(1400,1750),g=out.getContext('2d');
 g.fillStyle='#111923';g.fillRect(0,0,1400,1750);
 for(let n=0;n<buildings.length;n++){
  const b=buildings[n],p=b.shape;
  const minX=Math.min(...p.map(v=>v[0]))-43,maxX=Math.max(...p.map(v=>v[0]))+43;
  const minY=Math.min(...p.map(v=>v[1]))-50,maxY=Math.max(...p.map(v=>v[1]))+51;
  const cardX=(n%2)*700+15,cardY=Math.floor(n/2)*350+17;
  const w=670,h=315,scale=Math.min(w/(maxX-minX),h/(maxY-minY));
  const x=cardX+(w-(maxX-minX)*scale)/2,y=cardY+30+(h-30-(maxY-minY)*scale)/2;
  g.save();g.translate(x,y);g.scale(scale,scale);g.translate(-minX,-minY);
  if(cutout){
   g.fillStyle='#383447';g.fillRect(minX,minY,maxX-minX,maxY-minY);
   g.beginPath();p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.clip();
  }
  g.drawImage(img,minX,minY,maxX-minX,maxY-minY,minX,minY,maxX-minX,maxY-minY);
  g.beginPath();p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();
  if(!cutout){g.fillStyle='rgba(255,44,37,.27)';g.fill();}
  g.lineWidth=2.8/scale;g.strokeStyle='#ffec67';g.stroke();
  g.beginPath();foundations[n].forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();
  if(!cutout){g.strokeStyle='#64ff9d';g.lineWidth=2.8/scale;g.stroke();}
  g.restore();
  g.font='bold 21px Georgia';g.fillStyle='#efe9ca';g.fillText(`${n+1}. ${b.name}`,cardX+10,cardY+20);
 }
 const output=cutout?'/tmp/willowmere-qa/house-extracted-silhouettes.png':'/tmp/willowmere-qa/house-cutout-overlays.png';fs.mkdirSync('/tmp/willowmere-qa',{recursive:true});
 fs.writeFileSync(output,out.toBuffer('image/png'));
 console.log(`Rendered ${buildings.length} overlays: ${output}`);
})();
