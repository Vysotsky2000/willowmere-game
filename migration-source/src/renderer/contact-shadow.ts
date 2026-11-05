/** A small, physically local foot-contact shadow, not a building-sized halo.
 * The shadow is a reusable 48x20 RGBA texture, drawn on the ground/bridge deck
 * immediately beneath the actor's feet.  No world-sized render targets.
 */
export interface ContactShadowPixels {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray;
}

export function rasterizeContactShadow(width=48,height=20):ContactShadowPixels {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<8||width>128||height>64)
    throw new Error('Invalid contact shadow dimensions');
  const rgba=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const dx=((x+.5)/width-.5)*2;
    const dy=((y+.5)/height-.5)*2;
    const d2=dx*dx+dy*dy;
    // Smooth, bounded penumbra: a narrow soft shadow with no rectangular edge.
    const edge=Math.max(0,1-d2);
    const alpha=0.31*Math.exp(-2.4*d2)*edge*edge;
    const i=(y*width+x)*4;
    rgba[i]=8;rgba[i+1]=14;rgba[i+2]=17;
    rgba[i+3]=Math.round(255*alpha);
  }
  return {width,height,rgba};
}

/** World-space shadow position follows the *visible* feet, not the projected
 * ground plane. On a hill the actor's artwork is raised by heightAt(feet),
 * whereas depth sorting still uses its unraised ground-depth coordinate.
 * Keeping these independent prevents a shadow from floating below the boots
 * while preserving correct roof/parapet occlusion. A two-argument call is
 * compatible with flat terrain, including the current bridge deck.
 */
export function contactShadowPlacement(feetX:number,visualFeetY:number,depthY=visualFeetY,width=48,height=20){
  return {x:feetX-width/2,y:visualFeetY-height/2+1,width,height,zIndex:depthY-0.25};
}
