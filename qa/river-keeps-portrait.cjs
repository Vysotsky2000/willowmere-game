// Play the local /village-2d/ entry with Android touch, never a live profile.
// Requires Playwright. Optional WM_CHROME, WM_SHOTS, WM_WIDTH, WM_ROUTE, WM_DEPTH.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const KEY='math-quest-willowmere-v3',OTHER=KEY+'-slot-2';
const SEED={started:true,level:7,horrorQuiet:true,winCount:22,roamWins:18,
  hp:5,maxHp:8,xp:26,gold:31,silver:13,skills:{Swim:4},
  villagePosition:{x:1047,y:594,face:'up'},inventory:{riverPerch:true,riverClam:1},
  story:{firstNightWarningSeen:true,healerRescued:true,gardenRootsComplete:true,
    tavernVisited:true,sluiceWardenDefeated:true,eastSunriseFreed:true,riverDiveLearned:true,compassMemoryTaken:true,
    eastHouses:{dog:'home',pipShadow:'won',pipGrateSeen:true,bread:'fed'},
    pipNight:{stage:'finished',hearth:{blanket:true}}}};
const sibling=JSON.stringify({started:true,level:2,story:{eastHouses:{dog:'crossing'}}});
const shots=process.env.WM_SHOTS;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css',
  '.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png',
  '.jpg':'image/jpeg','.mp3':'audio/mpeg','.ogg':'audio/ogg','.b64':'text/plain'};
function server(){
  return http.createServer((req,res)=>{
    const name=decodeURIComponent(req.url.split('?')[0]);
    const file=path.resolve(ROOT,'.'+name+(name.endsWith('/')?'index.html':''));
    if(!file.startsWith(ROOT+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file)){
      res.writeHead(404);res.end();return;
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]});
    fs.createReadStream(file).pipe(res);
  });
}

const paid={room:'bank',version:53,boy:'home',crown:'told',rope:true,knocks:2,called:true,cups:[1,3]};
const userAgent='Mozilla/5.0 (Linux; Android 13; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
async function play(browser,base,width,height,route){
  const rails=route==='rails',old=['pre','inside','lost'].includes(route);
  const depth=!!process.env.WM_DEPTH&&width===393&&rails;
  const context=await browser.newContext({viewport:{width,height},screen:{width,height},deviceScaleFactor:2,
    userAgent,isMobile:true,hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
  const p=await context.newPage(),prefix=width+'-'+route,faults=[];
  const seed=structuredClone(SEED);
  if(route!=='pre')seed.story.riverBoy={...paid,...(route==='inside'?{boy:'inside',knocks:1}:
    route==='lost'?{boy:'lost',room:'ledge'}:rails?{}:{crown:'declined'})};
  if(rails)seed.story.eastNera={met:true};
  p.setDefaultTimeout(12000);
  p.on('pageerror',err=>{faults.push(err.stack);console.error(err.stack);});
  p.on('response',res=>{if(res.status()>=400&&/\/(river-keeps|under-river|east-village\/art|assets\/music)\//.test(res.url()))faults.push(res.url());});
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('River chapter'))faults.push(m.text());});
  await p.addInitScript(({seed,key,other,sibling})=>{
    if(!sessionStorage.seeded){
      sessionStorage.seeded='1';localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem(key,JSON.stringify(seed));localStorage.setItem(other,sibling);
    }
    window.trustedTaps=0;window.badTouch=0;
    document.addEventListener('pointerdown',e=>{
      if(e.isTrusted&&e.pointerType==='touch')window.trustedTaps++;
      else window.badTouch++;
    },true);
  },{seed,key:KEY,other:OTHER,sibling});
  const get=selector=>p.locator(selector),host=get('#river-visit');
  const button=label=>p.getByRole('button',{name:label,exact:true});
  const action=label=>get('#river-visit .ur-buttons').getByRole('button',{name:label,exact:true});
  const text=selector=>get(selector).innerText();
  const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
  const journal=async()=> (await state()).story.riverKeeps;
  const tap=label=>button(label).tap(),press=label=>action(label).tap();
  const site=id=>get('[data-site="'+id+'"]').tap();
  const room=(id,mode='walk')=>get('#river-visit[data-room="'+id+'"][data-mode="'+mode+'"]').waitFor();
  const ready=async()=>{await get('#world[data-ready-ms]').waitFor({timeout:50000});await get('#river-request').waitFor({state:'attached'});};
  const next=async n=>{for(let i=0;i<n;i++)await press('Next');};
  const talk=async(id,who)=>{await site(id);await room(who,'talk');};
  const back=()=>get('#river-visit .ur-back').tap();
  const beat=id=>get('#river-visit[data-beat="'+id+'"]').waitFor();
  function retain(s){
    assert.deepEqual(s.story.riverBoy,seed.story.riverBoy);
    for(const k of ['hp','xp','gold','silver'])assert.equal(s[k],seed[k],k);
    for(const k of ['pipNight','eastHouses','eastNera','compassMemoryTaken'])assert.deepEqual(s.story[k],seed.story[k],k);
    for(const [key,value] of Object.entries(seed.inventory))assert.deepEqual(s.inventory[key],value,key);
  }
  let touches=0;
  async function audit(){
    const [trusted,bad,untouched]=await p.evaluate(k=>[window.trustedTaps,window.badTouch,localStorage.getItem(k)],OTHER);
    assert.equal(bad,0);assert(trusted>0);touches+=trusted;
    assert.equal(untouched,sibling);retain(await state());assert.deepEqual(faults,[]);
  }
  async function snap(name,ms=125){
    await p.waitForTimeout(ms);
    if(shots)await p.screenshot({path:path.join(shots,prefix+'-'+name+'.png'),scale:'css'});
    const problems=await p.evaluate(()=>{
      const host=document.querySelector('#river-visit');
      if(!host||!host.dataset.room)return [];
      const bad=[];
      for(const b of host.querySelectorAll('button')){
        if(!b.offsetWidth||b.disabled)continue;
        if(host.querySelector('.ur-load:not(:empty)')&&!b.closest('.ur-load'))continue;
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(r.width<43.9||r.height<43.9||r.left<-.6||r.top<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6||
          !b.contains(document.elementFromPoint(x,y)))bad.push([b.dataset.site,b.innerText,r.toJSON()]);
      }
      if(!host.querySelector('.ur-goal').innerText)bad.push('Empty objective');
      const bubble=host.querySelector('.ur-speech:not([hidden])');
      if(bubble){
        const stage=host.querySelector('.ur-stage').getBoundingClientRect(),r=bubble.getBoundingClientRect();
        if(r.x<stage.x||r.y<stage.y||r.right>stage.right||r.bottom>stage.bottom)bad.push(['speech',r.toJSON()]);
        if(host.querySelector('.ur-goal').innerText==='Now it answers once.'&&bubble.hasAttribute('data-below'))
          bad.push('Bubble covers the moving shadow');
      }
      return bad;
    });
    assert.deepEqual(problems,[],name+' control bounds '+JSON.stringify(problems));
    console.log(prefix,name,await get('.ur-goal').first().textContent({timeout:130}).catch(()=>'village'));
  }
  async function canvas(x,y){
    const r=await get('#river-visit canvas').boundingBox();
    await p.touchscreen.tap(r.x+x*r.width/1024,r.y+y*r.height/1536);
  }
  async function inspect(id,steps){
    if(!depth)return;
    for(const [label,x,y,ms] of steps){
      await canvas(x,y);
      if(label.endsWith('cross')){
        for(let i=0;i<3;i++)await snap('depth-'+label+i,105);
      }
      await snap('depth-'+label,ms);
      assert.equal(await host.getAttribute('data-mode'),'walk');
      assert.doesNotMatch(await text('.ur-note'),/Try the open path/);
      assert.equal(await host.getAttribute('data-room'),id);
    }
  }
  async function mute(){
    const toggle=get('#river-visit #music-toggle');
    if((await toggle.getAttribute('aria-pressed'))==='true')await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    await p.waitForFunction(()=>!window.WillowmereBattleMusic.status().enabled);
  }
  async function drag(dx,dy,ms){
    const stick=get('#river-visit .wm-joystick');
    const b=await stick.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
    const session=await context.newCDPSession(p);
    for(const [type,touchPoints] of [['touchStart',[{x,y}]],['touchMove',[{x:x+dx,y:y+dy}]],['touchEnd',[]]]){
      await session.send('Input.dispatchTouchEvent',{type,touchPoints});
      if(type==='touchMove'){assert.match(await stick.getAttribute('class'),/dragging/);await p.waitForTimeout(ms);}
    }
    await session.detach();
  }
  async function home(first=false){
    await ready();assert.equal(await host.count(),0,'loading the village must not teleport to a chapter');
    if(width===320&&!old){
      const sounds=get('#ambient-toggle');
      if(first&&await sounds.getAttribute('aria-pressed')==='true')await sounds.tap();
      assert.equal(await sounds.getAttribute('aria-pressed'),'false');
    }
    await get('#village-map').tap();
    const map=get('[data-sheet-action="village-map-toma-home"]');
    if(route==='pre'){
      await button('Save Toma from the rats').waitFor();assert.equal(await map.count(),0);
      await snap('old-map');return;
    }
    await map.scrollIntoViewIfNeeded();
    if(first)await snap('00-map');
    if(!old)assert.equal(await map.innerText(),first?'Visit Toma and Ned':'Return to Garden Cottage');
    await map.tap();
    await p.waitForFunction(()=>{
      const world=document.querySelector('#world[data-route="0"]');
      if(!world)return false;
      const [x,y]=world.dataset.hero.split(',').map(Number);
      return Math.hypot(x-978,y-554)<39;
    });
    await button('Garden Cottage').waitFor();
    const [x,y]=(await get('#world').getAttribute('data-hero')).split(',').map(Number);
    assert(Math.hypot(x-978,y-554)<39,'must walk to the doorstep');
    if(first)await snap('01-door');
    await tap('Garden Cottage');await tap('Enter Toma’s home');await room('cottage');
  }
  async function reload(id,title,mode='walk'){
    await audit();
    const before=await journal();
    await p.reload({waitUntil:'domcontentloaded'});await home();assert.deepEqual(await journal(),before);
    await snap('resume-'+id+'-'+mode);
    await press('Resume · '+title);await room(id,mode);assert.deepEqual(await journal(),before);
  }
  async function solve(miss=false){
    const line=await text('.ur-eq'),[a,op,b]=line.split(' ');
    const answer=line.includes('swings')?(line.includes('left')?'Right':'Left'):
      String(op==='×'?a*b:op==='+'?+a + +b:a-b);
    const options=await get('.ur-buttons button').allInnerTexts();
    assert(options.includes(answer),line);assert.equal(await get('.ur-buttons .ur-main').count(),0);
    await press(miss?options.find(n=>n!==answer):answer);
  }
  try{
    await p.goto(base+'/village-2d/',{waitUntil:'domcontentloaded'});
    await home(true);
    if(old){
      if(route!=='pre'){
        await talk('toma','cottage');await snap('old-save');
        assert.match(await text('.ur-speech'),route==='inside'?/One more/:/boots are dry/);
      }
      assert.equal(await journal(),undefined);
      await audit();console.log('PASS old',prefix,touches);return;
    }
    await snap('02-cottage');await drag(22,-12,130);
    await inspect('cottage',[
      ['table-front',690,1136,760],['table-right',929,992,880],['table-top',925,786,770],
      ['table-cross',588,820,760],['table-left',434,922,690],['toma-right',378,820,480],
      ['toma-cross',118,787,700],['toma-left',122,909,480],['toma-front',245,997,560]
    ]);
    if(width===320&&!rails){
      await talk('table','cottage');assert.equal(await journal(),undefined);
      await press('Talk to Toma');await room('cottage','talk');
      await back();await room('cottage');
    }
    await talk('toma','cottage');await snap('03-toma');
    await press('Listen');await snap('04-toma');await press('Look at the bowls');await room('cottage','talk');
    const failOnce=width===393&&rails,prior=await journal();
    if(failOnce)await p.evaluate(key=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key&&JSON.parse(v).story.riverKeeps?.note){
          Storage.prototype.setItem=set;
          throw new DOMException('Synthetic quota failure','QuotaExceededError');
        }
        return set.call(this,k,v);
      };
    },KEY);
    await press('Unfold it');
    if(failOnce){
      const retry=host.getByRole('button',{name:'Try saving again'});
      await retry.waitFor();await snap('04-quota');assert.deepEqual(await journal(),prior);
      await retry.tap();
    }
    await room('cottage','letter');await snap('05-note');
    assert.equal((await journal()).version,prior.version+1);
    assert.equal(await text('.rk-letter'),'The girl with the black hair said to come when I heard three knocks. I heard them tonight. Please don’t follow me.');
    await press('Show Toma');await room('cottage','talk');
    await press(rails?'He chose to go':'Ask about Moss');await next(5);
    await press('What did you say?');await next(2);await press('Take the lamp');
    await press('Walk to Willow Bend');await room('bank');await snap('06-bank');
    await inspect('bank',[
      ['net-left',621,1142,1140],['net-behind',607,1081,480],
      ['net-right',818,1141,860],['net-front',756,1201,870],['ferry-front',325,916,1700],
      ['ferry-left',212,862,690],['ferry-cross',450,762,690]
    ]);
    await canvas(340,1159);await room('bank','talk');await snap('07-prints');await press('Next');
    const first=rails?'ferry':'net',other=rails?'net':'ferry';
    await press(rails?'Ask the ferryman':'Ask the net mender');
    for(const id of [first,other]){
      await room('bank','talk');await snap('08-'+id);await next(id==='ferry'?2:1);
      await press(id==='ferry'?'Did you help?':'Whose blood?');await press('Next');
      await press(id===first?'And Moss?':'Both could be true');
      if(id===first)await press('Ask the other');else await press('Look around');
    }
    assert.equal((await journal()).first,first);
    await press('Show names');await snap('09-names');await press('Hide names');
    await talk(rails?'knot':'mesh','bank');await snap('10-thread');await press('Look around');
    await talk('reeds','bank');await press('Next');await press('Look around');
    await talk('arch','bank');await snap('11-drain');await press('Wade inside');await room('sluice');
    if(width===320)await mute();
    await snap('12-sluice');await talk('ned','sluice');await press('Look closer');await snap('13-hush');
    if(rails){
      await reload('sluice','Flooded Sluice');
      await talk('ned','sluice');
    }
    await press('Keep still');await beat('knocks');await snap('14-knocks',1000);
    await room('sluice','hold');await snap('15-hand');
    await press('Watch him');await beat('pull');await snap('16-stairs',1280);
    await beat('drip');await snap('17-learn',1350);await room('sluice');
    if(depth){await press('Show names');await snap('17-names');await press('Hide names');}
    if(rails){
      await site('door');await room('sluice','bite');await snap('18-bite');await press('Try again');
      await press('Soft steps');await site('door');await snap('19-cross',930);
    }else{
      await site('pebbles');await press('Take a pebble');await room('sluice','throw');
      await canvas(131,784);await beat('throw');await snap('18-throw',625);
      await room('sluice');await site('door');await snap('19-cross',755);
    }
    await press('Go through');await room('mine');await snap('20-mine');
    assert.equal((await journal()).crossed,rails?'soft':'stone');
    await inspect('mine',[
      ['stone-front',473,723,1760],['stone-left',343,557,990],
      ['stone-cross',674,540,660],['stone-right',688,684,615],['rill-front',266,761,1290]
    ]);
    if(rails){
      await talk('rill','mine');await snap('21-rill');
      await press(width===393?'Keep his secret':'Why hide?');await next(2);await press('Step back');
      await talk('beast','mine');await press('Face the stoneback');await room('mine','fight');
      await snap('22-cart');
      for(let i=0;i<3;i++)await solve(true);
      await snap('23-defeat');assert.equal((await journal()).fight.guard,0);await press('Try again');
      await solve();await back();await room('mine');assert.equal((await journal()).fight,undefined);
      await talk('beast','mine');await press('Face the stoneback');await solve();
      const before=await text('.ur-eq');
      await reload('mine','Drowned Mine','fight');
      assert.equal(await text('.ur-eq'),before);
      await snap('24-chain');await solve();await snap('25-load');await solve();
      await snap('26-dodge');await solve();await snap('27-weight');await solve();
      await beat('ram');await snap('28-ram',485);await room('mine');
      if(depth){
        await site('back');await press('Back to Flooded Sluice');await room('sluice');
        await press('Show names');await snap('28-dry');await press('Hide names');
        await talk('gate','sluice');await press('Step back');await talk('steps','sluice');await press('Step back');
        await talk('door','sluice');await press('Go through');await room('mine');
        assert.equal((await journal()).route,'rails');
      }
      await site('rails');await press('Follow the rails');
    }else{
      assert.equal(await get('[data-site="rill"]').count(),0);
      await talk('wheel','mine');await snap('21-wheel');await press('Step back');
      await talk('cart','mine');await snap('22-pin');await press('Take the pin');
      await talk('wheel','mine');await snap('23-oil');await press('Use the lamp oil');
      await solve(true);await snap('24-lift');await solve();await back();
      await reload('mine','Drowned Mine');
      await site('wheel');await room('mine','lift');await snap('25-links');
      await solve();await beat('hoist');await snap('26-lift-car',970);await room('mine');
      await site('wheel');await snap('27-ride',420);await press('Ride the lift');
    }
    await room('gallery');assert.equal((await journal()).route,route);
    await snap('29-gallery');
    await inspect('gallery',[
      ['friends-front',428,914,1360],['friends-left',280,724,1020],
      ['friends-cross',581,709,600],['moss-cross',850,722,685],['moss-right',841,878,585],
      ['friends-before',561,896,820]
    ]);
    await site('group');await room('gallery','question');await snap('30-question');
    const i=rails?(width===393?0:1):2;
    await press(['Who did you hear?','Why open the gate?','Why did you go?'][i]);
    assert.equal((await journal()).asked,i);
    await snap('31-answer');
    if(!rails)await reload('gallery','Winch Gallery','talk');
    await next(i===0?2:1);await press('Listen');await beat('fear');await snap('32-fear',290);
    await room('gallery','talk');await snap('33-song');await press('Look at Ned');await snap('34-girl');
    assert.equal(await text('.ur-speech span'),'Your father doesn’t know that song.');
    assert.equal(await get('.ur-speech b').textContent(),rails?'Nera':'The girl');
    await press('Moss!');await beat('chase');await snap('35-moss',435);await snap('36-run',1180);
    await room('gallery');await snap('37-after');await talk('dust','gallery');await press('Step back');
    await talk('tunnel','gallery');await press('Follow the prints');await room('echo','talk');
    await mute();
    console.log(prefix,'MUTED',await p.evaluate(()=>({
      music:WillowmereBattleMusic.status().enabled,
      ambient:document.querySelector('#ambient-toggle').getAttribute('aria-pressed'),
      reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
    })));
    await snap('38-voice');await press('Listen closely');await snap('39-pools');
    await talk('ring','echo');await press('Tap twice');await beat('reply');await snap('40-taps',1620);
    await room('echo','talk');await snap('41-wrong-count');await press('Check the water');
    let falseSide='';
    for(const side of ['left','right']){
      await talk(side,'echo');const words=await text('.ur-speech span');
      if(/Not one ripple/.test(words))falseSide=side;else assert.match(words,/Rings spreading out/);
      await snap('42-'+side);await press('Step back');
    }
    assert(falseSide);
    const real=falseSide==='left'?'right':'left';
    await site(falseSide+'Door');await press('Follow the voice');await beat('snare');await snap('43-trap',285);
    await room('echo','caught');await press('Try again');
    await site(real+'Door');await press('Trust the tracks');await beat('steal');await snap('44-mimic',574);
    await room('echo','talk');await snap('45-learned');await press('Look at its feet');await next(2);
    await press('Draw it away');
    if(!rails){
      await reload('echo','Echo Pools');
      assert.equal((await journal()).voice,falseSide);
      await talk('mica','echo');await snap('46-shard');await press('Take the shard');
    }
    await talk(falseSide,'echo');
    await press(rails?'Hold out the lamp':'Reflect the light');
    await room('echo','aim');await snap('46-aim');
    const aim=side=>canvas(side==='left'?119:912,699);
    if(width===393){
      await aim(real);await beat('shatter');await snap('46-shatter',633);
      await room('echo','caught');await press('Try again');await room('echo','aim');
      assert.equal((await journal()).lured,undefined);
    }
    await aim(falseSide);
    await beat('lure');await snap('47-lure',648);await room('echo');
    await talk(real+'Door','echo');await press('Slip past');await room('city');
    await snap('48-city');await site('edge');await room('city','edge');await snap('49-ledge');
    await press('Look down');await beat('street');await snap('50-lantern',525);
    await snap('51-windows',1800);await snap('52-bridge',1510);await snap('53-turn',1250);
    await room('city');await snap('54-overlook');assert.equal((await journal()).done,true);
    const done=await journal();await reload('city','Buried City');await snap('55-return');
    assert.deepEqual(await journal(),done);await back();await host.waitFor({state:'detached'});
    await audit();
    console.log('PASS',prefix,width,height,touches,'trusted touches',JSON.stringify(await journal()));
  }catch(error){
    if(shots)await p.screenshot({path:path.join(shots,prefix+'-error.png'),scale:'css'}).catch(()=>{});
    console.error(prefix,p.url(),faults,await journal().catch(()=>null),await text('body').then(s=>s.slice(-820)).catch(()=>''));
    throw error;
  }finally{await context.close();}
}
async function main(){
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const app=server();
  await new Promise(ok=>app.listen(0,'127.0.0.1',ok));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.WM_CHROME||undefined});
    console.log('Chromium',browser.version());
    for(const [width,height] of [[393,852],[320,680]]){
      if(process.env.WM_WIDTH&&width!==+process.env.WM_WIDTH)continue;
      for(const route of ['pre','inside','lost','rails','side']){
        if(process.env.WM_ROUTE&&route!==process.env.WM_ROUTE)continue;
        await play(browser,'http://127.0.0.1:'+app.address().port,width,height,route);
      }
    }
  }finally{await browser?.close();app.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
