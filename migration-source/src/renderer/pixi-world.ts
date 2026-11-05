import type {Vec2} from '../engine/geometry.js';
import type {SceneSnapshot, SceneSprite, SceneLight} from './scene-data.js';
import {validateSceneSnapshot} from './scene-data.js';
import {rasterizeLight,lightFingerprint} from './lighting.js';
import {rasterizeContactShadow,contactShadowPlacement} from './contact-shadow.js';

/** Minimal structural binding so this module type-checks without downloading npm packages.
 * Pass the actual PixiJS v8 namespace from pixi-preview.ts after `npm install`.
 * The live game never imports this module.  This adapter is preview-only.
 */
type PixiObj = any;
export interface PixiFacade {
  Application: new()=>PixiObj;
  Container: new()=>PixiObj;
  Sprite: new(texture:PixiObj)=>PixiObj;
  Texture: new(opts:{source:PixiObj;frame:PixiObj})=>PixiObj;
  Rectangle: new(x:number,y:number,w:number,h:number)=>PixiObj;
  Assets:{load(url:string):Promise<PixiObj>};
}

/** GPU scene container; keeps lighting below architecture and actors depth-sorted.
 * Unlike Build 25 it NEVER allocates a 3000×1900 architecture cache.
 * Dynamic game logic stays in the original Build 26 code until parity passes.
 */
export class PixiWorldPreview {
  private app:PixiObj;
  private terrain:PixiObj;
  private water:PixiObj;
  private lightLayer:PixiObj;
  private bridge:PixiObj;
  private objects:PixiObj;
  private foreground:PixiObj;
  private initialized=false;
  private generation=0;
  private snapshot:SceneSnapshot={sprites:[],lights:[]};
  private images=new Map<string,PixiObj>();
  private sprites=new Map<string,PixiObj>();
  private mirrored=new Set<string>();
  private actorFrameCache=new Map<string,PixiObj>();
  private animations=new Map<string,{target:PixiObj,textures:PixiObj[],duration:number,lastFrame:number}>();
  private cachedLights=new Map<string,{fingerprint:string,sprite:PixiObj}>();
  private actorShadow:PixiObj|null=null;
  private shadowTexture:PixiObj|null=null;
  constructor(private readonly pixi:PixiFacade) {}
  async initialize(host:HTMLElement,width=393,height=852):Promise<void>{
    if(this.initialized)throw new Error('Already initialized');
    this.app=new this.pixi.Application();
    await this.app.init({width,height,preference:['webgl'],antialias:false,autoDensity:true,resolution:1,backgroundAlpha:0});
    this.terrain=new this.pixi.Container();this.water=new this.pixi.Container(); this.lightLayer=new this.pixi.Container();
    this.bridge=new this.pixi.Container(); this.objects=new this.pixi.Container();this.foreground=new this.pixi.Container();
    this.objects.sortableChildren=true;
    this.app.stage.addChild(this.terrain,this.water,this.lightLayer,this.bridge,this.objects,this.foreground);
    const canvas=this.app.canvas as HTMLCanvasElement;
    canvas.style.width='100%';canvas.style.height='100%'; canvas.style.display='block';
    host.appendChild(canvas);
    this.initialized=true;
  }
  /** Returns a resolved promise only after textures are decoded and sprites exist. */
  async setSnapshot(snapshot:SceneSnapshot,options:{signal?:AbortSignal;onProgress?:(loaded:number,total:number)=>void}={}):Promise<void>{
    if(options.signal?.aborted)throw new DOMException('GPU scene load cancelled','AbortError');
    const errors=validateSceneSnapshot(snapshot);
    if(errors.length)throw new Error(errors.join('\n'));
    if(!this.initialized)throw new Error('Initialize before loading a scene');
    const request=++this.generation;
    const newImages=new Map(this.images);
    // Bounded concurrency: 33+ textures must not load serially, nor all at
    // once on memory-constrained Android devices. Fail without changing scene.
    const pending=[...new Set(snapshot.sprites.flatMap(x=>[x.url,...(x.frames??[])]))].filter(url=>!newImages.has(url));
    let cursor=0,loaded=0;
    options.onProgress?.(loaded,pending.length);
    await Promise.all(Array.from({length:Math.min(4,pending.length)},async()=>{
      while(cursor<pending.length){
        if(options.signal?.aborted)throw new DOMException('GPU scene load cancelled','AbortError');
        const url=pending[cursor++]!;
        const texture=await this.pixi.Assets.load(url);
        if(options.signal?.aborted)throw new DOMException('GPU scene load cancelled','AbortError');
        if(!texture?.source||!Number.isFinite(texture.width)||!Number.isFinite(texture.height))
          throw new Error('Decoded Pixi texture missing: '+url);
        newImages.set(url,texture);
        options.onProgress?.(++loaded,pending.length);
      }
    }));
    if(options.signal?.aborted)throw new DOMException('GPU scene load cancelled','AbortError');
    if(request!==this.generation)return;
    const nextSprites=new Map<string,PixiObj>();
    const nextAnimations=new Map<string,{target:PixiObj,textures:PixiObj[],duration:number,lastFrame:number}>();
    for(const data of snapshot.sprites){
      const base=newImages.get(data.url);
      let texture=base;
      if(data.frame){
        const f=data.frame;
        if(f.x+f.width>base.width||f.y+f.height>base.height)throw new Error('Atlas frame out of range: '+data.id);
        texture=new this.pixi.Texture({source:base.source,frame:new this.pixi.Rectangle(f.x,f.y,f.width,f.height)});
      }
      const obj=new this.pixi.Sprite(texture);
      obj.x=data.worldPosition.x;obj.y=data.worldPosition.y;
      obj.width=data.size.x;obj.height=data.size.y;
      obj.zIndex=data.depthY;
      // Build26 Night material grade. Ambient belongs on the material, never
      // as a postprocess screen-wide dark ring over point lights.
      obj.tint=data.layer==='actor'?0xb1b6bd:
        data.layer==='water'?0x8d9fab:
        data.url.includes('streetlamp')?0xe4d1b0:0x919aa7;
      nextSprites.set(data.id,obj);
      if(data.frames){nextAnimations.set(data.id,{target:obj,textures:data.frames.map(url=>newImages.get(url)),duration:data.frameDurationMs!,lastFrame:-1});}
    }
    // Construct lights before touching the visible scene; broken light textures
    // should be no more destructive than broken architecture textures.
    const preparedLights=this.prepareLights(snapshot.lights);
    const actorData=snapshot.sprites.find(item=>item.id==='preview-hero'&&item.layer==='actor');
    const preparedShadow=actorData&&typeof document!=='undefined'?this.prepareActorShadow(actorData):null;
    if(options.signal?.aborted)throw new DOMException('GPU scene load cancelled','AbortError');
    if(request!==this.generation)return;
    // Swap atomically: an unsuccessful texture or lighting update preserves the old scene.
    this.objects.removeChildren();this.terrain.removeChildren();this.water.removeChildren();this.bridge.removeChildren();this.foreground.removeChildren();
    for(const item of snapshot.sprites){
      // A bridge parapet must occlude actors BEHIND it, but not actors who
      // have walked in front on the near bank. Sort overlays in the same
      // world-depth container as actors and architecture, not in a permanent
      // topmost screen layer. The bridge deck remains beneath them all.
      const target=item.layer==='terrain'?this.terrain:item.layer==='water'?this.water:item.layer==='bridge'?this.bridge:this.objects;
      target.addChild(nextSprites.get(item.id));
    }
    if(preparedShadow)this.objects.addChild(preparedShadow);
    this.actorShadow=preparedShadow;
    this.sprites=nextSprites;
    this.mirrored.clear();this.actorFrameCache.clear();
    this.animations=nextAnimations;
    this.images=newImages;
    this.snapshot=snapshot;
    this.installLights(preparedLights);
  }
  /** One tiny reusable contact shadow; no expensive scene-sized shadow canvas.
   * It shares the actor's world-space feet and is depth-sorted below the actor
   * but above the bridge deck, so it cannot appear as a floating ground halo.
   */
  private prepareActorShadow(actor:SceneSprite):PixiObj {
    if(!this.shadowTexture){
      const pixels=rasterizeContactShadow();
      const canvas=document.createElement('canvas');
      canvas.width=pixels.width;canvas.height=pixels.height;
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error('Cannot create contact shadow canvas');
      const image=ctx.createImageData(pixels.width,pixels.height);
      image.data.set(pixels.rgba);ctx.putImageData(image,0,0);
      const TextureFactory=this.pixi.Texture as unknown as {from?:(source:HTMLCanvasElement)=>PixiObj};
      if(typeof TextureFactory.from!=='function')throw new Error('PixiJS Texture.from(canvas) unavailable');
      this.shadowTexture=TextureFactory.from(canvas);
    }
    const shadow=new this.pixi.Sprite(this.shadowTexture);
    const at=contactShadowPlacement(actor.worldPosition.x+actor.size.x/2,
      actor.worldPosition.y+actor.size.y,actor.depthY);
    Object.assign(shadow,at);
    return shadow;
  }
  /** Static occluded light sprites are generated only when scene lights change.
   * Light textures are small (96x96), with meaningful alpha and real footprint
   * blockers, and rendered below architecture. No full-world filtered canvas.
   */
  private prepareLights(lights:readonly SceneLight[]):{items:PixiObj[],cache:Map<string,{fingerprint:string,sprite:PixiObj}>}{
    const cache=new Map<string,{fingerprint:string,sprite:PixiObj}>();
    const items:PixiObj[]=[];
    for(const light of lights){
      const fingerprint=lightFingerprint(light);
      let old=this.cachedLights.get(light.id);
      if(!old||old.fingerprint!==fingerprint){
        const lightPixels=rasterizeLight(light,96);
        const canvas=document.createElement('canvas');
        canvas.width=lightPixels.width;canvas.height=lightPixels.height;
        const ctx=canvas.getContext('2d');
        if(!ctx)throw new Error('Cannot create Pixi light canvas');
        const pixels=ctx.createImageData(lightPixels.width,lightPixels.height);
        pixels.data.set(lightPixels.rgba);
        ctx.putImageData(pixels,0,0);
        // PixiJS v8 documents Texture.from(HTMLCanvasElement); a Sprite.from
        // helper isn't a reliable cross-version API. Use the documented v8
        // texture path, then create the sprite normally.
        const TextureFactory=this.pixi.Texture as unknown as {from?:(source:HTMLCanvasElement)=>PixiObj};
        if(typeof TextureFactory.from!=='function')throw new Error('PixiJS Texture.from(canvas) unavailable');
        const sprite=new this.pixi.Sprite(TextureFactory.from(canvas));
        sprite.blendMode='add';
        old={fingerprint,sprite};
      }
      const sprite=old.sprite;
      sprite.x=light.position.x-light.radius;
      sprite.y=light.position.y-light.radius;
      sprite.width=light.radius*2;sprite.height=light.radius*2;
      cache.set(light.id,old);
      items.push(sprite);
    }
    return {items,cache};
  }
  private installLights(prepared:{items:PixiObj[],cache:Map<string,{fingerprint:string,sprite:PixiObj}>}):void{
    this.lightLayer.removeChildren();
    this.lightLayer.addChild(...prepared.items);
    this.cachedLights=prepared.cache;
  }
  /** Can update lights without touching the object or actor layer. */
  setLights(lights:readonly SceneLight[]):void{
    if(!this.initialized)return;
    this.installLights(this.prepareLights(lights));
  }
  /** Change a preview actor's walk-cycle frame without decoding another image.
   * Both frame and mirror are derived from a READ-ONLY Build 26 state capture.
   * No save, movement or combat state is ever written by the renderer.
   */
  setSpriteAtlasFrame(id:string,frame:{x:number;y:number;width:number;height:number},mirror=false):boolean{
    const data=this.snapshot.sprites.find(item=>item.id===id);
    const obj=this.sprites.get(id);
    const base=data&&this.images.get(data.url);
    if(!data||!obj||!base||![frame.x,frame.y,frame.width,frame.height].every(Number.isFinite)
      ||frame.x<0||frame.y<0||frame.width<=0||frame.height<=0
      ||frame.x+frame.width>base.width||frame.y+frame.height>base.height)return false;
    const key=`${data.url}:${frame.x}:${frame.y}:${frame.width}:${frame.height}`;
    let texture=this.actorFrameCache.get(key);
    if(!texture){
      texture=new this.pixi.Texture({source:base.source,
        frame:new this.pixi.Rectangle(frame.x,frame.y,frame.width,frame.height)});
      this.actorFrameCache.set(key,texture);
    }
    // Keep the historic on-screen bounds unchanged when swapping frames.
    obj.texture=texture;
    obj.width=data.size.x;obj.height=data.size.y;
    obj.scale.x=(mirror?-1:1)*Math.abs(obj.scale.x);
    if(mirror)this.mirrored.add(id);else this.mirrored.delete(id);
    return true;
  }
  /** Update a preview-only actor. Never touches Build26's save or gameplay state. */
  moveSprite(id:string,topLeft:Vec2,depthY:number):boolean{
    const sprite=this.sprites.get(id);
    if(!sprite || !Number.isFinite(topLeft.x) || !Number.isFinite(topLeft.y) || !Number.isFinite(depthY))return false;
    const data=this.snapshot.sprites.find(item=>item.id===id);
    sprite.x=topLeft.x+(this.mirrored.has(id)?data?.size.x??0:0);
    sprite.y=topLeft.y;sprite.zIndex=depthY;
    if(id==='preview-hero'&&this.actorShadow&&data){
      Object.assign(this.actorShadow,contactShadowPlacement(topLeft.x+data.size.x/2,
        topLeft.y+data.size.y,depthY));
    }
    return true;
  }
  render(time:number,camera:Vec2):void{
    if(!this.initialized)return;
    for(const animation of this.animations.values()){
      const index=Math.floor(Math.max(0,time)/animation.duration)%animation.textures.length;
      if(index!==animation.lastFrame){animation.target.texture=animation.textures[index];animation.lastFrame=index;}
    }
    for(const layer of [this.terrain,this.water,this.lightLayer,this.bridge,this.objects,this.foreground]){layer.x=-camera.x;layer.y=-camera.y;}
  }
  resize(width:number,height:number):void{
    if(!this.initialized)return;
    this.app.renderer.resize(Math.max(1,Math.round(width)),Math.max(1,Math.round(height)));
  }
  get spriteCount():number{return this.sprites.size;}
  destroy():void{
    ++this.generation;
    if(this.initialized){this.app.destroy(true,{children:true});this.initialized=false;}
    this.cachedLights.clear();this.images.clear();this.sprites.clear();this.animations.clear();this.actorFrameCache.clear();this.mirrored.clear();this.actorShadow=null;this.shadowTexture=null;
  }
}
