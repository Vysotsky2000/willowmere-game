/* The actual painted scarecrow steps off its post for a few heartbeats.
   Uses a clipped sample of the village artwork, not a vector replacement. */
(()=>{'use strict';
 const origin={x:1192,y:476,w:58,h:84},pivot={x:1220,y:527};
 const outline=[
   [1217,479],[1228,479],[1230,485],[1239,489],[1241,495],
   [1236,498],[1244,502],[1246,508],[1237,511],[1232,507],
   [1230,516],[1228,530],[1230,549],[1222,555],[1219,540],
   [1216,554],[1208,551],[1210,528],[1207,512],
   [1196,512],[1194,506],[1206,501],[1210,499],
   [1205,494],[1207,488],[1215,486]
 ];
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function create({audio=null,makeCanvas=()=>document.createElement('canvas')}){
  let sprite=null,patch=null,active=false,age=0,preview=false,position={x:0,y:0},creaked=false;
  function polygon(g){g.beginPath();outline.forEach(([x,y],i)=>i?g.lineTo(x-origin.x,y-origin.y):g.moveTo(x-origin.x,y-origin.y));g.closePath();}
  function prepare(map){
   if(sprite||!map)return;
   const {x,y,w,h}=origin;
   sprite=makeCanvas();sprite.width=w;sprite.height=h;
   const sg=sprite.getContext('2d');sg.save();polygon(sg);sg.clip();
   sg.drawImage(map,x,y,w,h,0,0,w,h);sg.restore();
   // The hat and straw body were already painted into the master map. Fill
   // only their shaped silhouette with neighbouring garden pigments while
   // moving the cutout; never paste a rectangular patch of foliage.
   patch=makeCanvas();patch.width=w;patch.height=h;
   const pg=patch.getContext('2d',{willReadFrequently:true});
   const src=map.getContext('2d',{willReadFrequently:true});
   const old=src.getImageData(x-5,y,w+10,h).data;
   const left=src.getImageData(x-17,y,w,h).data;
   const right=src.getImageData(x+18,y,w,h).data;
   const image=pg.createImageData(w,h);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const at=(j*w+i)*4,li=at,ri=at;
    const mix=Math.max(.1,Math.min(.9,(i-9)/(w-18)));
    for(let c=0;c<3;c++){
     const a=left[li+c],b=right[ri+c];
     const texture=old[(j*(w+10)+i+5)*4+c];
     image.data[at+c]=Math.round((a*(1-mix)+b*mix)*.91+texture*.09);
    }
    image.data[at+3]=255;
   }
   pg.putImageData(image,0,0);
   pg.globalCompositeOperation='destination-in';
   const mask=makeCanvas();mask.width=w;mask.height=h;
   const mg=mask.getContext('2d');polygon(mg);mg.fillStyle='#fff';mg.fill();
   pg.save();pg.filter='blur(2px)';pg.drawImage(mask,0,0);pg.restore();
  }
  function eligible(state){return !!sprite&&(state.preview||state.forced||distance(state.hero,pivot)<390);}
  function start(state){if(!sprite)return false;active=true;age=0;preview=!!state.preview;creaked=false;position={x:0,y:0};return true;}
  function tick(dt){
   if(!active)return false;
   age+=dt;
   const progress=Math.max(0,Math.min(1,(age-(preview?.55:2.5))/2.6));
   const ease=progress*progress*(3-2*progress);
   const recoil=Math.max(0,Math.min(1,(age-(preview?8:10))/1.7));
   const slide=ease*(1-recoil);
   position={x:slide*18,y:slide*-7,angle:slide*.14+Math.sin(age*1.8)*slide*.035};
   if(!creaked&&progress>.11){creaked=true;audio?.sound?.('cloth',pivot.x,pivot.y);}
   return age<(preview?12:13.5);
  }
  function draw(g){
   if(!active||!sprite)return;
   g.save();
   if(patch)g.drawImage(patch,origin.x,origin.y);
   // Shadows remain very close to the boots. Deliberately no bright halo.
   g.fillStyle='rgba(3,7,12,.28)';g.beginPath();g.ellipse(pivot.x+position.x,pivot.y+25+position.y,16,5,0,0,Math.PI*2);g.fill();
   g.translate(pivot.x+position.x,pivot.y+position.y);
   g.rotate(position.angle||0);
   g.drawImage(sprite,origin.x-pivot.x,origin.y-pivot.y);
   g.restore();
  }
  function cancel(){active=false;audio?.hush?.();}
  return{id:'scarecrow',cooldown:175,intensity:.7,prepare,eligible,start,tick,draw,cancel,
    status:()=>active?{age,preview,position:{...position}}:null};
 }
 window.WillowmereScarecrowHaunting={create};
})();
