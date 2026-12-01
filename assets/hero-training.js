/* Level training uses the existing profile stats, skill ranks, feats and HP units. */
(function(root){
  'use strict';
  const attributes = [
    ['STR','Strength','Climb, swim and force doors.'],
    ['DEX','Dexterity','Pick locks, ride and hide.'],
    ['CON','Constitution','Helps future level-up health rolls.'],
    ['INT','Intelligence','Read the archive lock’s pattern.'],
    ['WIS','Wisdom','Spot hidden things.'],
    ['CHA','Charisma','Win trust in conversations.']
  ];
  const skills = [
    ['Climb','STR','Scale walls.'], ['Swim','STR','Cross water and learn dives.'],
    ['Ride','DEX','Balance on horseback.'], ['Open Lock','DEX','Pick locked doors.'],
    ['Spot','WIS','Find hidden things.'], ['Hide','DEX','Slip out of sight.'],
    ['Alchemy',null,'Brew more potions from one ingredient.']
  ];
  const vitality='Vitality', combination='Combat Combination';
  const signed = value => (value < 0 ? '−' : '+') + Math.abs(value);
  const modifier = value => Math.floor((value-10)/2);
  const whole = (value, fallback) => value != null && Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;
  const classOf = s => root.WillowmereProfiles?.classes[s.className] || root.WillowmereProfiles?.classes.Fighter;
  const levelOf = s => Math.max(1,whole(s.level,1));
  const target = s => 70 + 30*levelOf(s);
  const score = (s,key) => whole(s.stats?.[key],classOf(s)?.stats[key] ?? 10);
  const rank = (s,key) => whole(s.skills?.[key],classOf(s)?.skills[key] ?? 0);
  const featRank = s => s.feats?.includes('combo2') ? 2 : s.feats?.includes('combo') ? 1 : 0;
  const awardAt = level => level%2 === 0 ? 'attribute' : 'skill';
  const award = s => !s.pendingLevel ? null : s.pendingLevel.training === 'alternating' ? awardAt(levelOf(s)) : 'legacy';
  const awardLabel = type => ({attribute:'+1 attribute',skill:'+1 skill rank',legacy:'Saved training choice'})[type];
  function schedule(s){
    const level=levelOf(s),last=s.lastTraining;
    let current=level===1?'Class starting scores':'Training complete';
    if(s.pendingLevel)current=awardLabel(award(s));
    else if(last?.level===level&&typeof last.name==='string'){
      current=last.kind==='attribute'?'Attribute · '+last.name+' +1':
        last.kind==='skill'?'Skill · '+last.name+' +1':'Trained '+last.name;
    }
    return ['Level '+level+' · '+current,'Level '+(level+1)+' · '+awardLabel(awardAt(level+1))];
  }

  function attributeRows(s){
    return attributes.map(([key,name,help])=>{
      const value=score(s,key);
      return {key,name,help,value,mod:modifier(value),nextMod:modifier(value+1)};
    });
  }
  function specialties(s){
    // Older heroes already own their feat rank. Their previous Vitality hearts
    // are baked into maxHp; there is no safe way to reconstruct a lesson count.
    return [{name:vitality,value:rank(s,vitality),help:'One whole heart per new rank.'},
      {name:combination,value:featRank(s),help:featRank(s)===2?'Three strikes on a streak.':'Two strikes on a streak.'}];
  }

  function start(s,die,rollDie){
    if(!s.started || s.pendingLevel || whole(s.xp,0)<target(s))return false;
    const roll=rollDie(die),con=modifier(score(s,'CON')),gain=Math.max(1,Math.ceil((roll+con)/4));
    s.xp=whole(s.xp,0)-target(s);
    s.level=levelOf(s)+1;
    s.maxHp=whole(s.maxHp,4)+gain;
    s.hp=Math.min(s.maxHp,whole(s.hp,4)+gain);
    s.pendingLevel={die,roll,con,gain,training:'alternating'};
    return true;
  }

  function skillChoices(s,defaults){
    const rows=skills.slice();
    // Retain trainable extra ranks on older saves, including Diplomacy.
    for(const name of Object.keys(s.skills||{})){
      if(name===vitality || name===combination || rows.some(([key])=>key===name))continue;
      rows.push(name==='Diplomacy'?[name,'CHA','Win trust in conversations.']:[name,null,'Train this saved skill.']);
    }
    return rows.map(([key,stat,help])=>{
      const value=whole(s.skills?.[key],defaults?.[key] ?? rank(s,key));
      const bonus=stat ? value+modifier(score(s,stat))+(root.WillowmereInventory?.skillBonus(s,key)||0) : null;
      if(key==='Alchemy')return {id:'skill/Alchemy',name:key,value,bonus,max:2,
        help:value===0?'Rank 1: brew two Mending bottles at once.':
          value===1?'Rank 2: brew two Frostward bottles at once.':'Brew two Mending or Frostward bottles at once.'};
      return {id:'skill/'+key,name:key,value,help,bonus};
    });
  }
  function choices(s){
    const kind=award(s);
    if(!kind)return [];
    if(kind==='attribute')return attributeRows(s).map(row=>({...row,id:'attribute/'+row.key}));
    const rows=skillChoices(s).filter(row=>row.max==null||row.value<row.max),old=kind==='legacy',level=levelOf(s),feat=featRank(s);
    rows.push({id:'vitality',name:vitality,value:old?null:rank(s,vitality),special:true,help:'Gain one whole heart.'});
    if((feat===0&&level>=3)||(feat===1&&level>=5)){
      rows.push({id:feat===0?'combo':'combo2',name:feat===0?combination:'Improved Combination',
        value:feat,special:true,help:(feat===0?'Two':'Three')+' strikes after two correct answers.'});
    }
    return rows;
  }

  function spend(s,level,id){
    if(levelOf(s)!==level || !s.pendingLevel)return false;
    const option=choices(s).find(row=>row.id===id);
    if(!option)return false;
    const kind=award(s),old=kind==='legacy';
    if(id.startsWith('attribute/'))s.stats={...s.stats,[option.key]:option.value+1};
    else if(id.startsWith('skill/'))s.skills={...s.skills,[option.name]:option.value+1};
    else if(id==='vitality'){
      if(!old)s.skills={...s.skills,[vitality]:option.value+1};
      s.maxHp=whole(s.maxHp,4)+4;s.hp=Math.min(s.maxHp,whole(s.hp,4)+4);
    }else{
      // This is one combat skill purchase. Its feat flag is the existing
      // combat engine's switch for that same rank; it grants no d20 bonus.
      if(!old)s.skills={...s.skills,[combination]:option.value+1};
      s.feats=[...(s.feats||[]),id];
    }
    s.lastTraining={level,kind,name:option.name};
    delete s.pendingLevel;
    return true;
  }

  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function scheduleSheet(s){
    return '<p class="wm-training-schedule">'+schedule(s).map(line=>'<span>'+escape(line)+'</span>').join('')+'</p>';
  }
  function attributeSheet(s){
    return '<dl class="wm-attributes" aria-label="Attribute scores and modifiers">'+attributeRows(s).map(row=>
      '<div><dt>'+row.name+' <small>'+row.key+'</small></dt><dd><b>'+row.value+'</b> · Modifier '+signed(row.mod)+'</dd><dd>'+row.help+'</dd></div>'
    ).join('')+'</dl>';
  }
  function specialtySheet(s){
    return specialties(s).filter(row=>row.value>0).map(row=>
      '<p class="wm-trained">'+row.name+' · Rank '+row.value+' · '+row.help+'</p>').join('');
  }
  const api={signed,modifier,score,rank,target,award,schedule,scheduleSheet,attributeRows,attributeSheet,skillChoices,specialties,specialtySheet,start,choices,spend};
  root.WillowmereTraining=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
