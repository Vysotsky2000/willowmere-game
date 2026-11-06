/* Requires a local root server and Playwright Chromium. Never mutates a live profile. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/village-2d/?horrorQA=1&qa=1');
  await page.waitForFunction(()=>document.querySelector('#world').dataset.readyMs);
  await page.evaluate(()=>{WillowmereProfiles.create(1,'Horror QA','Rogue');WillowmereProfiles.activate(1);});
  await page.reload();await page.waitForFunction(()=>document.querySelector('#world').dataset.readyMs);
  fs.mkdirSync('/tmp/willowmere-qa',{recursive:true});
  for(const [event,position] of [['windows',[978,554]],['pilgrim',[787,544]]]){
   assert.equal(await page.evaluate(p=>__willowmereHorrorQA.moveTo(...p),position),true);
   await page.waitForTimeout(1500);
   assert.equal(await page.evaluate(id=>__willowmereHorrorQA.force(id,42),event),true);
   await page.waitForTimeout(1600);await page.screenshot({path:'/tmp/willowmere-qa/browser-'+event+'.png'});
   assert.equal(await page.evaluate(()=>__willowmereHorrorQA.status().director.event),event);
   await page.evaluate(()=>__willowmereHorrorQA.cancel());
  }
  await page.evaluate(()=>__willowmereHorrorQA.force('pilgrim',42));
  await page.locator('#character').click();await page.waitForTimeout(150);
  assert.equal(await page.evaluate(()=>__willowmereHorrorQA.status().director.event),null);
  assert.equal(await page.evaluate(()=>__willowmereHorrorQA.status().heroHeight),49.6);
  assert.deepEqual(errors,[]);console.log('PASS local portrait browser smoke (not actual Android)');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
