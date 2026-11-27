import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCanvas, loadImage} from '@napi-rs/canvas';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
import {maps, ground, pathTo, places, resumeFeet} from '../west-forest/movement.mjs';
import {woodlandLayers, drawWoodlandActor} from '../west-forest/woodland-layers.mjs';

const root = new URL('../west-forest/', import.meta.url);
const free = (x, y) => ground('forest', x, y);
const point = ([x,y]) => ({x,y});

test('the understory connects both sides of each stand to the road', () => {
  const loops = [
    [[995,488],[1000,400],[944,364],[854,328],[762,359],[741,400],[672,455],[704,560]],
    [[313,553],[283,468],[285,424],[398,424],[403,466],[343,469],[313,553]],
    [[976,778],[935,675],[982,673],[1007,669],[1042,643],[1080,660],[1128,655],[1200,632]],
    [[1200,545],[1203,493],[1152,467],[1124,470],[1131,498],[1200,545]],
    [[418,239],[489,251],[517,229],[548,264],[547,331],[589,339],[605,358],[536,448]]
  ];
  for (const pass of loops) {
    let start = places.home;
    for (const coords of pass) {
      const next = point(coords);
      assert.ok(free(next.x,next.y), 'unreachable ground at '+coords);
      assert.ok(pathTo('forest',start,next), 'disconnected '+coords);
      start = next;
    }
    assert.ok(pathTo('forest',start,places.home), 'return to the yard');
  }
});

test('solid feet stop at trunk widths, both fork trunks stay separate, and fern stems are traversable', () => {
  for (const [x,y,rx,ry] of [[343,447,6,4],[1040,672,12,6],[1152,485,10,6],[517,246,16,8]]) {
    for (const [dx,dy] of [[0,0],[rx-1,0],[1,-ry+1]]) assert.equal(free(x+dx,y+dy),false);
    for (const [dx,dy] of [[-rx-2,0],[rx+2,0],[0,-ry-2],[0,ry+2]]) assert.ok(free(x+dx,y+dy));
  }
  for (const location of [[472,557],[521,545],[824,440],[1110,783],[562,383],[1185,658]])
    assert.equal(free(...location),false,'solid '+location);
  for (const location of [[497,551],[1204,494],[980,677],[1237,665],[287,508],[850,325]])
    assert.ok(free(...location),'open turf '+location);
});

test('older saved feet settle beside a newly solid hut wall; corrupt and unrelated locations keep normal handling', () => {
  const p = resumeFeet('forest',403,221);
  assert.ok(p && free(p.x,p.y));
  assert.ok(Math.hypot(p.x-403,p.y-221)<14);
  assert.deepEqual(resumeFeet('forest',343.23,424.33),{x:343.23,y:424.33});
  assert.equal(resumeFeet('forest',1110,783),null);
  assert.equal(resumeFeet('inside',5,5),null);
  assert.equal(resumeFeet('forest',NaN,400),null);
});

async function cutouts() {
  const entries = await Promise.all(woodlandLayers.map(async p => {
    const svg = readFileSync(new URL('woodland/'+p.asset+'.svg',root),'utf8');
    const png = Buffer.from(/href="data:image\/png;base64,([^"]+)"/.exec(svg)[1],'base64');
    const image = await loadImage(png);
    assert.deepEqual([image.width,image.height],[p.w,p.h],p.asset);
    return [p.asset,image];
  }));
  return Object.fromEntries(entries);
}
const planes = async () => Promise.all(['forest','moonlit'].map(key => loadImage(readSceneRaster(new URL(key+'-art/scene-raster.json',root)))));
function rgba(c) { return c.getContext('2d').getImageData(0,0,c.width,c.height).data; }

test('every full native silhouette has real gaps, soft edges and the registered original paint in both light settings', async () => {
  const masks=await cutouts();
  const [day,night]=await planes();
  const registered = new Set(JSON.parse(readFileSync(new URL('../assets/cutout-review.json',root))).assets.map(e=>e.path));
  for(const p of woodlandLayers) {
    assert.ok(registered.has('west-forest/woodland/'+p.asset+'.svg'));
    const native=createCanvas(p.w,p.h);native.getContext('2d').drawImage(masks[p.asset],0,0);
    const mask=rgba(native);
    const colors=[day,night].map(image=>{
      const layer=createCanvas(p.w,p.h),ctx=layer.getContext('2d');
      ctx.drawImage(masks[p.asset],0,0);ctx.globalCompositeOperation='source-in';
      ctx.drawImage(image,-p.x,-p.y);return rgba(layer);
    });
    const expected=[day,night].map(image=>{
      const crop=createCanvas(p.w,p.h);crop.getContext('2d').drawImage(image,-p.x,-p.y);
      return rgba(crop);
    });
    let gaps=0,edge=0,opaque=0;
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++) {
      const offset=(y*p.w+x)*4, alpha=mask[offset+3];
      if(x<2||y<2||x>=p.w-2||y>=p.h-2)assert.equal(alpha,0);
      if(!alpha)gaps++;else if(alpha===255)opaque++;else edge++;
      for(let light=0;light<2;light++) {
        assert.equal(colors[light][offset+3],alpha,p.asset+' alpha');
        for(let ch=0;ch<3;ch++) {
          const error=Math.abs(colors[light][offset+ch]-expected[light][offset+ch]);
          assert.ok(error*alpha/255<=1,p.asset+' registration at '+[p.x+x,p.y+y]);
        }
      }
    }
    assert.ok(gaps>p.w*p.h*.19 && edge>8 && opaque>5,p.asset+' silhouette');
  }
});

test('original ground and holes survive subpixel cameras; feet in front keep the whole actor visible', () => {
  const screen=createCanvas(120,100), ctx=screen.getContext('2d');
  const silhouette=createCanvas(46,48), cut=silhouette.getContext('2d');
  cut.fillStyle='#376549';cut.fillRect(5,8,7,30);cut.fillRect(23,12,7,22);
  const piece={x:20,y:15,w:46,h:48,depth:70,image:silhouette};
  const scratch=createCanvas(1,1);
  function render(y,layers) {
    ctx.resetTransform();ctx.fillStyle='#675443';ctx.fillRect(0,0,120,100);
    ctx.setTransform(1.05,0,0,1.05,.36,.17);
    const actor={x:45,y,draw:brush=>{brush.fillStyle='#e74942';brush.fillRect(29,29,26,30);}};
    drawWoodlandActor(ctx,scratch,actor,layers);
    return Buffer.from(rgba(screen));
  }
  const plain=render(55,[]), back=render(55,[piece]), front=render(71,[piece]);
  assert.deepEqual(front,plain);
  const sample=(pixels,x,y)=>[...pixels.subarray((y*120+x)*4,(y*120+x)*4+3)];
  assert.notDeepEqual(sample(back,48,39),sample(plain,48,39));
  assert.deepEqual(sample(back,40,39),sample(plain,40,39)); // branch gap
  assert.deepEqual(sample(back,26,46),sample(plain,26,46)); // bare ground beside the actor
  for(let i=0;i<plain.length;i+=4)
    if(plain[i]===0x67 && plain[i+1]===0x54) assert.deepEqual(back.subarray(i,i+4),plain.subarray(i,i+4));
});

test('reviewed ground flowers, bough gaps, moss, slate and road shadows stay clear in the actual masks', async () => {
  const masks=await cutouts();
  const samples=[
    [307,456],[350,458],[357,454],[340,455],[310,448], // turf and low daisies under the blossom
    [845,295],[852,301],[856,312],[859,320], // sunlit grass inside the two violet oak limbs
    [887,433],[913,443],[756,469],[904,456], // berries and mineral surfaces around the roots
    [1161,501],[1128,505],[1192,506], // shaded road below the maple and fern
    [1286,711],[1294,715],[990,705],[965,706], // slate and dry ground beside the bank plants
    [521,258],[494,260],[1208,674],[1232,671],[1160,668]
  ];
  for (const [x,y] of samples) {
    const nearby = woodlandLayers.filter(p => x>p.x && y>p.y && x<p.x+p.w-2 && y<p.y+p.h-2);
    assert.ok(nearby.length,'sample must be inside a registered object rectangle');
    for (const p of nearby) {
      const ctx=createCanvas(3,3).getContext('2d');
      ctx.drawImage(masks[p.asset],p.x-x+1,p.y-y+1);
      const alpha=ctx.getImageData(0,0,3,3).data;
      for(let i=3;i<alpha.length;i+=4) assert.equal(alpha[i],0,p.asset+' bare ground at '+[x,y]);
    }
  }
});

test('oak fork and hut birches retain painted branches, clear windows and independent foot planes', async () => {
  const images = await cutouts();
  const names = ['oak-west-limb','oak-east-roots','split-oak','hut-birch-west','hut-birch-east'];
  const parts = names.map(name => {
    const part = woodlandLayers.find(p => p.asset === name);
    const native = createCanvas(part.w, part.h);
    native.getContext('2d').drawImage(images[name], 0, 0);
    return {...part, pixels: rgba(native)};
  });
  const alphaAt = (p, x, y) => {
    const u = x - p.x, v = y - p.y;
    return u >= 0 && u < p.w && v >= 0 && v < p.h ? p.pixels[(v*p.w+u)*4+3] : 0;
  };
  const [western, eastern, nearest, westBirch, eastBirch] = parts;
  for (const [p, x, y] of [
    [western,830,296], [western,844,310], [western,852,319], [nearest,855,327],
    [nearest,855,269], [nearest,862,282], [nearest,871,315], [eastern,892,420],
    [westBirch,508,114], [westBirch,526,121], [eastBirch,591,147], [eastBirch,622,110]
  ]) assert.ok(alphaAt(p,x,y) >= 200, p.asset+' bark or raised leaves at '+[x,y]);

  for (const [x,y] of [[845,295],[852,301],[856,312],[859,320],[542,112],[571,145]]) {
    assert.ok(parts.every(p => alphaAt(p,x,y) === 0), 'open window at '+[x,y]);
  }
  // The same twig can appear in overlapping image bounds, but its pixels
  // must be owned by exactly one foot plane during a pass between the roots.
  for (let y = 17; y < 486; y++) for (let x = 580; x < 1102; x++) {
    const count = Number(alphaAt(western,x,y)>0) + Number(alphaAt(eastern,x,y)>0) + Number(alphaAt(nearest,x,y)>0);
    assert.ok(count <= 1, 'duplicate oak cover at '+[x,y]);
  }
  assert.ok(western.depth < 434 && eastern.depth < 434 && nearest.depth > 434);
  assert.ok(westBirch.depth < 173 && eastBirch.depth > 173);
});

test('every painted foot position belongs to the same four-way component as the stable gate', () => {
  const {width,height} = maps.forest;
  const open=new Uint8Array(width*height);
  let total=0;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    if(free(x,y)){open[y*width+x]=1;total++;}
  }
  const queue=new Int32Array(total);
  const start=places.home.y*width+places.home.x;
  queue[0]=start;
  open[start]=0;
  let count=1;
  const neighbours=[1,-1,width,-width];
  for(let n=0;n<count;n++) for(const offset of neighbours) {
    const cell=queue[n]+offset;
    if(open[cell]) {
      open[cell]=0;
      queue[count++]=cell;
    }
  }
  assert.equal(count,total);
});

test('the painted flame shows through the oak fork and vanishes behind bark on foot and in the saddle', async () => {
  const {default:travel}=await import('../west-forest/woodland-travel.js');
  const atlas=await loadImage(new URL('../assets/hero-walk-cloth-v2.webp',root).pathname);
  const masks=await cutouts();
  const layers=woodlandLayers.map(p=>({...p,image:masks[p.asset]}));
  const screen=createCanvas(120,110),scratch=createCanvas(1,1),ctx=screen.getContext('2d');
  for(const mounted of [false,true]){
    for(const [tx,ty,clear] of [[852,301,true],[830,296,false]]){
      // A left-facing rider's seat shifts 3 px sideways and 24 px upwards.
      const feet={x:tx+11-(mounted?3:0),y:ty+44+(mounted?24:0),face:'left'};
      const pose=mounted?travel.riderPose(feet):feet;
      assert.deepEqual(travel.flame(feet,mounted),{x:tx,y:ty});
      const actor={...feet,draw:g=>{
        g.save();g.translate(pose.x,pose.y);g.scale(-1,1);
        g.drawImage(atlas,atlas.width/4,atlas.height/3,atlas.width/4,atlas.height/3,
          -24.8,-49.6,49.6,49.6);g.restore();
      }};
      function sample(pieces){
        ctx.resetTransform();ctx.clearRect(0,0,120,110);ctx.translate(60-tx,55-ty);
        drawWoodlandActor(ctx,scratch,actor,pieces);return [...ctx.getImageData(60,55,1,1).data];
      }
      const plain=sample([]),covered=sample(layers);
      assert.ok(plain[0]>210 && plain[1]>100 && plain[3]>190,'actual bright atlas pixel');
      if(clear)assert.deepEqual(covered,plain,'the flame stays intact through air');
      else assert.equal(covered[3],0,'solid wood hides the flame');
    }
  }
});
