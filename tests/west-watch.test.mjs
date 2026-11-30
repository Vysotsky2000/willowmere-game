import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {beginWatch,playWatch,totals,rack,wave,watchSites} from '../west-forest/west-watch-rules.mjs';
import {westScores} from '../west-forest/west-score.mjs';
import {ground,places,pathTo} from '../west-forest/movement.mjs';

test('both optional enemies have walkable inspection points and an ordinary exit',()=>{
  for(const p of Object.values(watchSites)){
    const start={stable:places.stalls,inside:places.innerStalls,forest:places.home}[p.map];
    assert.ok(ground(p.map,p.x,p.y));assert.ok(pathTo(p.map,start,p));assert.ok(pathTo(p.map,p,start));
  }
});
test('bundles stay intact and each attack has a winning and a losing assignment',()=>{
  let state=beginWatch('tackling');
  for(let r=0;r<3;r++){
    assert.equal(state.round,r);const {bundles}=rack(state);let solved,miss,solutions=0;
    for(let mask=0;mask<2**bundles.length;mask++){
      let probe=state;
      for(let i=0;i<bundles.length;i++)probe=playWatch(probe,'peg',(mask>>i)&1);
      const [a,b]=totals(probe);
      if(a===b){solutions++;solved=probe;assert.equal(probe.footing,2);}
      else{miss=probe;assert.equal(probe.phase,'miss');}
    }
    assert.equal(solutions,1);assert.ok(solved&&miss);assert.ok(totals(solved)[0]>=18);assert.equal(playWatch(miss,'next').round,r);
    assert.deepEqual(playWatch(playWatch(state,'peg',0),'lift'),state);
    state=r<2?playWatch(solved,'next'):solved;
  }
  assert.equal(state.phase,'won');assert.equal(playWatch(state,'next'),state);
});
test('placing a ward can be revised; a wave resolves only at its predicted physical stone',()=>{
  let s=beginWatch('ringward');
  for(let r=0;r<3;r++){
    const w=wave(s);assert.equal(playWatch(s,'catch'),s);
    const result=w.steps.reduce((sum,n)=>sum+n,w.stones[w.track.at(-1)-1]);
    assert.equal(w.stones[w.landing-1],result);assert.equal(w.stones.filter(n=>n===result).length,1);
    assert.equal(playWatch(s,'ward',w.track[0]),s);
    const wrong=[1,2,3,4,5,6,7,8].find(n=>!w.track.includes(n)&&n!==w.landing);
    s=playWatch(s,'ward',wrong);assert.equal(s.phase,'play');
    s=playWatch(s,'ward',w.landing);s=playWatch(s,'catch');
    if(r<2){assert.equal(s.phase,'broken');s=playWatch(s,'next');}
  }
  assert.equal(s.phase,'won');
  s=beginWatch('ringward');
  for(let i=0;i<2;i++){s=playWatch(playWatch(s,'ward',2),'catch');if(!i)s=playWatch(s,'next');}
  assert.equal(s.phase,'driven');assert.deepEqual(playWatch(s,'again'),beginWatch('ringward'));
});
test('all seven West Forest scores carry a 16-bar phrase and repeat on their own downbeat',()=>{
  const signatures=new Set();
  for(const c of westScores) {
    const sequence=begin=>{
      const events=[];const dt=60/c.tempo/c.subdivision;
      for(let i=0;i<c.meter*16;i++){
        const when=i*dt;
        c.render(begin+i,when,dt,{voice:(m,t,d,v,k)=>{assert.ok(m>=20&&m<110&&d>0&&v>0&&v<.4);events.push([i,m,k,d,v]);},strike:(t,h)=>events.push([i,'drum',h])});
      }
      return events;
    };
    const bars=sequence(0);assert.deepEqual(bars,sequence(c.meter*16));assert.ok(bars.length>60);
    signatures.add(JSON.stringify(bars));assert.ok(bars.some(row=>row[0]===0));
  }
  assert.equal(signatures.size,7);assert.equal(westScores.filter(c=>c.ambient).length,3);
  assert.deepEqual(westScores.slice(-2).map(c=>c.id),['west-roam-root','west-roam-light']);
});
test('the two native enemy paintings have real alpha, holes and empty surroundings',async()=>{
  for(const name of ['ringward','tackling']){
    const text=readFileSync(new URL('../west-forest/watch-art/'+name+'.svg',import.meta.url),'utf8');
    const image=await loadImage(Buffer.from(text.match(/data:image\/webp;base64,([^"]+)/)[1],'base64'));
    const ctx=createCanvas(image.width,image.height).getContext('2d');ctx.drawImage(image,0,0);
    const rgba=ctx.getImageData(0,0,image.width,image.height).data;let solid=0,soft=0,air=0;
    for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
      const a=rgba[(y*image.width+x)*4+3];if(x<3||y<3||x>=image.width-3||y>=image.height-3)assert.equal(a,0);
      if(a>=248)solid++;else if(!a)air++;else soft++;
    }
    assert.ok(solid>1500&&soft>100&&air>rgba.length/16,name);
  }
});
