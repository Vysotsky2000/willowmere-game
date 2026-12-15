// Play the public entry on an isolated HTTP origin using two disposable
// browser profiles. Run with Playwright for Node and optional WM_CHROME,
// WM_SHOTS (output directory), WM_WIDTH (393 or 320).
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const KEY='math-quest-willowmere-v3',OTHER=KEY+'-slot-2';
const SEED={started:true,level:7,horrorQuiet:true,winCount:22,roamWins:18,
  hp:5,maxHp:8,xp:26,gold:31,silver:13,skills:{Swim:4},
  villagePosition:{x:1253,y:611,face:'up'},inventory:{riverPerch:true,riverClam:1},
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
function solve(text){
  if(text.startsWith('Chain on'))return text.includes('left')?'Right':'Left';
  if(text.includes('shadow'))return 'Still water';
  const [a,op,b,,c]=text.split(' ');
  assert(['×','+','−'].includes(op),text);
  return String((op==='×'?a*b:op==='+'?+a + +b:a-b)-Number(c||0));
}

async function play(browser,base,width,height){
  const full=width===393;
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,
    reducedMotion:full?'no-preference':'reduce'});
  const p=await context.newPage(),faults=[];
  p.setDefaultTimeout(26000);
  p.on('pageerror',err=>faults.push(err.stack));
  p.on('console',msg=>{if(msg.type()==='error'&&msg.text().includes('River chapter unavailable'))faults.push(msg.text());});
  p.on('response',res=>{if(res.status()>=400&&/\/(under-river|assets\/music)\//.test(res.url()))faults.push(res.url());});
  await p.addInitScript(({seed,key,other,sibling})=>{
    // The current village score is a blob assembled from recorded parts.
    // Observe real playback without assuming that its URL ends in .mp3.
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(...args){
      if(!window.WillowmereBattleMusic?.status().battle)window.riverTestTheme=this;
      return play.apply(this,args);
    };
    if(!sessionStorage.riverSeed){
      sessionStorage.riverSeed=1;
      localStorage.setItem('willowmere-selected-character-v1','1');
      localStorage.setItem(key,JSON.stringify(seed));localStorage.setItem(other,sibling);
    }
  },{seed:SEED,key:KEY,other:OTHER,sibling});
  const get=selector=>p.locator(selector);
  const text=selector=>get(selector).innerText();
  const button=label=>p.getByRole('button',{name:label,exact:true});
  const action=label=>get('#river-visit').getByRole('button',{name:label,exact:true});
  const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY);
  const music=id=>p.waitForFunction(track=>window.WillowmereBattleMusic?.status()?.battle===track,id,{timeout:5000});
  const journal=async()=> (await state()).story.riverBoy;
  const tap=label=>button(label).tap();
  const press=label=>action(label).tap();
  const site=id=>get('[data-site="'+id+'"]').tap();
  const room=(id,mode='walk')=>get('#river-visit[data-room="'+id+'"][data-mode="'+mode+'"]').waitFor();
  const ready=()=>get('#world[data-ready-ms]').waitFor({timeout:50000});
  const reload=async()=>{await p.reload({waitUntil:'domcontentloaded'});await ready();};
  const next=async n=>{for(let i=0;i<n;i++)await press('Next');};
  const talk=async(id,who=id)=>{await site(id);await room(who,'talk');};
  const go=async id=>{await site(id);await room(id);};
  async function snap(name,ms=130){
    await p.waitForTimeout(ms);
    if(shots)await p.screenshot({path:path.join(shots,width+'-'+name+'.png')});
    const problems=await p.evaluate(()=>{
      const host=document.querySelector('#river-visit');
      if(!host||!host.dataset.room)return [];
      const bad=[],buttons=[...host.querySelectorAll('button')].filter(b=>b.offsetWidth&&!b.disabled);
      for(const b of buttons){
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(r.width<43.9||r.height<43.9||r.left<-.6||r.top<-.6||r.right>innerWidth+.6||r.bottom>innerHeight+.6||
          !b.contains(document.elementFromPoint(x,y)))bad.push([b.innerText,b.outerHTML.slice(0,142),r.toJSON()]);
      }
      if(!host.querySelector('.ur-goal')?.innerText)bad.push('No objective');
      return bad;
    });
    assert.deepEqual(problems,[],name+' controls '+JSON.stringify(problems));
    console.log(width,name,await get('.ur-goal').first().textContent({timeout:100}).catch(()=>'village'));
  }
  async function answer(wrong=false){
    const eq=await text('.ur-eq'),value=solve(eq);
    const choices=await get('.ur-buttons button').allInnerTexts();
    assert(choices.includes(value),eq+' → '+value);
    assert.equal(await get('.ur-buttons .ur-main').count(),0,'No answer should appear selected');
    await press(wrong?choices.find(s=>s!==value):value);
  }
  async function defeat(){
    const beforeFight=await state();
    for(let i=0;i<(full?4:3);i++)await answer(true);
    await action('Try again').waitFor();
    assert.equal((await journal()).fight.guard,0);
    assert.equal((await state()).hp,beforeFight.hp);
    await press('Try again');assert.equal((await journal()).fight.guard,full?4:3);
  }
  async function win(name){
    await music(name==='13-rusk'?'rat':'memory-thief');
    await snap(name+'-strike');await answer();
    await snap(name+'-defend');await answer();
    if(full&&name==='13-rusk')await snap(name+'-dodge',135);
    const live=await journal(),eq=await text('.ur-eq');
    await reload();await room(live.room,'fight');
    assert.deepEqual(await journal(),live);
    assert.equal(await text('.ur-eq'),eq);
    await answer();
    if(name==='23-thief')await snap(name+'-shadow');
    await answer();await snap(name+'-last');await answer();
    await room(live.room);assert(!(await journal()).fight);
  }
  // Keep real outdoor battles enabled. A paused walk should remember which
  // of the three destinations the player actually asked for.
  async function road(target,caption){
    const deadline=Date.now()+120000;
    while(Date.now()<deadline){
      const resume=get('#resume-stable-road:visible');
      if(!await resume.isVisible()&&await button(target).isVisible()&&await get('#world[data-route="0"]').isVisible())return;
      if(await resume.isVisible()){
        assert.equal(await resume.innerText(),'Resume to '+caption);
        console.log(width,'Resume to '+caption);
        await resume.tap();
      }else if(p.url().includes('/combat/')){
        const end=get('[data-action="end-battle"]:visible'),train=get('[data-training-choice]:visible');
        if(await get('#memory-thief-scene:visible').count()){
          const next=get('.memory-scene-next:visible');
          if(await next.isVisible())await next.tap();
        }else if(await get('[data-con-continue]:visible').count())await get('[data-con-continue]:visible').tap();
        else if(await end.isVisible()){
          await end.tap();await p.waitForURL('**/village-2d/**');
        }else if(await train.count())await train.first().tap();
        else{
          const field=(await get('[data-shield-value]:enabled:visible').count())?'data-shield-value':
            (await get('[data-rat-value]:enabled:visible').count())?'data-rat-value':'data-combat-answer';
          const prompt=get(field==='data-shield-value'?'.legacy-shield-frame p:visible':'#combat-question .question:visible');
          if(await prompt.isVisible()&&await get('['+field+']:enabled:visible').count()){
            const eq=await prompt.innerText(),[a,b]=eq.match(/\d+/g).map(Number);
            const n=eq.includes('×')?eq.includes('? ×')||eq.includes('× ?')?b/a:a*b:
              eq.includes('÷')?a/b:eq.includes('+')?a+b:a-b;
            await get('['+field+'="'+n+'"]:enabled:visible').first().tap({timeout:2500});
            await p.waitForTimeout(520);
          }
        }
      }
      await p.waitForTimeout(210);
    }
    throw Error('Road did not reach '+target);
  }
  async function cottage(){
    await road('Garden Cottage','Garden Cottage');
    await get('#world[data-route="0"]').waitFor();
    const [x,y]=(await get('#world').getAttribute('data-hero')).split(',').map(Number);
    assert(Math.hypot(x-978,y-554)<39,'must walk to the real doorstep');
    await tap('Garden Cottage');await tap('Enter Toma’s home');await room('cottage');
  }
  async function surface(){
    await site('up');await room('ledge','exit');await press('Swim up');
    await get('#river-visit').waitFor({state:'detached'});
    assert.equal((await journal()).room,'bank');
  }
  try{
    await p.goto(base+'/village-2d/',{waitUntil:'domcontentloaded'});
    await ready();await get('#river-request').waitFor({state:'attached'});
    await get('#village-map').tap();
    const start=button('Save Toma from the rats');await start.scrollIntoViewIfNeeded();
    await snap('00-map');await start.tap();
    await road('Save Toma','Toma');
    await get('#world[data-route="0"]').waitFor();
    await snap('01-toma');
    await p.waitForFunction(()=>window.riverTestTheme?.readyState>=2&&!window.riverTestTheme.paused);
    await tap('Save Toma');await room('bank','talk');
    await snap('02-bank');
    await music('mystery');
    await p.waitForFunction(()=>window.riverTestTheme?.paused&&window.riverTestTheme.volume<.01);
    const mute=get('#river-visit #music-toggle');
    await p.waitForFunction(()=>window.WillowmereBattleMusic.status().unlocked);
    await mute.tap();await p.waitForFunction(()=>!window.WillowmereBattleMusic.status().enabled);
    await mute.tap();await p.waitForFunction(()=>window.WillowmereBattleMusic.status().unlocked);
    await press('Step back');assert.equal(await journal(),undefined);
    assert.equal(await get('.hud-view-controls #music-toggle').count(),1);
    await p.waitForFunction(()=>!window.riverTestTheme.paused&&window.riverTestTheme.volume>.2);
    await tap('Save Toma');await press('Drive off the rats');await music('rat');
    await snap('02-fight');await press('Retreat');assert(!(await journal()).fight);
    await press('Drive off the rats');
    const before=await state();
    for(let i=0;i<3;i++)await answer(true);
    assert.equal((await journal()).fight.guard,0);
    await snap('02-retry');await press('Try again');await answer();
    const mid=await journal();assert.equal(mid.fight.beat,1);
    await reload();await tap('Save Toma');await room('bank','fight');
    assert.deepEqual(await journal(),mid);
    await snap('02-guard');await answer();await snap('02-last');await answer();
    await room('bank','talk');assert.equal((await journal()).rescue,'safe');
    for(const k of ['hp','xp','silver','gold'])assert.equal((await state())[k],before[k]);
    await snap('03-saved',550);await next(1);await snap('03-boat');await next(5);
    await press(full?'I’ll find Ned':'Not now');
    await room('bank','run');await snap('03-run',full?1070:220);
    await room('bank','safe');await snap('03-door');
    if(full){
      await press('Walk to the red float');
    }else{
      assert.equal((await journal()).rescue,'safe');
      await press('Go to Garden Cottage');await cottage();
      await reload();await cottage();await talk('toma','cottage');
      await snap('03-again');await next(6);await press('I’ll find Ned');
    }
    assert.equal((await journal()).rescue,undefined);
    await road('Dive at red float','red float');await snap('04-float',540);
    if(full){
      await tap('Dive at red float');await button('Skip').waitFor();await p.keyboard.press('Escape');
      await button('Dive at red float').waitFor();assert(!(await journal()).rope);
    }
    await tap('Dive at red float');await tap('Skip');await room('throat','swim');
    await music('diving');await snap('05-dive');await answer(true);await press('Surface');
    assert(!(await journal()).rope);
    await tap('Dive at red float');await tap('Skip');await room('throat','swim');
    if(full){
      for(let i=0;i<8;i++)await answer(true);
      await press('Catch your breath');
    }
    for(let i=0;i<4;i++)await answer();
    await snap('06-arch',1250);await press('Climb out');await room('ledge');
    await snap('07-ledge');
    if(full){
      await p.goBack();await room('ledge','exit');await press('Stay');
      await p.keyboard.press('Escape');await room('ledge','exit');await press('Stay');
      assert.equal((await journal()).room,'ledge');
      await surface();await tap('Swim the rope');await tap('Skip');
      await press('Follow the rope');await room('ledge');
    }
    if(full){
      await p.route('**/under-river/art/market.svg',route=>route.abort('failed'),{times:1});
    }
    await get('.ur-buttons button').tap();
    if(full){
      await action('Try again').waitFor();
      assert.equal((await journal()).room,'market');
      await press('Try again');
    }
    await room('market');await music('mystery');await snap('08-market');
    await reload();await room('market');await snap('09-resumed');
    if(full){
      // Manual movement can interrupt an approach without talking to Rill.
      const stick=await get('#river-visit .wm-joystick').boundingBox();
      await site('rill');
      await p.mouse.move(stick.x+stick.width/2,stick.y+stick.height/2);
      await p.mouse.down();await p.mouse.move(stick.x+4,stick.y+stick.height/2,{steps:3});
      await p.waitForTimeout(270);await p.mouse.up();await p.waitForTimeout(900);
      assert.equal(await get('#river-visit').getAttribute('data-mode'),'walk');
      assert.equal((await journal()).crown,'none');
    }
    await talk('rill','market');await snap('10-rill');
    await next(3);await press('Not now');
    assert.equal((await journal()).crown,'declined');await site('court');
    await get('.ur-note').filter({hasText:'red flags'}).waitFor();
    assert.equal((await journal()).room,'market');
    if(full){
      await talk('mallow','market');await press('Help cook');await snap('11-cook');
      await press('Serve');assert(!(await journal()).fed);
      for(let i=0;i<5;i++)await press('+10');
      for(let i=0;i<6;i++)await press('+1');
      await press('Serve');assert((await journal()).fed);
      await get('.ur-back').tap();
    }
    await talk('rill','market');await next(3);await press('Take the bargain');
    await go('court');await snap('12-court');await talk('king','court');
    await press('Face Rusk');await press('Retreat');
    assert(!(await journal()).fight);assert.equal((await journal()).crown,'agreed');
    await go('market');await go('court');await talk('king','court');
    await press('Face Rusk');await defeat();await win('13-rusk');
    await go('market');await talk('rill','market');await press('Give Rill the crown');
    await snap('14-crown');await next(2);await get('.ur-back').tap();await go('cut');
    await snap('15-cut');await site('well');
    await get('.ur-note').filter({hasText:'First, help'}).waitFor();
    assert.equal((await journal()).room,'cut');
    if(full){
      await talk('fenn','cut');await next(1);await press('Take the bell');await press('High');await snap('16-bell');
      for(const note of ['Low','High','High','Low'])await press(note);
      assert((await journal()).called);await get('.ur-back').tap();
    }
    await go('nest');await snap('17-refuge');
    await talk('ned','nest');await snap('18-listen',555);
    await press('Listen to him');await snap('19-taps');await next(3);
    await press('Wait here');assert.equal((await journal()).boy,'waiting');
    assert.equal(await button('Walk home').count(),0);
    await reload();await room('nest');assert.match(await text('.ur-goal'),/help/);
    await talk('ned','nest');await next(3);await press('I’ll get it back');
    await talk('ned','nest');assert.equal(await button('Walk home').count(),0);
    await get('.ur-back').tap();await go('cut');await go('well');await snap('20-well');
    await site('pool');await room('well','pool');await music('puzzle');await snap('21-drips');
    await press('Bowl 1');assert(!(await journal()).cups);await press('Bowl 2');
    await reload();await room('well');assert.deepEqual((await journal()).cups,[1]);
    await site('pool');await press('Bowl 5');await room('well');await snap('22-binding');
    await site('thief');await room('well','fight');await press('Retreat');
    assert.equal((await journal()).boy,'promise');
    await site('thief');await room('well','fight');await defeat();await win('23-thief');
    await snap('24-memory');assert.equal((await journal()).boy,'thread');
    await go('cut');await go('nest');await talk('ned','nest');
    assert.equal(await button('Walk home').count(),0);
    await press('Give back the memory');await snap('25-restore',285);await snap('25-remember',880);
    await next(2);await press('Wait here');assert.equal((await journal()).boy,'awake');
    await talk('ned','nest');await next(2);await press('Walk home');
    await snap('26-walk');await go('cut');await snap('27-together');
    await reload();await room('cut');assert.equal((await journal()).boy,'walking');
    await go('market');await go('ledge');await snap('28-rope');await surface();
    await snap('29-homeward');
    assert.equal(await button('Talk to Toma').count(),0);
    await get('#village-map').tap();await snap('29-map');await get('[data-sheet-action="village-map-toma-home"]').tap();
    await road('Garden Cottage','Garden Cottage');await snap('29-door');await cottage();await snap('29-hearth');
    await talk('toma','cottage');await press('Tap the boat');await snap('30-first');
    await reload();await cottage();await talk('toma','cottage');await press('Tap again');await snap('31-answer');
    await press('Leave');await cottage();await talk('toma','cottage');assert.equal((await journal()).knocks,2);
    const prior=await state();
    if(full){
      await p.evaluate(key=>{
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,value){
          if(k===key&&JSON.parse(value).story?.riverBoy?.boy==='home'){
            Storage.prototype.setItem=original;throw new DOMException('Full','QuotaExceededError');
          }
          return original.call(this,k,value);
        };
      },KEY);
      await press('Tap once');await action('Try saving again').waitFor();
      assert.equal((await state()).xp,prior.xp);assert.equal((await journal()).boy,'inside');
      await press('Try saving again');
    }else await press('Tap once');
    await snap('32-embrace',820);await press('Listen');await snap('33-home');
    const paid=await state();
    assert.equal(paid.xp,prior.xp+8);assert.equal(paid.silver,prior.silver+3);
    assert.equal(paid.hp,prior.hp);assert.equal(paid.gold,prior.gold);
    assert.deepEqual(paid.inventory,prior.inventory);
    await press('Back to the village');await reload();await cottage();await talk('toma','cottage');
    await press('Listen');
    assert.deepEqual(await journal(),paid.story.riverBoy);
    assert.equal((await state()).xp,paid.xp);assert.equal((await state()).silver,paid.silver);
    await press('Visit the rats');await road('Swim the rope','red float');
    await tap('Swim the rope');await tap('Skip');await press('Follow the rope');await room('ledge');
    await go('market');await talk('rill','market');await press('Next');
    assert.match(await text('.ur-speech'),/bowl for Ned/);
    await snap('34-visit');await get('.ur-back').tap();await go('ledge');await surface();
    const s=await state();
    assert.equal(s.story.riverBoy.boy,'home');
    assert.deepEqual(s.story.eastHouses,SEED.story.eastHouses);
    assert.deepEqual(s.story.pipNight,SEED.story.pipNight);
    assert.equal(s.story.compassMemoryTaken,SEED.story.compassMemoryTaken);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),OTHER),sibling);
    assert.deepEqual(faults,[]);
    console.log('PASS',width,height,JSON.stringify(s.story.riverBoy));
  }catch(error){
    if(shots)await p.screenshot({path:path.join(shots,width+'-error.png')}).catch(()=>{});
    console.error(width,p.url(),faults,await journal().catch(()=>null),await text('body').then(s=>s.slice(-1100)).catch(()=>''));
    throw error;
  }finally{await context.close();}
}
async function main(){
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const host=server();
  await new Promise(ok=>host.listen(0,'127.0.0.1',ok));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.WM_CHROME||undefined});
    for(const [width,height] of [[393,852],[320,680]]){
      if(!process.env.WM_WIDTH||width===+process.env.WM_WIDTH)
        await play(browser,'http://127.0.0.1:'+host.address().port,width,height);
    }
  }finally{await browser?.close();host.close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
