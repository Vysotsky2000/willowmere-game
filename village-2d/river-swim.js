/* The river is a traversal route, not another walkable road. A successful
   Swim check lets the current carry the character safely downstream. */
(()=>{'use strict';
  const entries=[
    {name:'waterfall bank',shore:[1360,363],water:[1460,375],next:1},
    {name:'alchemist bank',shore:[1320,507],water:[1405,525],next:3},
    {name:'riverside garden',shore:[1270,591],water:[1345,643],next:4},
    {name:'bridge bank',shore:[1111,741],water:[1180,781],next:6},
    {name:'lower bend',shore:[983,797],water:[1091,871],next:7}
  ];
  const current=[
    [1460,375],[1444,435],[1405,525],[1366,610],
    [1326,704],[1242,754],[1171,794],[1091,871],[1036,914],[950,978]
  ];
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
        if(d<nearest){best={index:i,name:entries[i].name,distance:d};nearest=d;}
      }
      return best;
    }
    function begin(index){
      if(swim||!Number.isInteger(index)||!entries[index])return false;
      const destination=exit(index);
      if(!destination){notify('No safe place to leave the river yet.');return false;}
      const e=entries[index],last=index===4?10:8;
      const route=[point(e.water),...current.slice(e.next,last).map(point),destination];
      const initial={x:hero.x,y:hero.y,face:hero.face};
      swim={index,initial,route,phase:0};
      notify('The current catches you. Swim with it, downstream!');
      return true;
    }
    function tick(dt){
      if(!swim)return false;
      let travel=Math.max(0,Math.min(.08,dt))*76;
      while(travel>0&&swim&&swim.route.length){
        const next=swim.route[0],d=distance(hero,next);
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
      return true;
    }
    function draw(g,now){
      if(!swim)return;
      const pulse=Math.sin(now*.005),x=hero.x,y=hero.y;
      g.save();
      g.fillStyle='#0b4561ae';g.beginPath();g.ellipse(x,y-5,26+pulse*3,11,0,0,Math.PI*2);g.fill();
      for(let n=0;n<3;n++){
        const spread=(now*.027+n*17)%46;
        g.strokeStyle=n===0?'#b7d9dba3':'#8fc7d077';g.lineWidth=n===0?2.2:1.3;
        g.beginPath();g.ellipse(x,y+3,12+spread*.8,4+spread*.22,-.12,Math.PI*.12,Math.PI*.89);g.stroke();
      }
      g.restore();
    }
    return {entryAt,begin,tick,draw,isActive:()=>!!swim,status:()=>swim?{index:swim.index,remaining:swim.route.length}:null};
  }
  window.WillowmereRiverSwim={create,entries,current};
})();
