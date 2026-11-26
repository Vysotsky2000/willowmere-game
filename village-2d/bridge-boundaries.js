(function(root){
  'use strict';

  const southBase=[[1152,732],[1186,715],[1217,705],[1240,703],
    [1267,705],[1292,714],[1328,728]];

  function depthAt(profile,x){
    for(let i=1;i<profile.length;i++){
      const [left,y]=profile[i-1], [right,nextY]=profile[i];
      if(x<=right)return y+(nextY-y)*Math.max(0,(x-left)/(right-left));
    }
    return profile[profile.length-1][1];
  }

  function create(northBase,lightStone){
    let litMap;
    const layers=[
      {file:'bridge-north-parapet.svg',x:1155,y:615,base:northBase},
      {file:'bridge-south-parapet.svg',x:1148,y:673,base:southBase}
    ];
    function bake(layer){
      const {image,x,y}=layer;
      if(!litMap||!image.naturalWidth)return;
      const tiles=[document.createElement('canvas'),document.createElement('canvas')];
      for(const tile of tiles){tile.width=image.naturalWidth;tile.height=image.naturalHeight;}
      const [stone,canvas]=tiles;
      stone.getContext('2d').drawImage(litMap,x,y,stone.width,stone.height,0,0,stone.width,stone.height);
      Object.assign(layer,{stone,canvas,context:canvas.getContext('2d')});
    }
    for(const layer of layers){
      layer.image=new Image();
      layer.image.onload=()=>bake(layer);
      layer.image.src='./'+layer.file;
    }
    function prepare(map){
      litMap=map;
      layers.forEach(bake);
    }
    function draw(ctx,feet,now,frontFog){
      const half=feet.height?40:26;
      for(const {canvas,context,stone,image,x,y,base} of layers){
        if(!canvas||feet.x+half<x||feet.x-half>x+canvas.width||
           feet.y<y||feet.y>=depthAt(base,feet.x))continue;
        // Match the scene's weather and torch light before applying the
        // independently verified alpha. The composited layer contains stone only.
        context.save();
        context.globalCompositeOperation='copy';
        context.drawImage(stone,0,0);
        context.globalCompositeOperation='source-over';
        context.translate(-x,-y);
        lightStone(context,now,frontFog);
        context.globalCompositeOperation='destination-in';
        context.drawImage(image,x,y);
        context.restore();
        ctx.drawImage(canvas,x,y);
      }
    }
    return {prepare,draw};
  }

  root.WillowmereBridgeBoundaries={create};
})(typeof window!=='undefined'?window:globalThis);
