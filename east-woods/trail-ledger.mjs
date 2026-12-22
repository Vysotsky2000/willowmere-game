import {wildKinds,wildPrizes} from './wild-encounters.mjs';
// An invitation lives in this page only. No pending charge survives a reload.
// These are the game's existing trade goods, not a second or virtual inventory.
const goods = Object.freeze({
  riverPerch:'River perch', riverSalmon:'River salmon', riverClam:'River clam',
  gardenVegetables:'Garden vegetables', crowMeat:'Crow meat',
  wildMint:'Wild mint', chamomile:'Chamomile'
});
export const racePrize = Object.freeze({gold:12,xp:45});
const normalized = id => typeof id === 'string' ? id.replace(/[^a-z]/gi,'').toLowerCase() : '';
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
const progress = state => state?.story?.eastWoods || {};
const round = s => count(progress(s).round ?? 0);
const names = new Set(['mossback','fenlight',...wildKinds]);
export function stakeList(s,inventory) {
  if (!s?.inventory || typeof s.inventory!=='object' || Array.isArray(s.inventory)) return [];
  // Whitelist canonical, replaceable ingredients only. No item-by-ID fallback;
  // even a new spelling of a sword, key, quest token, or future heirloom is safe.
  const protectedIds = new Set([
    ...Object.values(s.shopEquip||{}), ...Object.values(s.equipment||{}),
    s.collectionPins?.item, s.weaponVariant, s.armourVariant
  ].map(item=>normalized(item?.id??item)));
  const out=[];
  for(const [id,label] of Object.entries(goods)) {
    if(protectedIds.has(normalized(id))) continue;
    const raw=s.inventory[id];
    if(raw!==true && !(Number.isSafeInteger(raw) && raw>0))continue;
    if(id==='riverPerch' && s.inventory.riverPerchCount!=null &&
       !(Number.isSafeInteger(s.inventory.riverPerchCount)&&s.inventory.riverPerchCount>0))continue;
    const qty=inventory.ingredientCount(s,id);
    // Reserve the first fish for Moth, and the last of each requested herb.
    const saveOne = (id==='riverPerch' && s.story?.healerCatFreed && !s.story?.mothFishGift) ||
      (['wildMint','chamomile'].includes(id) && s.alchemy?.antidoteQuest==='gathering');
    if(Number.isSafeInteger(qty)&&qty>+saveOne) out.push({id,label,qty:qty-Number(saveOne)});
  }
  return out;
}
const range=2**32;
function randomWord(){return crypto.getRandomValues(new Uint32Array(1))[0];}
// Uniform over individual provisions, so a stack loses at most one unit.
// Reject the high tail rather than weighting the first bucket via a modulo.
export function chooseStake(list,word=randomWord){
  const total=list.reduce((sum,item)=>sum+item.qty,0);
  if(!Number.isSafeInteger(total)||total<=0||total>range)return null;
  const limit=range-range%total;
  for(let tries=0; tries<64; tries++){
    const n=word();
    if(!Number.isInteger(n)||n<0||n>=limit)continue;
    let index=n%total;
    for(const entry of list){
      if(index<entry.qty)return entry;
      index-=entry.qty;
    }
  }
  return null;
}
function pay(s,{gold,xp}) {
  const beforeGold=count(s.gold??0),beforeXP=count(s.xp??0);
  if(beforeGold===null||beforeXP===null||count(beforeGold+gold)===null||count(beforeXP+xp)===null)return false;
  if(gold)s.gold=beforeGold+gold;
  s.xp=beforeXP+xp;
  return true;
}
function putStory(s,patch) {
  s.story={...s.story,eastWoods:{...progress(s),...patch}};
}
const deny = why => ({ok:false,why});
export function createLedger({owner,read,commit,inventory,trained,word=randomWord,locks=globalThis.navigator?.locks}){
  let current=null;
  function eligible(s,mounted){
    return !!s&&!s.testKit&&mounted===true&&trained(s)===true;
  }
  // Serialize East Woods tabs if possible. All mutations operate on a fresh
  // parse of this hero, and save the receipt and effects together, once.
  const only = work => locks?.request ? locks.request('wm:'+owner+':east-woods',work) : Promise.resolve(work());
  const readSafe=()=>{const s=read();return s&&!s.testKit?s:null;};
  return {
    preview(mounted){
      const s=readSafe();
      if(!eligible(s,mounted))return deny('horse');
      const list=stakeList(s,inventory);
      if(!list.length)return deny('empty');
      if(round(s)===null||list.reduce((sum,v)=>sum+v.qty,0)>range)return deny('save');
      return {ok:true,list,round:round(s)};
    },
    accept(offer,mounted) {
      if(current||!offer?.ok)return null;
      const latest=this.preview(mounted);
      if(!latest.ok||latest.round!==offer.round||JSON.stringify(offer.list)!==JSON.stringify(latest.list))return null;
      current={kind:'race',round:latest.round,ids:latest.list.map(item=>item.id)};
      return current;
    },
    challenge(kind,mounted) {
      const s=readSafe();
      if(current||mounted||!names.has(kind)||!s||round(s)===null)return null;
      current={kind,round:round(s)};
      return current;
    },
    cancel(){current=null;},
    finish(ticket,outcome,mounted){
      return only(()=>{
        if(!ticket||ticket!==current)return deny('stale');
        current=null;
        const s=readSafe(),isRace=ticket.kind==='race';
        if(!s||round(s)!==ticket.round||count(ticket.round+1)===null)return deny('stale');
        if(isRace?!eligible(s,mounted):mounted||!names.has(ticket.kind))return deny('horse');
        const receipt={kind:ticket.kind,outcome,round:ticket.round+1};
        if(outcome==='won'){
          const prize=isRace?racePrize:(wildPrizes[ticket.kind]??{xp:3,gold:0});
          if(!pay(s,prize))return deny('save');
          Object.assign(receipt,prize);
        } else if(outcome==='lost'&&isRace){
          const eligibleNow=stakeList(s,inventory).filter(item=>ticket.ids.includes(item.id));
          const chosen=chooseStake(eligibleNow,word);
          // Never substitute an unlisted/quest item or collect a debt later.
          if(chosen){
            if(!inventory.changeIngredient(s,chosen.id,-1))return deny('save');
            receipt.item=chosen.id;receipt.label=chosen.label;
          }else if(eligibleNow.length)return deny('save');
        }else return deny('invalid');
        putStory(s,{round:receipt.round,last:receipt,...(ticket.kind==='fenlight'&&outcome==='won'?{fenlightCalmed:true}:{})});
        if(!commit(s))return deny('save');
        return {ok:true,receipt};
      });
    },
    gather(){
      return only(()=>{
        const s=readSafe();
        if(current||!s||stakeList(s,inventory).length||
          inventory.ingredientCount(s,'gardenVegetables')||
          !inventory.changeIngredient(s,'gardenVegetables',1))return false;
        // A spare from the watch garden, only for a completely empty wager.
        // Can't stockpile supplies by tapping twice.
        return commit(s);
      });
    }
  };
}
