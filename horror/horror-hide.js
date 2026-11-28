(()=>{'use strict';
function create({hero,buildings,trees,bonus,stopPlayer,challenge,notify}){
 let pilgrim=null,checking=false,concealed=false,at=null,check=null,cooldown=0,disposed=false;
 const button=document.createElement('button');button.className='pilgrim-hide';button.textContent='Hide from the Pilgrim';button.hidden=true;document.body.append(button);
 const cover=()=>trees.some(t=>Math.hypot(hero.x-t.x,hero.y-t.front)<55)||buildings.some(b=>b.footprint.some((p,i)=>{const q=b.footprint[(i+1)%b.footprint.length],dx=q[0]-p[0],dy=q[1]-p[1],t=Math.max(0,Math.min(1,((hero.x-p[0])*dx+(hero.y-p[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(hero.x-p[0]-t*dx,hero.y-p[1]-t*dy)<48;}));
 function begin(){if(checking||cooldown||!cover()||!pilgrim?.aware())return;checking=true;button.hidden=true;stopPlayer();
  const distance=pilgrim.distance(hero),dc=distance<100?14:11;
  check=challenge.open({quickRules:true,resultTarget:'[data-wm-hide-roll]',title:'Hide from the Hollow Pilgrim',skillName:'Hide',skillBonus:bonus(),dc,
   description:'Stay behind cover. Match the three answers.',
   storyResult:result=>result.success
    ?{title:'You stay hidden',text:'Hold still. Let the Pilgrim pass.',action:'Stay hidden'}
    :{title:'The Pilgrim spotted you',text:'A twig snaps. Run to new cover.',action:'Move away'},
   onCancel(){checking=false;check=null;cooldown=3;},onComplete(result){checking=false;check=null;cooldown=8;
    if(result.success){concealed=true;at={x:hero.x,y:hero.y};pilgrim.hide(at);notify('Hold still. It searches where it last heard you.');}
    else{concealed=false;pilgrim.hear(hero);notify('A twig snaps. Move to another hiding place.');}}});
 }
 button.addEventListener('click',begin);
 return{connect(p){pilgrim=p;},tick(dt,blocked){if(disposed)return;cooldown=Math.max(0,cooldown-dt);if(concealed&&Math.hypot(hero.x-at.x,hero.y-at.y)>5){concealed=false;pilgrim?.hear(hero);}button.hidden=blocked||checking||concealed||cooldown>0||!pilgrim?.aware()||!cover();},checking:()=>checking,concealed:()=>concealed,
  cancel(){check?.close();check=null;checking=false;concealed=false;button.hidden=true;},dispose(){this.cancel();button.remove();disposed=true;},cover,status:()=>({checking,concealed,cooldown}),begin};
}
window.WillowmereHorrorHide={create};
})();
