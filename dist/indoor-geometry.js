/* Shared, scale-independent collision and foreground clipping for painted rooms.
 * Solids describe only physical FOOTPRINTS. Cutouts describe tall foreground
 * SILHOUETTES; a wall or hanging lamp may occlude the sprite without blocking
 * its movement. Keep them separate so wide decorative art never becomes an
 * invisible collision rectangle. */
(function(root){
  'use strict';
  const epsilon=1e-7;
  function inside(points,x,y){
    let result=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];
      if(((a[1]>y)!==(b[1]>y)) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])result=!result;
    }
    return result;
  }
  function bounds(points){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const [x,y] of points){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
    return{left,top,right,bottom};
  }
  function distanceToSegmentSquared(px,py,ax,ay,bx,by){
    const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
    const t=len>epsilon?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/len)):0;
    return (px-ax-t*dx)**2+(py-ay-t*dy)**2;
  }
  // A rotated/polygonal object intersects the hero's boot ellipse precisely,
  // including rounded corners. No giant x/y collision padding is required.
  function footprintTouches(points,x,y,rx,ry){
    if(inside(points,x,y))return true;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if(distanceToSegmentSquared(0,0,(a[0]-x)/rx,(a[1]-y)/ry,(b[0]-x)/rx,(b[1]-y)/ry)<=1)return true;
    }
    return false;
  }
  function clipOutline(ctx,points){
    ctx.beginPath();
    points.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.clip();
  }
  function cutImage(ctx,img,points,source){
    if(!img.complete||!img.naturalWidth)return;
    const b=bounds(points),w=b.right-b.left,h=b.bottom-b.top;
    if(w<=0||h<=0)return;
    ctx.save();clipOutline(ctx,points);
    if(source){ctx.drawImage(img,0,0,img.naturalWidth,img.naturalHeight,source.x,source.y,source.w,source.h);}
    else ctx.drawImage(img,b.left,b.top,w,h,b.left,b.top,w,h);
    ctx.restore();
  }
  function create(layout){
    const solids=layout.solids.map(s=>({...s,bbox:bounds(s.points)}));
    // Replacement wall textures first, then the original dangling objects in
    // front of them. Prevents a wall repaint from erasing a lantern cutout.
    const cutouts=layout.cutouts.map(s=>({...s,bbox:bounds(s.points)})).sort((a,b)=>Number(!!b.image)-Number(!!a.image));
    const {left,top,right,bottom}=layout.bounds;
    const [rx,ry]=layout.feet||[18,10];
    function walkable(x,y){
      if(x-rx<left||x+rx>right||y-ry<top||y+ry>bottom)return false;
      return !solids.some(s=>x+rx>=s.bbox.left&&x-rx<=s.bbox.right&&y+ry>=s.bbox.top&&y-ry<=s.bbox.bottom&&footprintTouches(s.points,x,y,rx,ry));
    }
    function foreground(ctx,map,hero,heroHeight=178,heroWidth=105,extraImages={}){
      const head=hero.y-heroHeight,half=heroWidth/2;
      for(const piece of cutouts){
        // This is a depth test, not a collision test: the same solid artwork
        // comes forward only when the player stands behind its base.
        if(hero.y>piece.depth||hero.y<piece.bbox.top||head>piece.bbox.bottom||hero.x+half<piece.bbox.left||hero.x-half>piece.bbox.right)continue;
        // Do not repaint a whole wall merely because the player's shoulder
        // brushes one corner: that would erase its lanterns or herbs elsewhere.
        // The only pixels we need to restore are inside the hero's silhouette.
        ctx.save();ctx.beginPath();ctx.rect(hero.x-half,head,heroWidth,heroHeight+3);ctx.clip();
        cutImage(ctx,piece.image?extraImages[piece.image]:map,piece.points,piece.source);
        ctx.restore();
      }
    }
    return {walkable,foreground,solids,cutouts};
  }
  const api={create,inside,footprintTouches,bounds,cutImage};
  root.WillowmereIndoorGeometry=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
