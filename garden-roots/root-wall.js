/* Wall paint in the original 1024 × 1536 chamber coordinates. The same wall
   is used in the room and in the interactive close-up, always behind actors. */
(function(){
  'use strict';
  const view={x:139,y:66,w:748,h:478};
  const carving={x:300,y:261,w:424,h:271};
  const roots=[
    {name:'upper left',x:304,y:139,angle:.12,path:'M304 139 C349 134 343 179 379 205 S436 233 453 249 Q480 260 494 286'},
    {name:'upper right',x:749,y:133,angle:-.30,path:'M749 133 C695 151 677 195 627 206 S574 236 553 253 Q534 274 526 295'},
    {name:'lower left',x:285,y:409,angle:-.99,path:'M285 409 C292 368 345 358 370 334 S391 304 426 287 Q475 270 489 249'},
    {name:'lower right',x:701,y:375,angle:.78,path:'M701 375 C683 350 646 338 626 321 S598 297 585 274 Q574 257 563 243'}
  ];
  const panel=new Path2D('M448 306 Q500 301 571 307 L580 318 579 510 571 522 451 522 443 513 444 318 Z');
  function create(image,puzzle){
    const paths=roots.map(root=>new Path2D(root.path));
    // Prepaint each water level at native resolution. Keep bark
    // grain, moss and metal from the actual painting beneath the game marks.
    const levels=Array.from({length:puzzle.perGroup+2},(_,i)=>i-1);
    const drySlots=roots.map((_,index)=>Array.from({length:puzzle.perGroup},(_,i)=>i)
      .filter(i=>!puzzle.wetMarks.includes(index*puzzle.perGroup+i)));
    const tileW=164,tileH=140,cx=tileW/2,cy=tileH/2;
    const knots=roots.map((root,index)=>levels.map(level=>{
      const tile=document.createElement('canvas');tile.width=tileW;tile.height=tileH;
      const g=tile.getContext('2d');g.translate(cx,cy);
      if(level===-1){
        g.shadowColor='#f0c87e';g.shadowBlur=10;
        g.beginPath();g.ellipse(0,1,29,30,0,0,Math.PI*2);g.fillStyle='#927650';g.fill();
        g.shadowBlur=0;g.clip();g.drawImage(image,478,336,69,67,-32,-31,64,65);
        g.beginPath();g.ellipse(0,0,16,14,-.2,0,Math.PI*2);g.clip();
        g.drawImage(image,611+index*3,143+index*2,51,42,-17,-16,34,32);
        return tile;
      }
      g.rotate(root.angle);
      for(let i=0;i<puzzle.perGroup;i++){
        const x=(i-(puzzle.perGroup-1)/2)*29;
        const slot=drySlots[index].indexOf(i);
        const wet=slot<0||slot<level;
        g.save();g.translate(x,0);g.rotate(.18);g.scale(1.06,1.08);
        const hollow=new Path2D('M0 -17 L5 -15 7 -11 9 -6 10 3 8 11 4 15 -3 17 -9 13 -11 6 -9 1 -6 -5 Z');
        g.strokeStyle='#251e17';g.lineWidth=5;g.stroke(hollow);
        g.save();g.translate(.5,1.8);g.strokeStyle='#c2a779';g.lineWidth=3.1;g.stroke(hollow);g.restore();
        g.save();g.clip(hollow);
        g.drawImage(image,527+i*9,424+index*7,27,37,-13,-18,26,37);
        g.fillStyle=wet?'rgba(53,140,143,.88)':'rgba(27,31,26,.76)';g.fillRect(-14,-20,28,41);
        const shade=g.createLinearGradient(-9,-10,6,13);
        shade.addColorStop(0,'rgba(18,26,23,.79)');shade.addColorStop(.40,'transparent');
        shade.addColorStop(1,wet?'rgba(125,191,175,.85)':'rgba(150,122,84,.32)');
        g.fillStyle=shade;g.fillRect(-14,-20,28,41);
        if(wet){
          g.strokeStyle='#c7ece0';g.lineWidth=2.7;g.beginPath();g.moveTo(-7,0);g.quadraticCurveTo(-4,5,3,1);g.lineTo(8,-2);g.stroke();
          g.fillStyle='#f5f0d6';g.fillRect(-6,-2,3,2);
        }
        g.restore();
        const lip=g.createLinearGradient(-9,-12,8,13);
        lip.addColorStop(0,'#e8d09e');lip.addColorStop(.36,'#d6b989');lip.addColorStop(.67,'#987b52');lip.addColorStop(1,'#d6bc8c');
        g.lineWidth=3.7;g.strokeStyle=lip;g.stroke(hollow);
        g.restore();
      }
      return tile;
    }));
    // Follow the crooked root just right of the relief, from crown to lower crack.
    const vein=new Path2D('M568 258 C575 279 589 285 596 299 S614 314 609 334 Q605 348 599 361 T601 387 Q615 402 611 418 T606 440 Q600 454 607 470 L601 489');
    const gold=g=>{
      const tint=g.createLinearGradient(568,258,601,489);
      tint.addColorStop(0,'rgba(170,126,55,.24)');tint.addColorStop(.7,'rgba(211,170,79,.55)');tint.addColorStop(1,'#f8cf81');
      return tint;
    };
    function paintPulse(g,ms){
      if(ms<0)return;
      g.save();g.strokeStyle='#29251c';g.lineWidth=6;g.stroke(vein);
      g.strokeStyle=gold(g);g.lineWidth=2;g.stroke(vein);
      if(ms<3900){
        const travel=Math.min(1,(ms%1950)/1490);
        g.setLineDash([22,320]);g.lineDashOffset=22-257*travel;
        g.strokeStyle='#c78e49';g.lineWidth=5;g.stroke(vein);
        g.setLineDash([8,334]);g.lineDashOffset=8-257*travel;
        g.strokeStyle='#ffe3a3';g.lineWidth=2.8;g.stroke(vein);
      }else{
        g.beginPath();g.moveTo(597,482);g.lineTo(601,490);g.lineTo(606,481);
        g.lineWidth=1.9;g.strokeStyle='#edc782';g.stroke();
      }
      g.restore();
    }
    const relief=new Image();
    relief.src='./mill-impression.svg';
    return {
      get reliefReady(){return relief.complete&&relief.naturalWidth>0;},
      paint(g,mask,watered,opening,pulseTime){
        g.save();g.lineJoin='round';g.lineCap='round';
        let drops=watered;
        roots.forEach((root,i)=>{
          const added=Math.min(drops,drySlots[i].length);drops-=added;
          const uncovered=!!(mask&(1<<i))||watered>0;
          if(uncovered){
            g.strokeStyle=added?'rgba(72,146,137,.32)':'rgba(192,157,92,.34)';
            g.lineWidth=added?6:3;g.stroke(paths[i]);
            if(added){g.strokeStyle='rgba(177,205,182,.55)';g.lineWidth=1.4;g.stroke(paths[i]);}
          }
          g.drawImage(knots[i][uncovered?1+added:0],root.x-cx,root.y-cy);
        });
        if(opening>0){
          g.save();g.clip(panel);
          if(relief.complete&&relief.naturalWidth)g.drawImage(relief,440,303,142,221);
          else{g.fillStyle='#31483d';g.fillRect(439,300,146,230);}
          const rim=g.createLinearGradient(442,0,580,0);
          rim.addColorStop(0,'rgba(8,17,12,.89)');rim.addColorStop(.065,'transparent');
          rim.addColorStop(.92,'transparent');rim.addColorStop(1,'rgba(9,18,14,.8)');
          g.fillStyle=rim;g.fillRect(439,300,146,230);
          const lift=Math.round(207*opening);
          g.drawImage(image,438,302,147,223,438,302-lift,147,223);
          const edge=525-lift;
          const shadow=g.createLinearGradient(0,edge,0,edge+12);
          shadow.addColorStop(0,'rgba(10,14,11,.8)');shadow.addColorStop(1,'transparent');
          g.fillStyle=shadow;g.fillRect(439,edge,148,12);g.restore();
          paintPulse(g,pulseTime);
        }
        g.restore();
      },
      detail(canvas,mask,watered,opening,zoom,pulseTime){
        const pixelRatio=Math.min(2,devicePixelRatio||1);
        const w=Math.round(canvas.clientWidth*pixelRatio),h=Math.round(canvas.clientHeight*pixelRatio);
        if(!w||!h)return;
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const x=view.x+(carving.x-view.x)*zoom,y=view.y+(carving.y-view.y)*zoom;
        const cw=view.w+(carving.w-view.w)*zoom,ch=view.h+(carving.h-view.h)*zoom;
        const g=canvas.getContext('2d');
        g.setTransform(w/cw,0,0,h/ch,-x*w/cw,-y*h/ch);
        g.drawImage(image,x,y,cw,ch,x,y,cw,ch);this.paint(g,mask,watered,opening,pulseTime);
      }
    };
  }
  window.WillowmereRootWall={roots,view,create};
})();
