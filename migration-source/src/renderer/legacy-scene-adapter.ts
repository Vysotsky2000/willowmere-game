import type {Polygon} from '../engine/geometry.js';
import type {SceneSprite, SceneSnapshot} from './scene-data.js';

/** Pure adapter for the Build 26 WorldArt object registry. This does not mutate MQ. */
export interface LegacyMapObject {
  id?: string; kind: number; x: number; y: number; w: number; h: number;
  r?: readonly number[]; property?: readonly [number,number];
  drawW?: number; drawH?: number; drawTop?: number;
  groundDepth?: number; footScreen?: readonly {x:number;y:number}[];
}
export interface LegacyRasterAtlas { buildings:{width:number;height:number}; properties:{width:number;height:number} }
export function fromBuild26Objects(
  objects: readonly LegacyMapObject[],
  atlas: LegacyRasterAtlas,
  heightAt:(x:number,y:number)=>number,
):SceneSnapshot {
  const sprites: SceneSprite[]=[];
  for(let i=0;i<objects.length;i++){
    const o=objects[i]!;
    let frame:SceneSprite['frame']; let url:string;
    let width=o.w, height=o.h, top=o.y-o.h;
    if(o.property){
      const cell=atlas.properties.width/2;
      width=o.drawW??o.w; height=o.drawH??o.h; top=o.drawTop??top;
      frame={x:o.property[0]*cell,y:o.property[1]*cell,width:cell,height:cell};
      url='./assets/properties-neutral.webp';
    }else if(o.kind===10){url='./assets/streetlamp-v25.webp';}
    else if(o.kind===9){
      // The cliff is a standalone bitmap (1774×887), NOT a buildings atlas cell.
      // Build 26's Canvas renderer explicitly draws assets.cliff for kind 9.
      // Treating its 1792×896 legacy rect as a buildings-neutral frame broke
      // Pixi preview scene loading with an out-of-bounds atlas crop.
      url='./assets/asset-51837aaf7f58833f.webp';
    }
    else if(o.r&&o.r.length===4){
      frame={x:o.r[0]!,y:o.r[1]!,width:o.r[2]!,height:o.r[3]!};
      url='./assets/buildings-neutral.webp';
    }else{
      // Cliff (kind 9) has its own bitmap and an irregular silhouette;
      // it is deliberately excluded until its atlas dimensions are registered.
      continue;
    }
    const elevation=heightAt(o.x,o.y);
    const footprint=o.footScreen?.map(p=>({x:p.x,y:p.y}));
    sprites.push({id:o.id||`object-${i}`,url,layer:'scenery',
      worldPosition:{x:o.x-width/2,y:top-elevation},size:{x:width,y:height},
      depthY:o.groundDepth??o.y,frame,footprint:footprint as Polygon|undefined});
  }
  return {sprites,lights:[]};
}
