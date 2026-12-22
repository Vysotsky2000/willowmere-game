// Visual-only motion. The arithmetic prompts, progress and saved positions
// remain independent of animation. Reduced motion keeps a static pose.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const pulse=(t,start,peak,end)=>t<start||t>end?0:t<=peak?smooth((t-start)/(peak-start)):1-smooth((t-peak)/(end-peak));

export function torchMotion(base,radius,time,still=false){
 const t=still?0:time;
 const flame=still?0:Math.sin(t*7.9)*.54+Math.sin(t*13.7+.3)*.26+Math.sin(t*3.1)*.20;
 return {x:base.x+(still?0:2.4*Math.sin(t*6.7)+1.2*Math.sin(t*13.3)),
   y:base.y+(still?0:1.9*Math.sin(t*8.3+1)),
   radius:radius*(1+flame*.062),brightness:1+flame*.045,phase:t*.85};
}
export function torchContour(angle,phase){
 return 1+.115*Math.sin(3*angle+phase)+.07*Math.sin(5*angle-phase*.57)+.036*Math.sin(9*angle+phase*1.35);
}
// The silhouette is grounded at its feet; project the shadow *away* from
// the moving flame. Only nearby objects outside the core cast shadows.
export function castShadow(light,obstacle){
 const dx=obstacle.x-light.x,dy=obstacle.y-light.y,d=Math.hypot(dx,dy);
 if(d<light.radius*.30||d>light.radius*.92)return null;
 const ux=dx/d,uy=dy/d,reach=light.radius*1.24;
 const half=clamp(obstacle.width??obstacle.h*.16,4,22);
 const scale=reach/d;
 return {near:{x:obstacle.x,y:obstacle.y},far:{x:light.x+ux*reach,y:light.y+uy*reach},
    nx:-uy,ny:ux,half,farHalf:Math.min(half*scale,48),strength:.48*(1-smooth((d-light.radius*.53)/(light.radius*.39)))+.13};
}
const profiles={
 thornboar:{distance:90,threat:44,impact:60,back:22,jump:2,turn:.20,squash:.15,kind:'dust'},
 briarhart:{distance:96,threat:37,impact:58,back:25,jump:16,turn:.26,squash:.12,kind:'vines'},
 gloamowl:{distance:91,threat:39,impact:63,back:24,jump:29,turn:.26,squash:.14,kind:'wings'},
 mossback:{distance:92,threat:34,impact:56,back:20,jump:7,turn:.21,squash:.12,kind:'claw'},
 fenlight:{distance:90,threat:42,impact:59,back:24,jump:20,turn:.34,squash:.16,kind:'reeds'}
};
export function battleMotion(b,still=false){
 const c=profiles[b?.kind]??profiles.mossback;
 if(still)return {gap:c.distance,jump:b.kind==='fenlight'||b.kind==='gloamowl'?10:0,turn:0,scaleX:1,scaleY:1,heroAdvance:0,heroSide:0,heroJump:0,wing:0,fx:0,fxKind:c.kind,hit:false};
 const t=Math.max(0,b.motion??0),hover=b.kind==='gloamowl'||b.kind==='fenlight';
 let charge=0,recoil=0,wind=0,heroAdvance=0,heroSide=0,heroJump=0,fx=0,hit=false;
 if(b.flash){
   const f=clamp(1-b.flash/(b.correct?.63:1.15));
   if(b.correct&&b.attacking){
     const sword=pulse(f,0,.24,.68);heroAdvance=32*sword;heroJump=3*sword;
     recoil=pulse(f,.16,.47,1);fx=pulse(f,.17,.35,.85);hit=true;
   }else{
     charge=pulse(f,0,.25,.83);wind=pulse(f,0,.08,.28);fx=pulse(f,.18,.35,.8);
     if(b.correct){heroAdvance=-9*charge;heroSide=(b.kind==='mossback'||b.kind==='thornboar'?5:15)*charge;heroJump=3*charge;recoil=.35*pulse(f,.30,.57,1);}
     else {heroAdvance=-22*pulse(f,.13,.4,1);heroSide=9*charge;heroJump=6*charge;}
   }
 }else if(!b.attacking){
   // A clearly readable wind-up, near miss and reset even in Untimed mode.
   const phase=t%2.85;
   wind=pulse(phase,.05,.38,.9);
   charge=.72*pulse(phase,.43,.98,1.78);
   fx=.30*pulse(phase,.70,1.02,1.35);
 }else{
   // An open guard: stagger and recover, not another attack during a counter.
   recoil=.45*Math.exp(-t*1.6);wind=.17*Math.sin(t*3);
 }
 const breathe=.017*Math.sin(t*5);
 const flutter=hover?5*Math.sin(t*(b.kind==='gloamowl'?9:4)):0;
 const jump=Math.max(0,(hover?13+flutter:0)+c.jump*charge+(b.kind==='briarhart'?4*wind:0)+4*recoil);
 const gap=clamp(c.distance+c.back*recoil+13*wind-(b.flash?c.impact:c.threat)*charge,30,122);
 return {gap,jump,turn:c.turn*(charge-wind*.6-recoil*.5),
   scaleX:1+breathe+c.squash*charge-c.squash*.35*wind,
   scaleY:1-breathe-c.squash*charge+c.squash*.35*wind,
   heroAdvance,heroSide,heroJump,wing:b.kind==='gloamowl'?(Math.sin(t*9)*(.10+.20*charge)) : 0,fx,fxKind:c.kind,hit};
}
