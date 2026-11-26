(function(root){
  'use strict';

  // Atlas coordinates are separate from the original world placement.
  // The side rails have separate depth bands at their painted posts.
  const pieces=[
    {sx:3,sy:3,x:219,y:434,w:116,h:45,depth:478},
    {sx:125,sy:3,x:196,y:453,w:24,h:100,bands:[25,41,57,78,100]},
    {sx:151,sy:3,x:336,y:452,w:18,h:110,bands:[26,44,60,83,110]},
    {sx:3,sy:115,x:201,y:529,w:146,h:34,depth:560}
  ];

  function create(map,lightWood){
    const mask=new Image();
    mask.src='./west-garden-fence.svg';
    let layers;
    function prepare(){
      return pieces.flatMap(({sx,sy,x,y,w,h,depth,bands})=>(bands||[h]).map((end,index)=>{
        const start=index?bands[index-1]:0;
        const top=y+start,height=end-start;
        const source=document.createElement('canvas'),canvas=document.createElement('canvas');
        source.width=canvas.width=w;source.height=canvas.height=height;
        source.getContext('2d').drawImage(map(),x,top,w,height,0,0,w,height);
        return {sx,sy:sy+start,x,y:top,w,h:height,depth:depth??y+end,source,canvas,ctx:canvas.getContext('2d')};
      }));
    }
    function draw(g,feet,now){
      if(!mask.naturalWidth||feet.x<171||feet.x>379||feet.y<434||feet.y>=562)return;
      layers??=prepare();
      for(const {sx,sy,x,y,w,h,depth,source,canvas,ctx} of layers){
        if(feet.y<y||feet.y>=depth||feet.x+26<x||feet.x-26>x+w)continue;
        ctx.save();
        ctx.globalCompositeOperation='copy';
        ctx.drawImage(source,0,0);
        ctx.globalCompositeOperation='source-over';
        ctx.translate(-x,-y);
        lightWood(ctx,now);
        ctx.globalCompositeOperation='destination-in';
        ctx.drawImage(mask,sx,sy,w,h,x,y,w,h);
        ctx.restore();
        g.drawImage(canvas,x,y);
      }
    }
    return {draw};
  }

  root.WillowmereWestGardenFence={create};
})(typeof window!=='undefined'?window:globalThis);
