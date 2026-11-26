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

  function create(northBase){
    let litMap;
    const layers=[
      {file:'bridge-north-parapet.svg',x:1155,y:615,base:northBase},
      {file:'bridge-south-parapet.svg',x:1148,y:673,base:southBase}
    ];
    function bake(layer){
      const {image,x,y}=layer;
      if(!litMap||!image.naturalWidth)return;
      const canvas=document.createElement('canvas');
      canvas.width=image.naturalWidth;
      canvas.height=image.naturalHeight;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(litMap,x,y,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
      ctx.globalCompositeOperation='destination-in';
      ctx.drawImage(image,0,0);
      layer.canvas=canvas;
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
    function draw(ctx,feet){
      const half=feet.height?40:26, height=feet.height||55;
      for(const {canvas,x,y,base} of layers){
        // Only paint the portion of the isolated stone that can cross the actor.
        // The rest of the bridge keeps its travelling mist and torch lighting.
        if(!canvas||feet.y>=depthAt(base,feet.x))continue;
        const left=Math.max(x,Math.floor(feet.x-half)), right=Math.min(x+canvas.width,Math.ceil(feet.x+half));
        const top=Math.max(y,Math.floor(feet.y-height)), bottom=Math.min(y+canvas.height,Math.ceil(feet.y+2));
        if(left>=right||top>=bottom)continue;
        ctx.drawImage(canvas,left-x,top-y,right-left,bottom-top,left,top,right-left,bottom-top);
      }
    }
    return {prepare,draw};
  }

  root.WillowmereBridgeBoundaries={create};
})(typeof window!=='undefined'?window:globalThis);
