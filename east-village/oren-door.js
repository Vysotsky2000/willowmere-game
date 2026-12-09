/* Door and first tread traced on the 1536 × 1024 Blackwater painting. */
(() => {
  'use strict';
  const settled=1.95;
  function opening(age,quiet){
    if(quiet||!Number.isFinite(age)||age>=3700)return settled;
    const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
    return 3.45*ease((age-160)/760)-(3.45-settled)*ease((age-1900)/1800);
  }

  function create(street){
    const x=1073,y=441,w=32,h=48;
    const aperture=new Path2D('M1077.4 483.2 L1077.5 455.1 Q1078 442.1 1088.1 442.4 Q1099.5 442.7 1101.9 456 L1101.6 486.7 Z');
    const leaf=document.createElement('canvas');leaf.width=w;leaf.height=h;
    const wood=leaf.getContext('2d');
    wood.translate(-x,-y);wood.clip(aperture);wood.drawImage(street,x,y,w,h,x,y,w,h);

    // Cache light alone on the inner lip and two facets of the first stone.
    // Source luminance keeps the mortar and chips visible through the warmth.
    const sx=1081,sy=484,sw=24,sh=16;
    const spill=document.createElement('canvas');spill.width=sw;spill.height=sh;
    const g=spill.getContext('2d',{willReadFrequently:true});
    g.drawImage(street,sx,sy,sw,sh,0,0,sw,sh);
    const paint=g.getImageData(0,0,sw,sh).data;
    g.clearRect(0,0,sw,sh);g.translate(-sx,-sy);
    const light=g.createLinearGradient(1100,485,1091,497);
    light.addColorStop(0,'#ffbd69');light.addColorStop(.5,'#ef9b4c');light.addColorStop(1,'rgba(230,136,59,.12)');
    g.fillStyle=light;
    g.fill(new Path2D('M1092.5 485.4 L1101.3 486.5 L1100.7 487.5 L1093.5 486.6 Z M1094 487.8 L1101 489 L1098.5 491.4 L1091 490 Z M1091.5 492 L1098 493 L1095 495.6 L1087.7 494.4 Z'));
    const img=g.getImageData(0,0,sw,sh);
    for(let i=0;i<paint.length;i+=4){
      img.data[i+3]*=Math.min(1,.15+(paint[i]*.3+paint[i+1]*.5+paint[i+2]*.2)/103);
    }
    g.putImageData(img,0,0);
    function draw(ctx,unit,gap){
      if(gap<=0)return;
      ctx.save();ctx.scale(unit,unit);
      ctx.save();ctx.clip(aperture);
      const seam=ctx.createLinearGradient(0,442,0,487);
      seam.addColorStop(0,'#493521');seam.addColorStop(.37,'#ad6c35');
      seam.addColorStop(.8,'#ffd089');seam.addColorStop(1,'#edac64');
      // Light enters only at the latch jamb. Leave the hinge in shadow,
      // including the antialiased pixels along that side of the leaf.
      ctx.fillStyle=seam;ctx.fillRect(1095,445,8,43);
      // Keep the hinge in place and let the real planks turn into the arch.
      ctx.drawImage(leaf,x,y,w-gap,h);ctx.restore();
      ctx.globalAlpha=Math.min(1,gap/3);ctx.globalCompositeOperation='screen';
      ctx.drawImage(spill,sx,sy);ctx.restore();
    }
    return {draw};
  }
  window.WillowmereOrenDoor={opening,create};
})();
