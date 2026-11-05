/** Read-only compatibility layer. Never writes or modifies the user's live save. */
export const LEGACY_SAVE_KEY='math-quest-willowmere-v3';
export type CharacterClass='Fighter'|'Rogue'|'Ranger'|'Cleric';
export interface CharacterSave{started:boolean;className:CharacterClass;level:number;xp:number;hp:number;maxHp:number;gold:number;weapon:number;armor:number;worldX:number;worldY:number;feats:string[];stats:Record<string,number>;skills:Record<string,number>;[key:string]:unknown;}
export type ReadResult={ok:true;data:CharacterSave}|{ok:false;reason:string};
const classes=new Set<CharacterClass>(['Fighter','Rogue','Ranger','Cleric']);
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
export function inspectSave(raw:unknown):ReadResult {
if(!raw||typeof raw!=='object'||Array.isArray(raw))return{ok:false,reason:'Not an object'};
const s=raw as Record<string,unknown>;
if(!classes.has(s.className as CharacterClass))return{ok:false,reason:'Unknown class'};
if(!finite(s.hp)||!finite(s.maxHp)||s.hp<0||s.maxHp<=0||s.hp>s.maxHp)return{ok:false,reason:'Invalid health'};
if(!finite(s.level)||s.level<1||!Number.isInteger(s.level))return{ok:false,reason:'Invalid level'};
if(!finite(s.xp)||s.xp<0||!finite(s.gold)||s.gold<0)return{ok:false,reason:'Invalid progression'};
if(!finite(s.worldX)||!finite(s.worldY))return{ok:false,reason:'Invalid coordinates'};
if(!Array.isArray(s.feats)||!s.feats.every(f=>typeof f==='string'))return{ok:false,reason:'Invalid feats'};
if(!s.stats||typeof s.stats!=='object'||!s.skills||typeof s.skills!=='object')return{ok:false,reason:'Missing stats or skills'};
return{ok:true,data:s as CharacterSave};
}
export function readOldSave(storage:Pick<Storage,'getItem'>):ReadResult{try{const raw=storage.getItem(LEGACY_SAVE_KEY);if(raw==null)return{ok:false,reason:'No existing save'};return inspectSave(JSON.parse(raw));}catch(e){return{ok:false,reason:'Unreadable JSON or storage: '+String(e)};}}
