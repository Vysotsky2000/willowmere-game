

(function(M){
"use strict";
M.FOES={
slime:{name:"Wandering slime",icon:"🟢",hp:4,attack:1,armor:0,xp:9,gold:8,taunt:"The slime bounces away into the grass."},
beetle:{name:"Moss beetle",icon:"🪲",hp:4,attack:1,armor:0,xp:9,gold:7,taunt:"The little beetle disappears under a stone."},
rat:{name:"Forest rat",icon:"🐀",hp:4,attack:1,armor:0,xp:9,gold:8,taunt:"Squeak! You will have to be faster than that."},
goblin:{name:"Bridge goblin",icon:"👺",hp:8,attack:1,armor:0,xp:14,gold:10,taunt:"Ha! Your little sword is made of twigs!"},
bandit:{name:"Highway bandit",icon:"🥷",hp:12,attack:3,armor:1,xp:20,gold:13,taunt:"Come back when you have a real blade."},
knight:{name:"Armored sentinel",icon:"🛡️",hp:24,attack:7,armor:2,xp:29,gold:24,taunt:"You cannot pierce my armor. Find a better sword."},
guardian:{name:"Stone guardian",icon:"🗿",hp:40,attack:8,armor:3,xp:39,gold:37,taunt:"Your weapon cannot even scratch ancient stone."}
};
M.battle=null;M.battleDone=false;
M.animateBattle=function(state){if(M.battle){M.battle.anim=state;M.battle.animAt=typeof performance!=="undefined"?performance.now():0;}};
M.startBattle=function(id,source){
var enemy=M.FOES[id];if(!enemy||M.battle||M.levelling)return;
if(M.explore&&M.explore.releaseTouch)M.explore.releaseTouch();
if(M.dismissToast)M.dismissToast();
clearTimeout(M._battleMessageTimer);
M.close();M.pendingQuiz=null;M.battleDone=false;
M.battle={id:id,enemy:enemy,hp:enemy.hp,source:source||"",busy:false,answer:0,streak:0,comboActive:false};
M.$("world").classList.add("hidden");M.$("battle").classList.remove("hidden");
M.$("battle").dataset.foe=id;
M.$("fighter").className="combatant fighter";M.$("monster").className="combatant monster";
M.$("monster-figure").textContent=enemy.icon;M.$("enemy-name").textContent=enemy.name.toUpperCase();
M.fightMessage(enemy.name+" blocks your path.",950);
M.battleHearts();M.combatQuestion();if(M.BattleArt&&M.BattleArt.resize)M.BattleArt.resize();
};
M.battleHearts=function(){
if(!M.battle)return;
M.$("battle-player-hp").innerHTML=M.hearts(M.s.hp,M.s.maxHp);
M.$("battle-enemy-hp").innerHTML=M.hearts(M.battle.hp,M.battle.enemy.hp);
};
M.combatQuestion=function(){
if(!M.battle||M.battleDone)return;
var a=M.dice(7)+2,b=M.dice(7)+2;
var answer=a*b;
M.battle.answer=answer;M.battle.busy=false;M.animateBattle("idle");
var combo=M.s.feats.includes("combo")||M.s.feats.includes("combo2")?" · "+(M.battle.streak?"NEXT CORRECT: COMBINATION":"COMBINATION 0 / 2"):"";
M.$("combat-question").innerHTML='<div class="question-label">'+M.esc(M.WEAPONS[M.s.weapon].name)+combo+'</div>'+
'<div class="question">'+a+' × '+b+' = ?</div>'+M.answerButtons(answer,"data-combat-answer");
};
M.popDamage=function(txt){
var e=M.$("damage-pop");e.textContent=txt;e.classList.remove("show");void e.offsetWidth;e.classList.add("show");
};
M.fightMessage=function(t,duration){
 var el=M.$("battle-message");
 clearTimeout(M._battleMessageTimer);
 el.textContent=t;
 el.classList.add("is-visible");
 M._battleMessageTimer=setTimeout(function(){el.classList.remove("is-visible");},duration===undefined?900:duration);
};
M.answerCombat=function(value){
var b=M.battle;if(!b||b.busy||M.battleDone)return;
b.busy=true;
M.$("combat-question").querySelectorAll("button").forEach(function(button){button.disabled=true;});
if(Number(value)===b.answer){
b.streak++;
M.gainXP(1);M.fightMessage("Correct! +1 learning XP.");M.attackSequence();
}else{
b.streak=0;b.comboActive=false;
M.fightMessage("Incorrect. "+b.enemy.name+" takes the opening!");
M.enemyStrike();
}
};
M.attackSequence=async function(){
var b=M.battle;if(!b||M.battleDone)return;
b.comboActive=b.streak>=2&&(M.s.feats.includes("combo")||M.s.feats.includes("combo2"));
var strikes=b.comboActive?(M.s.feats.includes("combo2")?3:2):1;
if(b.comboActive)b.streak=0;
for(var i=0;i<strikes && b.hp>0;i++){
b.strikeIndex=i;M.animateBattle("attack");M.$("fighter").classList.add("lunge");
await M.wait(190);if(M.battle!==b||M.battleDone)return;
var dealt=Math.max(0,M.WEAPONS[M.s.weapon].damage-b.enemy.armor);
b.hp=Math.max(0,b.hp-dealt);
M.animateBattle("enemy-hit");M.$("monster").classList.add("hurt");
M.popDamage(dealt?"−"+M.frac(dealt):"BLOCKED");
M.fightMessage(dealt?"Strike "+(i+1)+" deals "+M.frac(dealt)+".":b.enemy.name+" blocks your weak weapon!");
M.battleHearts();
await M.wait(270);if(M.battle!==b||M.battleDone)return;
M.$("fighter").classList.remove("lunge");M.$("monster").classList.remove("hurt");
await M.wait(75);if(M.battle!==b||M.battleDone)return;
}
if(b.hp<=0){M.victory();return;}
// Early encounters let the child practice successful multiplication without constant retaliation.
if(b.enemy.name==="Wandering slime"||b.enemy.name==="Moss beetle"||(b.id==="rat"&&M.s.roamWins<5)){
M.fightMessage("Good hit! The creature hesitates. Prepare your next attack.");
M.combatQuestion();return;
}
await M.enemyStrike();
};
M.enemyStrike=async function(){
var b=M.battle;if(!b||M.battleDone)return;
M.fightMessage(b.enemy.name+" counterattacks!");
M.animateBattle("enemy-attack");
await M.wait(230);if(M.battle!==b||M.battleDone)return;M.animateBattle("hero-hit");
var damage=Math.max(1,b.enemy.attack-M.ARMOR[M.s.armor||0].guard);
M.s.hp=Math.max(0,M.s.hp-damage);M.save();M.hud();M.battleHearts();
M.popDamage("−"+M.frac(damage));
await M.wait(280);if(M.battle!==b||M.battleDone)return;
M.$("monster").classList.remove("hurt");M.$("fighter").classList.remove("hurt");
if(M.s.hp<=0){M.defeat();return;}
M.fightMessage("Stay focused. Choose the correct answer to attack.");
M.combatQuestion();
};
M.victory=function(){
var b=M.battle;if(!b||M.battleDone)return;
M.battleDone=true;M.animateBattle("victory");M.$("monster").classList.add("dead");
var reward=b.questVictory?34:(b.source==="roam"?10:b.enemy.gold);
M.s.gold+=reward;M.s.winCount++;
if(M.s.roamWins<5)M.s.hp=Math.min(M.s.maxHp,M.s.hp+1);
M.gainXP(b.enemy.xp);
if(M.s.className==="Cleric")M.s.hp=Math.min(M.s.maxHp,M.s.hp+4);
var cat=b.source==="cat"&&M.s.quest==="tonic";
if(cat)M.s.quest="found";
M.save();M.hud();M.battleHearts();
var line=cat?"The rat flees. Behind a log you discover Bramble, safe but frightened.":"You win. The defeated enemy retreats and leaves a few coins behind.";
M.open('<div class="intro"><div class="mark">'+(cat?"🐈":"🏆")+'</div><span class="badge">VICTORY</span><h2>'+(cat?"Bramble is found!":"Well fought!")+'</h2><p>'+M.esc(line)+'</p><div class="result"><b>+'+reward+' gold · +'+b.enemy.xp+' battle XP</b><p>Your correct answers earned learning XP too.</p></div></div>'+M.options([{text:"Return to Willowmere",action:"end-battle"}]),false);
};
M.defeat=function(){
var b=M.battle;if(!b||M.battleDone)return;
M.battleDone=true;M.animateBattle("defeat");
var loss=Math.min(M.s.gold,M.dice(2)),underpowered=M.WEAPONS[M.s.weapon].damage<=b.enemy.armor;
M.s.gold-=loss;M.s.lossCount++;M.s.hp=Math.min(M.s.maxHp,Math.max(1,Math.ceil(M.s.maxHp*.75)));M.save();M.hud();
M.open('<div class="intro"><div class="mark">🛡️</div><span class="badge">DEFEAT · SAFE RETREAT</span><h2>Outmatched—for now.</h2><p><i>"'+M.esc(b.enemy.taunt)+'"</i></p><p>'+(underpowered?"Your sword cannot penetrate the enemy's armor. You'll need a stronger weapon.":"You retreat to the village bruised, but alive.")+'</p><div class="warning">You lost only '+loss+' gold. Your learning XP is safe.</div></div>'+M.options([{text:"I'll come back stronger.",action:"end-battle"},{text:"Run away to the village.",action:"end-battle",muted:true}]),false);
};
M.endBattle=function(){
clearTimeout(M._battleMessageTimer);
M.close();M.$("battle").classList.add("hidden");M.$("world").classList.remove("hidden");
M.$("battle").dataset.foe="";
M.battle=null;M.battleDone=false;M.hud();
if(M.explore)M.explore.resume();
M.maybeLevel();
};
})(window.MQ);

