/* Register bakery light in the 1536 × 1024 Blackwater painting, before the travellers. */
(() => {
  'use strict';
  const clamp=n=>Math.min(1,Math.max(0,n));
  function ease(t){const u=clamp(t);return u*u*(3-2*u);}
  function stages(lit,age,quiet){
    if(!lit)return {lower:0,upper:0,door:0};
    if(!Number.isFinite(age))return {lower:1,upper:1,door:0};
    if(quiet)return {lower:1,upper:1,door:Number(age>=1150&&age<4450)};
    return {lower:ease((age-100)/480),upper:ease((age-1000)/500),
      door:ease((age-1750)/790)*(1-ease((age-4490)/800))};
  }

  // Coordinates of the stone sill, individual stair nosings and wet cobbles.
  // Gaps between polygons are the unlit mortar and the risers.
  const tread=[
    [[553,564],[576,560],[585,561],[569,565],[553,567]],
    [[550,572],[562,569],[566,570],[557,574],[550,575]],
    [[568,568],[578,566],[584,567],[577,570],[567,571]],
    [[558,580],[571,577],[574,579],[562,582],[557,582]],
    [[575,576],[586,573],[590,574],[581,578],[575,578]],
    [[568,588],[580,585],[585,586],[574,590],[568,590]],
    [[581,594],[590,592],[595,593],[585,596]],
    [[577,600],[585,599],[587,600],[580,602]],
    [[587,605],[595,603],[596,604],[590,606]],
    [[584,611],[590,610],[592,611],[585,612]]
  ];
  const hatch=[
    [[464,555],[474,553],[478,554],[470,557],[464,557]],
    [[480,553],[490,552],[492,554],[482,556]],
    [[493,552],[506,550],[508,552],[496,555]],
    [[500,611],[509,608],[515,609],[505,612]],
    [[514,617],[522,615],[525,616],[516,619]],
    [[512,625],[519,623],[522,623],[516,626]]
  ];
  const aperture='M551.5 566 L551.5 535 C551.5 523 557 515.5 565.5 513.5 C574 511 581.7 517 581.7 528 L581.7 560.4 Z';
  const left=446,top=474,w=156,h=164;
  function canvas(width,height){
    const c=document.createElement('canvas');c.width=width;c.height=height;return c;
  }
  function fill(g,points){
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
  }
  function create(street,layers){
    // Make the light-only plates once. Retain the variation of the original
    // paint: the grain on a breadboard and the joints between stones stay dark.
    const sample=canvas(w,h).getContext('2d',{willReadFrequently:true});
    sample.drawImage(street,left,top,w,h,0,0,w,h);
    const original=sample.getImageData(0,0,w,h).data;
    function plate(draw,min=.34){
      const c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
      g.translate(-left,-top);draw(g);
      const img=g.getImageData(0,0,w,h);
      for(let i=0;i<img.data.length;i+=4){
        const paint=(original[i]*.32+original[i+1]*.5+original[i+2]*.18)/112;
        img.data[i+3]*=min+(1-min)*clamp(paint);
      }
      g.putImageData(img,0,0);return c;
    }
    const authored=layers.map((layer,index)=>plate(g=>{
      const px=([x,y])=>[x*15.36,y*10.24];
      const [x,y]=px(layer.at);
      function shine(polys,reach,core,edge){
        const gr=g.createRadialGradient(x,y,0,x,y,reach);
        gr.addColorStop(0,core);gr.addColorStop(.56,edge);gr.addColorStop(1,'transparent');
        g.fillStyle=gr;for(const poly of polys)fill(g,poly.map(px));
      }
      shine(layer.spill,layer.reach*1.536,'rgba(252,165,76,.68)','rgba(224,133,54,.44)');
      shine(layer.faces,index?48:54,'#ffcf85','rgba(255,173,77,.97)');
      if(!index){g.fillStyle='#ffca80';hatch.forEach(poly=>fill(g,poly));}
    },.57));
    const steps=plate(g=>{
      const beam=g.createLinearGradient(554,561,591,614);
      beam.addColorStop(0,'#ffcf83');beam.addColorStop(.48,'rgba(253,179,89,.9)');
      beam.addColorStop(1,'rgba(248,161,78,.35)');g.fillStyle=beam;tread.forEach(poly=>fill(g,poly));
    });
    // Relight the existing transparent figure once. The oven catches Brina's
    // pale sleeve and cheek; the dark cloak keeps its silhouette.
    let portrait;
    function warmPortrait(baker){
      if(portrait)return portrait;
      portrait=canvas(baker.naturalWidth,baker.naturalHeight);
      const bg=portrait.getContext('2d',{willReadFrequently:true});
      bg.drawImage(baker,0,0);
      const img=bg.getImageData(0,0,portrait.width,portrait.height);
      for(let i=0;i<img.data.length;i+=4){
        const light=clamp((img.data[i]+img.data[i+1]) / 270);
        img.data[i]+=48*light;img.data[i+1]+=32*light;img.data[i+2]+=13*light;
      }
      bg.putImageData(img,0,0);return portrait;
    }
    const opening=new Path2D(aperture);
    const leaf=canvas(33,56),lg=leaf.getContext('2d');
    lg.translate(-550,-512);lg.clip(opening);lg.drawImage(street,550,512,33,56,550,512,33,56);
    function draw(g,unit,state,interior,baker){
      g.save();g.scale(unit,unit);g.globalCompositeOperation='screen';
      for(const [img,gain] of [[authored[0],state.lower],[authored[1],state.upper],[steps,.24*state.upper+.76*state.door]]){
        if(gain>0){g.globalAlpha=gain;g.drawImage(img,left,top);}
      }
      if(state.door>0&&interior?.naturalWidth&&baker?.naturalWidth){
        g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clip(opening);
        const iw=interior.naturalWidth,ih=interior.naturalHeight;
        g.drawImage(interior,iw*.24,ih*.17,iw*.25,ih*.39,550,511,34,57);
        // Brina stands just inside the jamb, with her apron clear of the sill.
        const tall=48,wide=tall*baker.naturalWidth/baker.naturalHeight;
        g.save();g.translate(570.5,562);g.scale(-1,1);
        g.drawImage(warmPortrait(baker),-wide/2,-tall,wide,tall);g.restore();
        g.drawImage(leaf,550,512,33*(1-state.door*.91),56);
      }
      g.restore();
    }
    return {draw};
  }
  window.WillowmereBakeryDoor={create,stages};
})();
