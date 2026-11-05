

(function () {
"use strict";
var M=window.MQ={};
M.KEY="math-quest-willowmere-v3";
M.$=function(id){return document.getElementById(id);};
M.dice=function(n){return Math.floor(Math.random()*n)+1;};
M.wait=function(ms){return new Promise(function(done){setTimeout(done,ms);});};
M.esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
M.WEAPONS=[
{name:"Wooden sword",damage:1,cost:0,icon:"🪵"},
{name:"Stone sword",damage:2,cost:100,icon:"🪨"},
{name:"Iron sword",damage:3,cost:240,icon:"⚔️"},
{name:"Steel sword",damage:4,cost:420,icon:"🗡️"},
{name:"Knight's sword",damage:6,cost:700,icon:"⚔️"},
{name:"Runeblade",damage:8,cost:1100,icon:"✨"}];
M.ARMOR=[{name:"Travel clothes",guard:0,cost:0},{name:"Leather armor",guard:1,cost:80},{name:"Mail armor",guard:2,cost:200}];
M.CLASSES={
Fighter:{icon:"⚔️",hitDie:10,baseHp:20,stats:{STR:14,DEX:12,CON:14,INT:10,WIS:10,CHA:10},skills:{Climb:2,Swim:1,Ride:1,"Open Lock":0,Spot:1},description:"Tough, reliable with swords, and strong at climbing."},
Rogue:{icon:"🗝️",hitDie:6,baseHp:16,stats:{STR:11,DEX:15,CON:12,INT:13,WIS:11,CHA:12},skills:{Climb:1,Swim:1,Ride:1,"Open Lock":3,Spot:2},description:"Excellent with locks and discoveries, but less tough."},
Ranger:{icon:"🏹",hitDie:8,baseHp:18,stats:{STR:13,DEX:14,CON:12,INT:11,WIS:13,CHA:10},skills:{Climb:2,Swim:2,Ride:2,"Open Lock":0,Spot:3},description:"A wilderness expert with keen eyes and riding skills."},
Cleric:{icon:"☀️",hitDie:8,baseHp:20,stats:{STR:12,DEX:10,CON:13,INT:10,WIS:15,CHA:12},skills:{Climb:1,Swim:1,Ride:0,"Open Lock":0,Spot:2},description:"Resilient and perceptive; regains some health after victories."}
};
M.SKILL_ABILITY={Climb:"STR",Swim:"STR",Ride:"DEX","Open Lock":"DEX",Spot:"WIS"};
M.newSave=function(){return {started:false,className:"Fighter",level:1,xp:0,hp:4,maxHp:4,gold:12,weapon:0,armor:0,roamWins:0,streetWins:0,questWins:0,questStage:0,activeJob:null,jobProgress:0,steps:0,worldX:1082,worldY:714,stats:Object.assign({},M.CLASSES.Fighter.stats),skills:Object.assign({},M.CLASSES.Fighter.skills),feats:[],quest:"locked",completed:{},answeredSkills:{},winCount:0,lossCount:0};};
M.load=function(){
try{var data=JSON.parse(localStorage.getItem(M.KEY));if(!data||typeof data!=="object")return M.newSave();
var s=Object.assign(M.newSave(),data);
if(!M.CLASSES[s.className]||!s.stats||!s.skills||!Array.isArray(s.feats))return M.newSave();
function integer(value,fallback,min,max){return Number.isFinite(Number(value))?Math.max(min,Math.min(max,Math.floor(Number(value)))):fallback;}
s.weapon=integer(s.weapon,0,0,M.WEAPONS.length-1);s.armor=integer(s.armor,0,0,2);
s.level=integer(s.level,1,1,1000);s.maxHp=integer(s.maxHp,4,1,4000);s.hp=integer(s.hp,1,1,s.maxHp);
["xp","gold","roamWins","winCount","lossCount","steps"].forEach(function(k){s[k]=integer(s[k],0,0,100000000);});
s.streetWins=integer(data.streetWins,s.roamWins,0,100000000);s.questWins=integer(data.questWins,0,0,100000000);
s.questStage=integer(s.questStage,0,0,3);s.jobProgress=integer(s.jobProgress,0,0,2);
if(![0,1,2].includes(s.activeJob))s.activeJob=null;
s.stats=Object.assign({},M.CLASSES[s.className].stats,s.stats);s.skills=Object.assign({},M.CLASSES[s.className].skills,s.skills);
Object.keys(M.CLASSES[s.className].stats).forEach(function(k){s.stats[k]=integer(s.stats[k],10,1,99);});
Object.keys(M.SKILL_ABILITY||M.CLASSES[s.className].skills).forEach(function(k){s.skills[k]=integer(s.skills[k],0,0,1000);});
s.feats=Array.from(new Set(s.feats.filter(function(f){return f==="combo"||f==="combo2";})));
s.completed=s.completed||{};s.answeredSkills=s.answeredSkills||{};return s;}catch(e){return M.newSave();}
};
M.s=M.load();
M.save=function(){try{localStorage.setItem(M.KEY,JSON.stringify(M.s));}catch(e){}};
M.xpTarget=function(){return 70+M.s.level*30;};
M.mod=function(stat){return Math.floor((M.s.stats[stat]-10)/2);};
M.signed=function(n){return (n>=0?"+":"")+n;};
M.skillBonus=function(skill){return Number(M.s.skills[skill]||0)+M.mod(M.SKILL_ABILITY[skill]);};
M.frac=function(n){
if(n<=0)return "0 hearts";
var a=Math.floor(n/4),b=["","¼","½","¾"][n%4];
return (a?(a+(b?" "+b:"")):b)+" "+(n<=4?"heart":"hearts");
};
M.hearts=function(hp,max){
var html="",amount=Math.ceil(max/4);
for(var i=0;i<Math.min(14,amount);i++){
var part=Math.max(0,Math.min(4,hp-i*4));
html+='<span class="heart" style="--p:'+(part*25)+'%" aria-hidden="true">♥</span>';
}
if(amount>14)html+='<small>+'+(amount-14)+'</small>';
return html;
};
M.hud=function(){
var s=M.s;
M.$("hud-class").textContent=s.className+" · Level "+s.level;
M.$("hp-label").textContent=s.hp+"/"+s.maxHp+" HP";
M.$("hud-hearts").innerHTML=M.hearts(s.hp,s.maxHp);
M.$("hud-gold").textContent=s.gold+" ◈";
M.$("hud-xp").textContent=s.xp+" / "+M.xpTarget()+" XP";
M.$("xp-fill").style.width=Math.min(100,100*s.xp/M.xpTarget())+"%";
var msgs={locked:"Explore freely. Walk with a tap or the arrow keys; easy monsters appear along the roads.",none:"Mara at the Old Stag has something to tell you.",search:"Find the alchemist for a scent-tracking tincture.",tonic:"Search the wilderness for the innkeeper's cat.",found:"Return Bramble to the Old Stag.",done:"Keep exploring Willowmere and improving your skills."};
if(s.activeJob!==null)msgs.locked="Notice-board task: "+["Pests in the Orchard","Rats on the Road","Bridge Trouble"][s.activeJob]+", defeated "+s.jobProgress+"/2.";
else if(s.roamWins>=5&&s.questStage<3)msgs.locked="The notice board has work available, or keep wandering freely.";
else if(s.quest==="locked")msgs.locked="Explore freely · "+s.roamWins+" wandering victories. No quest is required.";
M.$("help-line").textContent=msgs[s.quest]||msgs.none;
M.$("map-quest").textContent=msgs[s.quest]||msgs.none;
};
M._typeTimer=null;M._toastTimer=null;M.levelling=false;M.pendingQuiz=null;
M.dismissToast=function(){var e=M.$("toast");clearTimeout(M._toastTimer);e.classList.add("hidden");};
M.toast=function(msg,duration){
var e=M.$("toast");e.textContent=msg;e.classList.remove("hidden");
clearTimeout(M._toastTimer);M._toastTimer=setTimeout(function(){e.classList.add("hidden");},duration===undefined?1100:duration);
};
M.close=function(){clearInterval(M._typeTimer);M.$("overlay").classList.add("hidden");M.$("dialog").innerHTML="";};
M.open=function(content,closable){
clearInterval(M._typeTimer);M.$("overlay").classList.remove("hidden");
M.$("dialog").innerHTML=(closable===false?"":'<button class="close-x" data-action="close" aria-label="Close">×</button>')+content;
};
M.options=function(arr){
return '<div class="options voice-options">'+arr.map(function(a){
return '<button class="'+(a.muted?"muted":"option")+'" data-action="'+M.esc(a.action)+'"'+(a.value?' data-value="'+M.esc(a.value)+'"':'')+'>'+M.esc(a.text)+'</button>';
}).join("")+'</div>';
};
M.speak=function(name,emoji,line,buttons,thought,picture){
var html='<div class="npc-row"><div class="portrait">'+emoji+'</div><div class="speech"><div class="speaker">'+M.esc(name)+'</div><div id="speech-line"></div></div></div>';
if(thought)html+='<div class="thought"><span class="icon">'+thought.icon+'</span><span>'+M.esc(thought.text)+'</span></div>';
if(picture)html+='<div class="npc-picture"><div class="pic">'+picture.icon+'</div><div><b>'+M.esc(picture.title)+'</b><p>'+M.esc(picture.text)+'</p></div></div>';
html+='<div id="speech-options" class="hidden">'+M.options(buttons)+'</div>';
M.open(html,false);
var n=0,el=M.$("speech-line"),opts=M.$("speech-options");
function finish(){clearInterval(M._typeTimer);el.textContent=line;opts.classList.remove("hidden");}
M._typeTimer=setInterval(function(){n=Math.min(line.length,n+2);el.textContent=line.slice(0,n);if(n===line.length)finish();},28);
el.addEventListener("click",finish);
};
M.shuffled=function(a){var b=a.slice();for(var i=b.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),tmp=b[i];b[i]=b[j];b[j]=tmp;}return b;};
M.numberChoices=function(correct){
var vals=[correct],offsets=M.shuffled([-9,-7,-6,-5,-4,-3,-2,2,3,4,5,6,7,9]);
offsets.forEach(function(d){if(vals.length<3&&correct+d>=0&&!vals.includes(correct+d))vals.push(correct+d);});
return M.shuffled(vals);
};
M.answerButtons=function(correct,attr){
return '<div class="number-picks">'+M.numberChoices(correct).map(function(n){return '<button '+attr+'="'+n+'">'+n+'</button>';}).join("")+'</div>';
};
M.gainXP=function(amount){M.s.xp+=amount;M.save();M.hud();};
M.intro=function(){
var html='<div class="intro"><div class="mark">🏰</div><span class="badge">CHAPTER ONE</span><h2>The Village of Willowmere</h2><p>Begin with one heart, a wooden sword, and an open village. Wander freely, encounter easy creatures, collect coins and grow stronger. Optional notices are available whenever you feel ready.</p></div>';
Object.keys(M.CLASSES).forEach(function(name){var c=M.CLASSES[name];html+='<div class="feature"><div class="row"><strong>'+c.icon+' '+name+'</strong><button class="primary" data-action="class" data-value="'+name+'">Choose</button></div><small>'+c.description+'</small></div>';});
M.open(html,false);
};
M.selectClass=function(name){
if(!M.CLASSES[name])return;
var c=M.CLASSES[name];M.s=M.newSave();M.s.started=true;M.s.className=name;
M.s.maxHp=4;M.s.hp=4;M.s.stats=Object.assign({},c.stats);M.s.skills=Object.assign({},c.skills);
M.save();M.close();M.hud();M.toast("Wander freely. Tap a road to walk!");
if(M.explore)M.explore.resume();
};
M.weaponUnlocked=function(n){return n<=M.s.weapon||n===0||(M.s.streetWins>=10||M.s.questWins>=3);};
M.smith=function(){
var s=M.s,html='<span class="badge">WILLOWMERE SWORDSMITH</span><h2>Brother Alden’s Forge</h2><p>"A sharp blade helps, but knowing when you are outmatched is just as important."</p><p><b>Coins: '+s.gold+' ◈</b> · '+M.esc(M.WEAPONS[s.weapon].name)+'</p>';
html+='<p><small>Stone sword: 100 coins. Earn the smith’s trust with 10 street victories ('+s.streetWins+'/10) or 3 quest victories ('+s.questWins+'/3). Later blades also require this milestone.</small></p>';
M.WEAPONS.forEach(function(w,i){
html+='<div class="weapon-row"><div class="weapon-icon">'+w.icon+'</div><div><b>'+M.esc(w.name)+'</b><p>'+M.frac(w.damage)+' damage per strike</p></div>'+
(i<=s.weapon?'<span class="badge">'+(i===s.weapon?"Equipped":"Owned")+'</span>':'<button class="muted" data-action="buy" data-value="'+i+'" '+(s.gold<w.cost||!M.weaponUnlocked(i)?"disabled":"")+'>'+w.cost+' ◈</button>')+'</div>';
});
html+='<h3>Armor</h3>';
M.ARMOR.forEach(function(a,i){html+='<div class="weapon-row"><div><b>'+a.name+'</b><p>Reduces incoming damage by '+M.frac(a.guard)+'; minimum ¼ heart.</p></div>'+(i<=s.armor?'<span class="badge">'+(i===s.armor?'Equipped':'Owned')+'</span>':'<button data-action="buy-armor" data-value="'+i+'" '+(s.gold<a.cost?'disabled':'')+'>'+a.cost+' ◈</button>')+'</div>';});
html+='<p><small>Heavier weapons can break through armor that blocks a wooden sword.</small></p>';
M.open(html,true);
};
M.buy=function(i){
var n=Number(i),w=M.WEAPONS[n];if(!w||n<=M.s.weapon)return;
if(!M.weaponUnlocked(n)){M.toast("Earn 10 street victories or 3 quest victories first.");return;}
if(M.s.gold<w.cost){M.toast("Not enough gold.");return;}
M.s.gold-=w.cost;M.s.weapon=n;M.save();M.hud();M.smith();M.toast("Equipped "+w.name);
};
M.buyArmor=function(value){var i=Number(value),a=M.ARMOR[i];if(!a||i<=M.s.armor||M.s.gold<a.cost)return;M.s.gold-=a.cost;M.s.armor=i;M.save();M.hud();M.smith();M.toast('Equipped '+a.name);};
M.rest=function(){
if(M.s.hp>=M.s.maxHp){M.toast("Already at full health.");M.close();return;}
var cost=Math.min(M.s.gold,2);M.s.gold-=cost;M.s.hp=M.s.maxHp;M.save();M.hud();M.close();M.toast("Health restored. −"+cost+" gold.");
};
M.sheet=function(){
var s=M.s,c=M.CLASSES[s.className];
var html='<span class="badge">D&D 3.5-INSPIRED CHARACTER</span><h2>'+c.icon+' '+s.className+' · Level '+s.level+'</h2><p><b>HP:</b> '+s.hp+'/'+s.maxHp+' quarter-heart units · <b>Gold:</b> '+s.gold+' · <b>Weapon:</b> '+M.esc(M.WEAPONS[s.weapon].name)+'</p>';
html+='<div class="progress-shell"><div style="width:'+Math.min(100,100*s.xp/M.xpTarget())+'%"></div></div><p><small>XP '+s.xp+' / '+M.xpTarget()+'</small></p><div class="sheet-grid">';
Object.keys(s.stats).forEach(function(k){html+='<div class="ability"><small>'+k+'</small><strong>'+s.stats[k]+'</strong><em>'+M.signed(M.mod(k))+'</em></div>';});
html+='</div><h3>Skills</h3>';
Object.keys(s.skills).forEach(function(k){html+='<div class="skill-row"><span>'+M.esc(k)+' · rank '+s.skills[k]+'</span><b>'+M.signed(M.skillBonus(k))+'</b></div>';});
html+='<h3>Armor</h3><p>'+M.ARMOR[s.armor||0].name+'</p><h3>Feats</h3>'; 
if(!s.feats.length)html+='<p>Unlock combat feats as you level.</p>';
s.feats.forEach(function(f){html+='<div class="feature"><strong>✦ '+(f==="combo"?"Combat Combination":"Improved Combination")+'</strong><small>'+(f==="combo"?"Two strikes after two consecutive correct answers; then reset.":"Three strikes after two consecutive correct answers; then reset.")+'</small></div>';});
html+='<div class="sheet-footer"><b>Combat rules</b><p>Each heart contains four HP units. Answers determine whether you attack. Equipment, enemy armor, and HP decide whether you win. Correct answers grant 1 learning XP even in a losing battle.</p></div>';
M.open(html,true);
};
M.journal=function(){
var s=M.s,q=s.quest;
var html='<span class="badge">ADVENTURE JOURNAL</span><h2>Willowmere Journal</h2>';
html+='<div class="feature"><strong>The Beginning</strong><small>No urgent quest. Explore and battle wandering creatures. Random victories: '+s.roamWins+'. Grow stronger at your own pace.</small></div>';
var titles=["Pests in the Orchard","Rats on the Road","Bridge Trouble"];
for(var i=0;i<3;i++){
var status=i<s.questStage?"Completed":s.activeJob===i?"In progress: "+s.jobProgress+"/2":(s.roamWins>=5&&i===s.questStage?"Available from the notice board":"Not yet introduced");
html+='<div class="feature"><strong>'+(i+1)+'. '+titles[i]+'</strong><small>'+status+'</small></div>';
}
var story={locked:"The missing-cat story is held back until later.",none:"Talk to Mara at the Old Stag when ready.",search:"Visit Selene for a scent-tracking potion.",tonic:"Follow Bramble's trail into the forest.",found:"Return Bramble to the tavern.",done:"Completed! Bramble is safe."};
html+='<div class="feature"><strong>The Missing Cat</strong><small>'+M.esc(story[q]||story.locked)+'</small></div>';
html+='<div class="feature"><strong>Combat Combination</strong><small>At level 2 you can gain two strikes per correct answer. A later feat adds a third strike.</small></div>';
html+='<div class="row line"><span>Battle victories</span><b>'+s.winCount+'</b></div><div class="row line"><span>Defeats</span><b>'+s.lossCount+'</b></div>';
html+='<div class="options"><button class="muted" data-action="reset-prompt">Start a new adventure</button></div>';
M.open(html,true);
};
M.resetPrompt=function(){M.open('<h2>Start over?</h2><p>This erases this device’s saved character, coins, quests and equipment.</p>'+M.options([{text:"Keep progress",action:"close"},{text:"Erase and start again",action:"reset",muted:true}]),false);};
M.reset=function(){M.levelling=false;M.s=M.newSave();M.save();M.close();M.hud();M.intro();};
M.maybeLevel=function(){
if(M.levelling||M.battle||!M.s.started||(!M.s.pendingLevel&&M.s.xp<M.xpTarget()))return;
var s=M.s,die,roll,con,gain;
if(!s.pendingLevel){
 s.xp-=M.xpTarget();s.level++;die=M.CLASSES[s.className].hitDie;roll=M.dice(die);con=M.mod("CON");gain=Math.max(1,Math.ceil((roll+con)/4));
 s.maxHp+=gain;s.hp=Math.min(s.maxHp,s.hp+gain);s.pendingLevel={die:die,roll:roll,con:con,gain:gain};
}else{die=s.pendingLevel.die;roll=s.pendingLevel.roll;con=s.pendingLevel.con;gain=s.pendingLevel.gain;}
M.levelling=true;M.save();M.hud();
var html='<div class="intro"><div class="mark">🎲</div><span class="badge">LEVEL UP</span><h2>Level '+s.level+' '+s.className+'</h2><p>Your hit die rolled <b>d'+die+': '+roll+'</b>, with Constitution '+M.signed(con)+'. The result is scaled to quarter-heart HP.</p><div class="result">+'+gain+' HP units ('+M.frac(gain)+')</div><p>Choose one more improvement:</p></div><div class="options"><button class="option" data-action="level-vitality">♥ Vitality — +1 whole heart</button><button class="option" data-action="level-skill">🎲 Train a skill — +1 rank</button>';
if(s.level>=3&&!s.feats.includes("combo"))html+='<button class="option" data-action="level-feat" data-value="combo">⚔ Combat Combination — double strike after two correct answers in a row</button>';
else if(s.level>=5&&s.feats.includes("combo")&&!s.feats.includes("combo2"))html+='<button class="option" data-action="level-feat" data-value="combo2">⚔ Improved Combination — triple strike after two correct answers in a row</button>';
html+='</div><p><small>D&D 3.5-inspired; feat choices are simplified for this game.</small></p>';
M.open(html,false);
};
M.finishLevel=function(){delete M.s.pendingLevel;M.levelling=false;M.save();M.hud();M.close();if(M.s.xp>=M.xpTarget())setTimeout(M.maybeLevel,160);else M.toast("Level "+M.s.level+" reached!");};
M.trainSkill=function(){
var html='<span class="badge">SKILL TRAINING</span><h2>Spend one skill rank</h2><p>Each rank adds +1 to the skill check.</p>';
Object.keys(M.s.skills).forEach(function(k){html+='<div class="skill-row"><span>'+M.esc(k)+' · '+M.signed(M.skillBonus(k))+'</span><button class="muted" data-action="train-skill" data-value="'+M.esc(k)+'">+1 rank</button></div>';});
M.open(html,false);
};
M.chooseLevel=function(action,value){
if(!M.levelling)return;
if(action==="level-vitality"){M.s.maxHp+=4;M.s.hp+=4;M.finishLevel();}
else if(action==="level-skill")M.trainSkill();
else if(action==="train-skill"&&Object.prototype.hasOwnProperty.call(M.s.skills,value)){M.s.skills[value]++;M.finishLevel();}
else if(action==="level-feat"&&((value==="combo"&&M.s.level>=3&&!M.s.feats.includes("combo"))||(value==="combo2"&&M.s.level>=5&&M.s.feats.includes("combo")&&!M.s.feats.includes("combo2")))){M.s.feats.push(value);M.finishLevel();}
};
})();

