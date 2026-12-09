/* Original-paint cutouts share a texture. Only the bins touched by the actor
   are visited. Depth and collision use separate authored geometry. */
(function(root){
  'use strict';
  function loadTile(url){
    function request(path){
      return new Promise((resolve,reject)=>{
        const image=new Image();
        image.decoding='async';
        image.onload=()=>resolve(image);
        image.onerror=()=>reject(new Error('Could not load '+path));
        image.src=path;
      });
    }
    return request(url).catch(()=>request(url+'?retry=1'));
  }
  async function loadAtlas({width,height,tiles},load=loadTile){
    const images=await Promise.all(tiles.map(([url])=>load(url)));
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const g=canvas.getContext('2d');
    g.imageSmoothingEnabled=false;
    let nextY=0;
    for(let i=0;i<tiles.length;i++){
      const [url,y,h]=tiles[i],image=images[i];
      if(y!==nextY||image.width!==width+4||image.height!==h+4)throw new Error('Invalid outdoor atlas strip '+url);
      g.drawImage(image,2,2,width,h,0,y,width,h);
      nextY+=h;
    }
    if(nextY!==height)throw new Error('Incomplete outdoor atlas');
    return canvas;
  }
  function create(atlas,rows,unit=1){
    const bins=new Map(),cell=128*unit;
    let image=null;
    // Publish the completed texture atomically. The actor pass never visits tiles.
    const ready=loadAtlas(atlas).then(canvas=>{image=canvas;return true;},()=>false);
    const key=(x,y)=>x+64*y;
    for(const [id,x,y,w,h,u,v,contact] of rows){
      const p={id,x:x*unit,y:y*unit,w:w*unit,h:h*unit,u,v,sw:w,sh:h,contact};
      for(let j=Math.floor(y/128);j<=Math.floor((y+h)/128);j++)
        for(let i=Math.floor(x/128);i<=Math.floor((x+w)/128);i++){
          const index=key(i,j);
          if(!bins.has(index))bins.set(index,[]);
          bins.get(index).push(p);
        }
    }
    function overlap(actor,rise,half){
      if(!image)return [];
      const result=[],seen=new Set();
      for(let j=Math.floor((actor.y-rise)/cell);j<=Math.floor((actor.y+3)/cell);j++){
        for(let i=Math.floor((actor.x-half)/cell);i<=Math.floor((actor.x+half)/cell);i++){
          const list=bins.get(key(i,j));if(!list)continue;
          for(const p of list){
            if(seen.has(p))continue;seen.add(p);
            if(p.x>actor.x+half||p.x+p.w<actor.x-half||p.y>actor.y+3||p.y+p.h<actor.y-rise)continue;
            const x=actor.x/unit,line=p.contact;
            let foot=line[0][1];
            for(let k=1;k<line.length;k++){
              const [a,b]=line[k-1],[c,d]=line[k];
              foot=b+(d-b)*Math.min(1,Math.max(0,(x-a)/Math.max(.01,c-a)));
              if(x<=c)break;
            }
            const depth=foot-actor.y/unit;
            if(depth>0)result.push([p,Math.min(1,depth/4)]);
          }
        }
      }
      return result;
    }
    function erase(g,hits){
      if(!hits.length)return;
      g.save();g.globalCompositeOperation='destination-out';
      for(const [p,alpha] of hits){
        g.globalAlpha=alpha;
        g.drawImage(image,p.u,p.v,p.sw,p.sh,p.x,p.y,p.w,p.h);
      }
      g.restore();
    }
    return {overlap,erase,ready};
  }
  root.WillowmereOutdoorDepth={create,loadAtlas};
})(window);
