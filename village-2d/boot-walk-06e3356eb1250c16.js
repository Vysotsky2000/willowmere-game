
/* village-2d/river-swim.js */
/* The river is a traversal route, not another walkable road. A successful
   Swim check lets the current carry the character safely downstream. */
(()=>{'use strict';
  // The south opening in the painted arch is centred at x=1236. Enter
  // through the water north of the east pier, then face downstream through
  // that opening before turning west. Lower-bank starts join after the arch.
  const arch=[[1334,605],[1309,632],[1262,668],[1239,698],[1236,745],[1236,779]];
  const lower=[[1171,794],[1091,871]],bend=[[1036,914],[950,978]];
  const falls=[[1460,375],[1444,435],[1405,525],[1372,567]];
  const entries=[
    {name:'waterfall bank',shore:[1360,363],throughArch:true,waterRoute:[...falls,...arch,...lower]},
    {name:'alchemist bank',shore:[1320,507],throughArch:true,waterRoute:[...falls.slice(2),...arch,...lower]},
    {name:'riverside garden',shore:[1270,591],throughArch:true,waterRoute:[[1352,580],...arch,...lower]},
    {name:'bridge bank',shore:[1111,741],throughArch:false,waterRoute:[[1180,781],...lower]},
    {name:'lower bend',shore:[983,797],throughArch:false,waterRoute:[lower[1],...bend]}
  ];
  const current=[...falls,...arch,...lower,...bend];
  const shoreChoices=[
    [[1030,812],[1035,790],[1045,774],[1065,757]],
    [[875,910],[917,819],[936,848]]
  ];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const point=xy=>({x:xy[0],y:xy[1]});
  function create({hero,free,findShore,notify=()=>{},onLand=()=>{}}){
    let swim=null;
    const exit=index=>{
      const choices=shoreChoices[index===4?1:0];
      for(const xy of choices){const p=point(xy);if(free(p.x,p.y))return p;}
      for(const xy of choices){const p=findShore(point(xy),65);if(p&&free(p.x,p.y))return p;}
      return null;
    };
    function entryAt(position,maxDistance=124){
      if(swim)return null;
      let best=null,nearest=maxDistance;
      for(let i=0;i<entries.length;i++){
        const d=distance(position,point(entries[i].shore));
        if(d<nearest){best={index:i,name:entries[i].name,throughArch:entries[i].throughArch,distance:d};nearest=d;}
      }
      return best;
    }
    function begin(index){
      if(swim||!Number.isInteger(index)||!entries[index])return false;
      const destination=exit(index);
      if(!destination){notify('No safe place to leave the river yet.');return false;}
      const route=[...entries[index].waterRoute.map(point),destination];
      const initial={x:hero.x,y:hero.y,face:hero.face};
      swim={index,initial,route,totalLegs:route.length,dx:0,dy:1,wet:0};
      notify('The current catches you. Swim with it, downstream!');
      return true;
    }
    function tick(dt){
      if(!swim)return false;
      let travel=Math.max(0,Math.min(.08,dt))*76;
      while(travel>0&&swim&&swim.route.length){
        const next=swim.route[0],d=distance(hero,next);
        if(d>.01){swim.dx=(next.x-hero.x)/d;swim.dy=(next.y-hero.y)/d;}
        if(d<=travel){hero.x=next.x;hero.y=next.y;travel-=d;swim.route.shift();}
        else {hero.x+=(next.x-hero.x)*travel/d;hero.y+=(next.y-hero.y)*travel/d;travel=0;}
        hero.face='down';
      }
      if(swim&&!swim.route.length){
        const start=swim.initial;swim=null;
        hero.face='down';
        onLand(start);
        notify('You pull yourself onto the downstream bank.');
      }
      if(swim){
        const remaining=swim.route.length;
        // Let the wake emerge at the water, not while the hero is on the bank.
        swim.wet=remaining===swim.totalLegs?Math.max(0,1-distance(hero,swim.route[0])/36)
          :remaining===1?Math.min(1,distance(hero,swim.route[0])/56):1;
      }
      return true;
    }
    function drawSwimmer(g,now){
      if(!swim||swim.wet<.28)return false;
      const art=window.WillowmereSurfaceStrokes;
      if(!art)return false;
      const size=54,still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      g.save();g.translate(hero.x,hero.y-11);
      // A tiny tilt follows the river without flipping the limb silhouette.
      g.rotate(-swim.dx*.22);
      const drawn=art.draw(g,-size/2,-size*.49,size,now,{still});
      g.restore();
      return drawn;
    }
    function draw(g,now){
      if(!swim||swim.wet<.002)return;
      const {dx,dy,wet}=swim;
      g.save();
      g.translate(hero.x,hero.y-9);
      // A local brush points along the current; the wake trails behind each turn.
      g.transform(dy,-dx,-dx,-dy,0,0);
      g.lineCap='round';
      function brush(x,y,len,bow,width,light,opacity){
        const color=light?'199,213,191':'113,165,174';
        const glint=g.createLinearGradient(x,y,x+len,y);
        glint.addColorStop(0,'rgba('+color+',0)');
        glint.addColorStop(.37,'rgba('+color+','+opacity*wet+')');
        glint.addColorStop(.67,'rgba('+color+','+opacity*wet*.48+')');
        glint.addColorStop(1,'rgba('+color+',0)');
        g.strokeStyle=glint;g.lineWidth=width;
        g.beginPath();g.moveTo(x,y);
        g.bezierCurveTo(x+len*.26,y+bow,x+len*.73,y+bow*.74,x+len,y+bow*.26);
        g.stroke();
      }
      // Broken edge highlights: fine dry-brush filaments around the torso,
      // then three widening pulses. No color is laid over the painted water.
      const stroke=Math.sin(now*.013);
      brush(-14,-.5,12,3.2+stroke,1.45,true,.57);
      brush(2,.6,13,2.2-stroke,1.25,false,.61);
      for(let n=0;n<3;n++){
        const life=((now/940+n/3)%1+1)%1;
        const tail=4+life*35,span=9+life*19;
        const strength=Math.sin(Math.PI*life)*(.63-n*.044);
        const ripple=Math.sin(now*.006+n*2.4)*2;
        brush(-span,tail+ripple,span*.83,3+life*5,1.65-life*.57,n===0,strength);
        brush(-span*.08,tail+2,span*.94,2.4+life*4.6,1.22,true,strength*.76);
        brush(-span*.76+2,tail+3,span*.56,3+life*2,.67,false,strength*.69);
        if(n!==2)brush(span*.64,tail-.6,span*.37,2.8,.75,false,strength*.53);
      }
      g.restore();
    }
    return {entryAt,begin,tick,draw,drawSwimmer,isActive:()=>!!swim,status:()=>swim?{index:swim.index,throughArch:entries[swim.index].throughArch,remaining:swim.route.length}:null};
  }
  window.WillowmereRiverSwim={create,entries,current};
})();

;

/* village-2d/hidden-search.js */
/* Hand-surveyed spots by the road and reeds. Search never overlaps a hard
   collision or changes any quest or skill attempt. */
(function(root){
 'use strict';
 const sites=Object.freeze([
  {id:'western-verge',name:'Healer’s roadside verge',x:520,y:573,r:34,dc:9,gold:2,extras:Object.freeze(['searchAldenNote','searchCopperButton']),
   hint:'A brass edge glints behind a loose cobble.',found:'A little cloth purse was tucked beneath the loose cobble.'},
  {id:'library-lane',name:'Library lane',x:1080,y:345,r:32,dc:10,gold:3,extras:Object.freeze(['searchLibraryNote','searchBookClasp']),
   hint:'The weeds part around a small nook beside the road.',found:'Behind the weeds you uncover a few old coins wrapped in waxed paper.'},
  {id:'riverside-reeds',name:'Riverside reeds',x:1240,y:584,r:33,dc:11,gold:4,extras:Object.freeze(['searchFerrymanNote','searchRiverglass']),
   hint:'Something glimmers through the reeds above the waterline.',found:'The reeds hide a purse tied to a dry root.'},
  {id:'stable-straw',name:'Stable lane',x:141,y:513,r:28,dc:7,item:'clayPonyWhistle',trace:'Hoofprints',hint:'Tiny hoofprints stop at a hollow in the straw.'},
  {id:'tavern-steps',name:'Tavern steps',x:576,y:335,r:26,dc:7,item:'peelCrown',trace:'Orange peel',hint:'Little tooth marks run along a strip of orange peel.'},
  {id:'bookshop-gutter',name:'Library doorstep',x:929,y:323,r:25,dc:7,item:'paperPondFrog',trace:'Ink spots',hint:'Two inky footprints lead under a loose page.'}
 ].map(Object.freeze));
 const XP=2;
 const claimed=(s,site)=>s?.searchFinds?.[site.id]===true || !!(site.item && s?.inventory?.[site.item]===true);
 function at(hero,s,accessible=()=>true){
  if(s?.testKit||!Number.isFinite(hero?.x)||!Number.isFinite(hero?.y))return null;
  let best=null,distance=Infinity;
  for(const place of sites){
   const d=Math.hypot(hero.x-place.x,hero.y-place.y);
   if(d<distance&&d<=place.r&&(!place.item||s?.started===true)&&!claimed(s,place)&&accessible(place)){best=place;distance=d;}
  }
  return best;
 }
 function award(s,id,success,random=Math.random){
  const site=sites.find(p=>p.id===id);
  if(!s||s.testKit||!site||success!==true||claimed(s,site)||(site.item&&s.started!==true))return null;
  const itemId=site.item||site.extras[random()<0.5?0:1];
  s.inventory={...(s.inventory||{}),[itemId]:true};
  s.searchFinds={...(s.searchFinds||{}),[id]:true};
  if(site.item)return {site,xp:0,gold:0,itemId};
  s.xp=(Number(s.xp)||0)+XP;s.gold=(Number(s.gold)||0)+site.gold;
  return {site,xp:XP,gold:site.gold,itemId};
 }
 const api=Object.freeze({sites,at,award});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereHiddenSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;

/* village-2d/letters.js */
/* The album reads existing Bag and Search records; it never awards or writes. */
(function(root){
 'use strict';
 const notes=Object.freeze([
  {id:'searchAldenNote',site:'western-verge',where:'Healer’s roadside verge',margin:'Moth waited on the third river step, staring down into the dark.'},
  {id:'searchLibraryNote',site:'library-lane',where:'Library lane',margin:'The flood register says: “Third step dry at dusk. A bell rang under the water.”'},
  {id:'searchFerrymanNote',site:'riverside-reeds',where:'Riverside reeds',margin:'I tied the boat to the fourth step. Something rang from below the third.'}
 ].map(Object.freeze));
 function describe(save,items={}){
  return notes.map(note=>{
   const original=save?.inventory?.[note.id]===true;
   const filed=original||save?.searchFinds?.[note.site]===true;
   return {id:note.id,where:note.where,original,filed,
    ...(filed?{name:items[note.id]?.name||note.where,text:items[note.id]?.detail||'',margin:note.margin}:{})};
  });
 }
 function mystery(save,items,choice){
  if(!describe(save,items).every(note=>note.filed))return null;
  if(choice==='step')return 'The third step. A bell rang below it before the water rose. What sort of bell rings underwater?';
  if(choice==='cottage'||choice==='boat')return 'Look at the margins again. Which place turns up in all three?';
  return 'Three different people mention the same place. Which was it?';
 }
 const api=Object.freeze({describe,mystery});
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.WillowmereLetters=api;
})(typeof globalThis!=='undefined'?globalThis:this);

;
