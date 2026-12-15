import {gauge, sizes, shedDoor} from './farrier-story.mjs?v=shoe1';

const parts = ['copper','steel','brass','anvil','hoof','rule','jaw','door','board'];
const shoes = parts.slice(0,3);
function part(c, image, id, x, y, w, h=w) {
  const i = parts.indexOf(id), d = image.naturalWidth / 3;
  c.drawImage(image,i%3*d,Math.floor(i/3)*d,d,d,x-w/2,y-h/2,w,h);
}
function figure(c,image,i,x,y,size) {
  const d=image.naturalWidth/3;
  c.drawImage(image,i%3*d,Math.floor(i/3)*d,d,d,x-size/2,y-size,size,size);
}
function glow(c,x,y,r,color) {
  const gradient=c.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);
  gradient.addColorStop(1,'rgba(252,159,71,0)');
  c.save();
  c.globalCompositeOperation='screen';
  c.fillStyle=gradient;
  c.fillRect(x-r,y-r,r*2,r*2);
  c.restore();
}
function shadow(c,x,y,r) {
  window.WillowmereAppearance.floorContact(c,x,y,r,.27,.76);
}

// This is the vacant wood bay. Leave the peg, the front door, the walls,
// the tree masks and the floor of both forest paintings in their own layers.
let trim;
export function paintEave(c,kit,lighting,fitted) {
  if (!kit) return;
  // All these marks are still. Composite their own alpha once, away from
  // the large scrolling painting. Never reapply 17 filters per frame.
  if(!trim || kit!==trim.kit || lighting!==trim.lighting || fitted!==trim.fitted) {
    const layer=document.createElement('canvas');
    layer.width=520;
    layer.height=600;
    const pen=layer.getContext('2d');
    pen.scale(2,2);
    pen.translate(-286,-170);
    stampEave(pen,kit,lighting,fitted);
    trim={kit,lighting,fitted,layer};
  }
  c.drawImage(trim.layer,286,170,260,300);
}
function stampEave(c,kit,lighting,fitted) {
  c.save();
  c.filter=lighting==='daylight'?'none':lighting==='moonlit'?'brightness(.67) saturate(.55)':'brightness(.75)';
  c.translate(shedDoor.x,shedDoor.y);
  c.transform(1,.14,0,1,0,0);
  part(c,kit,'door',0,-24,66,52);
  c.restore();
  if (!fitted) return;
  // The shoe impressions are on the soil pass, never on top of an actor.
  for (const [x,y,a] of [[357,256,-1.2],[372,263,-1.3],[393,264,-1.2],
    [411,275,-.9],[421,291,-.53],[433,302,-.16],[427,322,.21],[418,335,.53],
    [408,353,.32],[405,369,.07],[415,383,-.6],[433,393,-1.32],[453,397,-1.4],
    [476,405,-1.05],[492,420,-.76],[508,430,-.85],[527,447,-.92]]) {
    c.save();
    c.translate(x,y);
    c.rotate(a);
    c.filter='brightness(.33)';
    part(c,kit,'brass',0,1,13,12);
    c.filter='none';
    c.globalAlpha=.9;
    part(c,kit,'brass',0,0,12,10);
    c.restore();
  }
}

// The projected room is 400 × 600. All bases are on the flagstones, not
// at the centres of the transparent tiles. The rear door is a sight line
// to the tracks, not another travel destination.
export const smith={x:112,y:366,rx:33,ry:14};
export const mare={x:278,y:359,rx:85,ry:17};
export const anvil={x:56,y:423,rx:42,ry:16};
export function roomFloor(x,y) {
  if (x<15 || x>385 || y<266 || y>532) return false;
  if ((x<96 && y<291) || (x<57 && y<314)) return false;
  return ![smith,mare,anvil].some(o=>((x-o.x)/o.rx)**2+((y-o.y)/o.ry)**2<=1);
}

export function framing(w,h) {
  const wide = w>h*1.15;
  const scale=wide?Math.min(w*.55/400,h/548):Math.min(w/400,h/700);
  return {scale, left:(wide?w*.28:w/2)-200*scale, top:wide?0:Math.max(0,(h-820*scale)*.28)};
}

export function paintWorkshop(c, images, state, w,h, now, reduced) {
  const {left,top,scale}=framing(w,h);
  const {player,pose,relaxed,handling}=state;
  c.save();
  c.fillStyle='#100e0b';
  c.fillRect(0,0,w,h);
  c.translate(left,top);
  c.scale(scale,scale);
  c.drawImage(images.hearth,0,0,400,600);
  const pulse=reduced?0:(Math.sin(now/149)+Math.cos(now/83))*.5;
  glow(c,35,209,104+pulse*4,'rgba(255,112,31,.18)');
  glow(c,179,61,56,'rgba(255,188,64,.16)');
  if(!reduced) {
    for(let i=0;i<5;i++) {
      const t=(now/1130+i*.21)%1;
      c.fillStyle='rgba(255,201,105,'+(.8*(1-t))+')';
      c.fillRect(26+i*4+2*Math.sin(i+t*5),211-42*t,1.1,2.3);
    }
  }
  // Contact shadows belong on the floor, even behind a moving hero.
  shadow(c,smith.x,smith.y-3,41);
  shadow(c,anvil.x,anvil.y,52);
  if(state.sheltered)shadow(c,mare.x,mare.y-8,94);
  const actors=[
    {y:smith.y,draw(){
      figure(c,images.company,3+pose,smith.x,smith.y,190);
    }},
    {y:mare.y,draw(){
      if(!state.sheltered)return;
      figure(c,images.company,relaxed?2:handling?1:0,mare.x,mare.y,230);
    }},
    {y:anvil.y,draw(){
      part(c,images.kit,'anvil',anvil.x,anvil.y-54,114);
    }},
    {y:player.y,draw(){
      glow(c,player.x+(player.face==='left'?-37:37),player.y-116,74,'rgba(255,169,68,.15)');
      window.WillowmereAppearance.draw(c,{...player,row:player.face==='up'?2:player.face==='down'?0:1,
        height:158,grounded:true,fallback:images.hero});
    }}
  ];
  actors.sort((a,b)=>a.y-b.y).forEach(a=>a.draw());
  if(pose===2) glow(c,300,154,45,'rgba(255,220,130,.25)');
  const edge=c.createLinearGradient(0,470,0,600);
  edge.addColorStop(0,'rgba(16,14,11,0)');
  edge.addColorStop(1,'#100e0b');
  c.fillStyle=edge;
  c.fillRect(0,470,400,130);
  c.restore();
}

function brush(canvas) {
  const c = canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,canvas.width/2,canvas.height/2);
  return c;
}
export function paintShoe(canvas,kit,width) {
  const c=brush(canvas);
  part(c,kit,shoes[sizes.indexOf(width)],48,38,width*5.9,76);
}

export function paintGauge(canvas,kit,width,slide,readable) {
  const c=brush(canvas),{left,right}=gauge(width);
  part(c,kit,'board',160,80,342,308);
  const jaw=91-(91-width*3.1)*slide;
  part(c,kit,'hoof',160,59,width*7.95,103);
  part(c,kit,'rule',160,111,242,119);
  for (const side of [-1,1]) {
    c.save();
    c.translate(160+side*(jaw+16),64);
    c.scale(-side,1);
    part(c,kit,'jaw',0,0,101,122);
    c.restore();
  }
  if(!readable)return;
  // Pick out the centre tick and each half of the span on the brass.
  c.fillStyle='#492917';
  c.fillRect(158,102,4,19);
  c.fillStyle='#ffeba8';
  c.fillRect(159,103,2,17);
  c.fillRect(160-jaw,126,jaw-6,1.6);
  c.fillRect(166,126,jaw-6,1.6);
  c.fillStyle='#ffecbf';
  c.shadowColor='#160b05';
  c.shadowBlur=3;
  c.font='bold 25px Georgia,serif';
  c.textAlign='center';
  c.fillText(left,122,147);
  c.fillText('+',161,147);
  c.fillText(right,200,147);
  c.font='bold 16px system-ui,sans-serif';
  c.fillText('cm',240,146);
  c.shadowBlur=0;
}

export function fitShoe(canvas,kit,width) {
  const c=brush(canvas);
  part(c,kit,shoes[sizes.indexOf(width)],60,60,width*7.8,103);
}

export function benchSound(name) {
  window.WillowmereBattleMusic?.effect((audio,bus)=>{
    const notes={slide:[405,305],miss:[233],fit:[587,880,1175],rest:[392,493,587]}[name];
    notes.forEach((pitch,i)=>{
      const t=audio.currentTime+.105*i;
      const wave=audio.createOscillator(),level=audio.createGain();
      wave.type=name==='slide'?'triangle':'sine';
      wave.frequency.setValueAtTime(pitch,t);
      wave.frequency.exponentialRampToValueAtTime(pitch*.97,t+.19);
      level.gain.setValueAtTime(.0001,t);
      level.gain.exponentialRampToValueAtTime(.14,t+.012);
      level.gain.exponentialRampToValueAtTime(.0001,t+(name==='slide'?.16:.46));
      wave.connect(level).connect(bus);
      wave.start(t);
      wave.stop(t+.5);
    });
  });
}
