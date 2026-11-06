/* Quest-sensitive village windows and rare shutter reactions.
   All paint is clipped inside the surveyed glass; the underlying ground and
   roofs remain the original illustration. Nothing is persisted per frame. */
(()=>{'use strict';
  const inhabited=[
    {building:0,flag:'tavernDoorOpen',kind:'tavern'},
    {building:4,flag:'healerRescued',kind:'healer'},
    {building:8,flag:'shopDoorOpen',kind:'shop'}
  ];
  function create({windows=[],random=Math.random,sound=()=>{}}={}){
    const panes=windows.filter(w=>inhabited.some(h=>h.building===w.building))
      .map(w=>({...w,...inhabited.find(h=>h.building===w.building)}));
    let story={},shutter=null,shutterRemaining=0,cooldown=38,firstKnock=false;
    function lit(p){return !!story[p.flag]||p.kind==='tavern'&&!!story.tavernVisited||p.kind==='shop'&&!!story.outfitterQuest;}
    function tick(dt,{hero,story:currentStory={},blocked=false}={}){
      story=currentStory;shutterRemaining=Math.max(0,shutterRemaining-dt);
      if(shutterRemaining===0)shutter=null;
      cooldown=Math.max(0,cooldown-dt);
      if(blocked||cooldown>0||!hero)return;
      const near=panes.filter(p=>!lit(p)&&Math.hypot(hero.x-p.x,hero.y-p.y)<145);
      if(!near.length)return;
      if(random()<dt*.08){
        shutter=near[Math.floor(random()*near.length)];shutterRemaining=6;
        cooldown=85+random()*80;
        sound('knock',shutter.x,shutter.y,.35);
        firstKnock=true;
      }
    }
    function panePath(g,p){
      const {x,y,w,h}=p;g.beginPath();g.moveTo(x-w/2+1,y+h/2-1);
      g.lineTo(x-w/2+1,y-h/2+4);g.quadraticCurveTo(x,y-h/2-2,x+w/2-1,y-h/2+4);
      g.lineTo(x+w/2-1,y+h/2-1);g.closePath();
    }
    function draw(g,time){
      for(const p of panes){
        const awake=lit(p),closed=!awake&&(p===shutter);
        const pulse=awake?(.84+Math.sin(time*.0021+p.id)*.13):1;
        g.save();panePath(g,p);g.clip();
        g.fillStyle=closed?'rgba(2,6,17,.92)':awake?
          'rgba(255,170,84,'+(.11*pulse)+')':'rgba(2,7,18,.25)';
        g.fillRect(p.x-p.w/2,p.y-p.h/2-3,p.w,p.h+6);
        g.restore();
        // Lit rooms give a restrained warm spill, not a pasted circle on the
        // terrain. Only after their rescue/unlocking do they feel inhabited.
        if(awake){
          const radius=p.kind==='tavern'?47:35;
          const glow=g.createRadialGradient(p.x,p.y,2,p.x,p.y,radius);
          glow.addColorStop(0,'rgba(247,169,92,'+(.21*pulse)+')');
          glow.addColorStop(1,'rgba(247,169,92,0)');
          g.save();g.globalCompositeOperation='screen';g.fillStyle=glow;
          g.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);g.restore();
        }
      }
    }
    return{tick,draw,status:()=>({lit:panes.filter(lit).length,shutter:shutter?.id??null,cooldown,firstKnock}),panes};
  }
  window.WillowmereVillageLife={create};
})();
