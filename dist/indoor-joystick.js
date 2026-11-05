/* Touch-friendly 360-degree thumbstick for Willowmere exploration. */
(()=>{'use strict';
const css=`
.wm-joystick{position:relative;isolation:isolate;flex:none;width:122px;height:122px;min-width:122px;min-height:122px;border-radius:50%;pointer-events:auto;touch-action:none;user-select:none;cursor:grab;display:grid;place-items:center;border:2px solid #b39b705e;background:radial-gradient(circle at 45% 38%,#48606b66 0%,#162e3bdc 58%,#07121be8 100%);box-shadow:0 8px 30px #000b,inset 0 0 0 11px #0b1d2d66,inset 0 0 0 25px #947b3730}
.wm-joystick::before{content:'';position:absolute;inset:24px;border:1px dashed #ba9e6c6b;border-radius:50%;pointer-events:none}
.wm-joystick-knob{position:absolute;left:50%;top:50%;width:52px;height:52px;border:1px solid #e2c58b;border-radius:50%;background:radial-gradient(circle at 36% 28%,#a38e65,#536b67 42%,#20323c 85%);box-shadow:0 4px 13px #000c,inset 0 2px 4px #fff2;display:grid;place-items:center;color:#f4d9a8;font-size:22px;transform:translate(-50%,-50%) translate(var(--jx,0px),var(--jy,0px));pointer-events:none}
.wm-joystick-label{position:absolute;bottom:5px;color:#d6bf8e;font:600 9px system-ui,sans-serif;letter-spacing:.2em;pointer-events:none}
.wm-joystick:focus-visible{outline:3px solid #f0d69b;outline-offset:3px}.wm-joystick.dragging{border-color:#e0c78b;box-shadow:0 8px 35px #000b,0 0 22px #c6a35a3b,inset 0 0 0 11px #0b1d2d66}
@media(max-height:580px){.wm-joystick{width:98px;height:98px;min-width:98px;min-height:98px}.wm-joystick-knob{width:43px;height:43px}.wm-joystick::before{inset:18px}}`;
function ensureStyle(){if(document.querySelector('#wm-joystick-style'))return;const el=document.createElement('style');el.id='wm-joystick-style';el.textContent=css;document.head.append(el);}
function attach(root,onMove){ensureStyle();let x=0,y=0,active=null;
 const knob=root.querySelector('.wm-joystick-knob');
 function set(clientX,clientY){const r=root.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,range=Math.max(24,Math.min(r.width,r.height)/2-25),dx=(clientX-cx)/range,dy=(clientY-cy)/range,len=Math.hypot(dx,dy),scale=len>1?1/len:1;
  x=dx*scale;y=dy*scale;if(Math.hypot(x,y)<.12){x=0;y=0;}
  knob.style.setProperty('--jx',x*range+'px');knob.style.setProperty('--jy',y*range+'px');onMove?.(x,y);
 }
 function reset(){active=null;x=0;y=0;root.classList.remove('dragging');knob.style.setProperty('--jx','0px');knob.style.setProperty('--jy','0px');onMove?.(0,0);}
 root.addEventListener('pointerdown',e=>{if(active!==null||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();active=e.pointerId;root.setPointerCapture(e.pointerId);root.classList.add('dragging');set(e.clientX,e.clientY);});
 root.addEventListener('pointermove',e=>{if(e.pointerId===active){e.preventDefault();set(e.clientX,e.clientY);}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,e=>{if(active===e.pointerId)reset();});
 root.addEventListener('keydown',e=>{const mapping={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(mapping[e.key]){e.preventDefault();const [xx,yy]=mapping[e.key];x=xx;y=yy;knob.style.setProperty('--jx',xx*24+'px');knob.style.setProperty('--jy',yy*24+'px');onMove?.(x,y);}});
 root.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))reset();});
 return {get x(){return x;},get y(){return y;},get magnitude(){return Math.hypot(x,y);},reset};
}
window.WillowmereIndoorJoystick={attach};
})();
