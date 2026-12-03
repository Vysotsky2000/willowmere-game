import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const source=readFileSync(new URL('../village-2d/index.html',import.meta.url),'utf8');

const asset=name=>new URL('../village-2d/'+name,import.meta.url);

test('both bridge spans stop boots at the surveyed masonry and leave the deck connected',()=>{
  const section=(start,end)=>{
    const from=source.indexOf(start),to=source.indexOf(end,from);
    assert.ok(from>=0&&to>from);
    return source.slice(from,to);
  };
  const window={};
  vm.runInNewContext(readFileSync(asset('road-centerlines-v1.js'),'utf8'),{window});
  const document={createElement:()=>createCanvas(1,1)};
  const buildings=section('const buildings=[','// Skill checks');
  const geometry=section('const foundations=[','function projectRoad(');
  const {free,lineFree,bridgeCentre,roadLines}=vm.runInNewContext(
    `const W=1536,H=1024,poly=(...points)=>points;
    ${buildings}${geometry}
    ({free,lineFree,bridgeCentre,roadLines});`,{window,document}
  );
  for(const [x,y] of [[1217,628],[1245,648],[1245,669],[1198,664],[1283,665]]){
    assert.ok(free(x,y),`dry approach and deck stay open at ${x},${y}`);
  }
  for(const [x,y] of [[1217,634],[1245,638],[1245,678],[1272,633],[1245,721]]){
    assert.equal(free(x,y),false,`masonry and water remain solid at ${x},${y}`);
  }
  const connected=line=>line.slice(1).every(([x,y],i)=>lineFree({x:line[i][0],y:line[i][1]},{x,y}));
  assert.ok(connected(bridgeCentre),'hero can walk across the bridge');
  // The riverbank mill has its own solid wall, walkable rear and bridge approach.
  assert.ok(free(1472,646),'The mill door opens onto walkable ground');
  assert.ok(free(1470,600),'The hero can walk behind the mill');
  assert.equal(free(1470,622),false,'The mill foundation stops the hero');
  assert.ok(lineFree({x:1492,y:659},{x:1472,y:646}),'The bridge approach reaches the mill door');
  assert.ok(connected([[1472,646],[1526,646],[1526,601],[1470,601]]),
    'From the door the hero can skirt the east wall and turn behind the mill');
  assert.ok(roadLines.filter(line=>line.some(([x,y])=>x>1100&&x<1400&&y>590&&y<700))
    .every(connected),'tap-to-walk routes preserve both landings and the north bank');
  assert.match(source,/bridgeParapets\.draw\(ctx,actor,now,frontFog\)/);
});

test('the exported antialiased bridge alpha contains original stone pixels and keeps the deck and banks transparent',async()=>{
  const master=await loadImage(asset('willowmere-overworld-lamps-v2.png').pathname);
  for(const [name,x,y,zero,stone] of [
    ['north',1155,615,[[1200,615],[1245,645],[1286,670]],[1245,631]],
    ['south',1148,673,[[1210,673],[1245,718],[1311,678]],[1245,689]]
  ]){
    const svg=readFileSync(asset('bridge-'+name+'-parapet.svg'),'utf8');
    const raster=await loadImage(Buffer.from(svg.match(/base64,([^"]+)/)[1],'base64'));
    const c=createCanvas(raster.width,raster.height),g=c.getContext('2d');
    g.drawImage(raster,0,0);
    const pixel=(wx,wy)=>[...g.getImageData(wx-x,wy-y,1,1).data];
    for(const [wx,wy] of zero)assert.equal(pixel(wx,wy)[3],0,`${name} non-stone ${wx},${wy}`);
    assert.equal(pixel(...stone)[3],255);
    const alpha=g.getImageData(0,0,c.width,c.height).data;
    assert.ok(alpha.some((n,i)=>i%4===3&&n>0&&n<255),'source edges preserve coverage');
    g.clearRect(0,0,c.width,c.height);
    g.drawImage(master,-x,-y);
    const sourceData=g.getImageData(0,0,c.width,c.height).data;
    for(let i=0;i<alpha.length;i+=4)if(alpha[i+3]===255){
      assert.deepEqual(alpha.slice(i,i+3),sourceData.slice(i,i+3),'opaque RGB is the painted original');
    }
  }
});

test('legacy 20-pixel bridge strip would erase painted hero boots on actual map',async()=>{
  const image=await loadImage(new URL('../village-2d/willowmere-overworld-lamps-v2.png',import.meta.url).pathname);
  const hero=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);
  const W=image.width,H=image.height,actor={x:1245,y:617};
  const base=createCanvas(W,H),b=base.getContext('2d');b.drawImage(image,0,0);
  const stage=createCanvas(W,H),g=stage.getContext('2d');g.drawImage(base,0,0);
  const sw=hero.width/4,sh=hero.height/3,h=49.6,w=h*sw/sh;
  g.drawImage(hero,sw,sh,sw,sh,actor.x-w/2,actor.y-h,w,h);
  const clean=g.getImageData(1220,601,50,29).data;
  // The former renderer erroneously copied this *background* quadrilateral
  // over the walker. Show why it is not an architectural alpha silhouette.
  g.save();g.beginPath();g.moveTo(1208-3,628);g.lineTo(1245+3,625);
  g.lineTo(1245+3,605);g.lineTo(1208-3,608);g.closePath();g.clip();
  g.drawImage(base,0,0);g.restore();
  const legacy=g.getImageData(1220,601,50,29).data;
  const background=b.getImageData(1220,601,50,29).data;
  let destroyed=0;
  for(let i=0;i<clean.length;i+=4){
    const character=Math.abs(clean[i]-background[i])+Math.abs(clean[i+1]-background[i+1])+Math.abs(clean[i+2]-background[i+2]);
    const after=Math.abs(legacy[i]-background[i])+Math.abs(legacy[i+1]-background[i+1])+Math.abs(legacy[i+2]-background[i+2]);
    if(character>30&&after<character*.35)destroyed++;
  }
  assert.ok(destroyed>8,`old rectangle erased ${destroyed} visible hero pixels`);
});
