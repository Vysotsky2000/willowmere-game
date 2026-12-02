/* Re-pose the original painted swimmer. The transparent sprite contains no
   water, so each sleeve can move without dragging the scenery with it. */
(function(root){
  'use strict';
  const w=620,h=310;
  const left=[[0,0],[162,0],[190,127],[184,166],[167,195],[151,218],[151,310],[0,310]];
  const right=[[620,0],[461,0],[432,144],[418,161],[428,196],[456,219],[468,310],[620,310]];
  const body=[[152,0],[470,0],[472,129],[449,145],[433,166],[449,192],[463,218],[478,310],[134,310],[146,224],[164,193],[177,165],[171,147],[155,124]];
  const sprite=new Image();
  let art=null,requested=false;
  function layer(outline){
    const tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const g=tile.getContext('2d');
    g.beginPath();
    outline.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();g.clip();g.drawImage(sprite,0,0);
    return tile;
  }
  sprite.onload=()=>{art={left:layer(left),right:layer(right),body:layer(body)};};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function limb(g,tile,x,y,angle,length){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(length,1);
    g.drawImage(tile,-x,-y);
    g.restore();
  }
  function draw(g,x,y,width,now,{still=false,power=0}={}){
    if(!requested){
      requested=true;
      sprite.src='/village-2d/surface-swimmer-v1.svg';
    }
    if(!art)return false;
    g.save();g.translate(x,y);g.scale(width/w,width/w);
    if(still){g.drawImage(sprite,0,0);g.restore();return true;}
    const phase=now*Math.PI*2/1450,stroke=Math.sin(phase),lift=Math.cos(phase);
    const reach=1+clamp(power,0,1)*.22;
    // Alternate recovery and pull around real shoulder anchors. A slight
    // shortener during recovery keeps the hands from tracing a rigid circle.
    limb(g,art.left,174,157,(-.13+.38*stroke)*reach,.91+.11*lift);
    limb(g,art.right,441,176,(.23+.40*stroke)*reach,.91-.11*lift);
    g.drawImage(art.body,0,0);
    g.restore();
    return true;
  }
  root.WillowmereSurfaceStrokes=Object.freeze({draw});
})(window);
