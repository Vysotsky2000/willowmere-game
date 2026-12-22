import {other} from './journal.js?v=quay1';
import {archX} from './stage.js?v=quay1';
import {drip} from './eels.js?v=keeps1';

// All sound uses the village mixer. Captions and physical reactions trigger
// from the same scene clock even when the mixer is off or unavailable.
export function mixer(world){
  return name=>{
    if(!world.sound())return;
    window.WillowmereBattleMusic?.effect?.((ac,bus)=>{
      const long=name==='song'||name==='bell';
      const pitches=({song:[392,440,329.63,261.63],bell:[616],low:[122],splash:[165],iron:[340,219]})[name]||[244];
      for(const [i,hz] of pitches.entries()){
        const at=ac.currentTime+i*(long?.38:.087);
        const wave=ac.createOscillator(),volume=ac.createGain();
        wave.type=long?'sine':'triangle';wave.frequency.setValueAtTime(hz,at);
        if(!long)wave.frequency.exponentialRampToValueAtTime(hz*.48,at+.1);
        volume.gain.setValueAtTime(.0001,at);
        volume.gain.exponentialRampToValueAtTime(.16,at+.01);
        volume.gain.exponentialRampToValueAtTime(.0001,at+(long?.68:.14));
        wave.connect(volume);volume.connect(bus);wave.start(at);wave.stop(at+.72);
      }
    });
  };
}
export function direct(s,dt,ui,tone){
  const f=s.film;
  if(!f||f.paused)return;
  const last=f.time;f.time+=dt;
  const passed=at=>last<at&&f.time>=at;
  function knock(x,y,label,color='#ffd88a'){
    ui.caption(label);tone('knock');s.pulses.push({x,y,color,at:s.time});
  }
  if(f.id==='knocks'){
    for(let i=0;i<3;i++)if(passed(.2+i*.58))knock(894,568,'Knock  '+(i+1)+' / 3');
  }else if(f.id==='drip'){
    if(passed(.29)){
      drip(s.pool);tone('splash');ui.caption('A drop hits the water.');
    }
    if(passed(1.06))ui.caption('Both eels turn toward the splash.');
  }else if(f.id==='reply'){
    for(const i of [0,1]){
      if(passed(.17+i*.5))knock(507,819,'You   ·   '+(i?'2 taps':'1 tap'),'#b7fcff');
      if(passed(1.48+i*.5))knock(archX(s.q.voice),435,'The voice   ·   '+(i?'2 taps':'1 tap'));
    }
  }else if(f.id==='steal'&&passed(1.12)){
    knock(archX(other(s.q.voice)),446,'The voice   ·   1 tap');
  }else if(f.id==='chase'){
    if(passed(.21))ui.caption('Moss!');
    if(passed(1.32))ui.caption('');
  }else if(f.id==='undertow'){
    if(passed(.12))ui.line(s,'girl','Ned! My hand!');
    if(passed(1.46))ui.line(s,null);
    if(passed(1.55)){tone('splash');ui.notice('She pulls him clear.');}
    if(passed(2.22))s.pulses.push({x:280,y:505,color:'#defbff',at:s.time});
    if(passed(3.21)){ui.heading('The eel slips away.');ui.line(s,'ned','You came back for me.');}
    if(passed(5.2)){ui.line(s,null);ui.heading('Where is she taking them?');ui.notice('They follow her down the stairs.');}
  }else if(f.id==='street'){
    if(passed(3.18))ui.notice('They haven’t reached those houses yet.');
  }else if((f.id==='snare'||f.id==='shatter')&&passed(.28))tone('low');
  if(f.time>=f.duration){
    s.film=null;f.done();
  }
}
