/** A small, physically local foot-contact shadow, not a building-sized halo.
 * The shadow is a reusable 48x20 RGBA texture, drawn on the ground/bridge deck
 * immediately beneath the actor's feet.  No world-sized render targets.
 */
export interface ContactShadowPixels {
    readonly width: number;
    readonly height: number;
    readonly rgba: Uint8ClampedArray;
}
export declare function rasterizeContactShadow(width?: number, height?: number): ContactShadowPixels;
/** World-space shadow position follows the *visible* feet, not the projected
 * ground plane. On a hill the actor's artwork is raised by heightAt(feet),
 * whereas depth sorting still uses its unraised ground-depth coordinate.
 * Keeping these independent prevents a shadow from floating below the boots
 * while preserving correct roof/parapet occlusion. A two-argument call is
 * compatible with flat terrain, including the current bridge deck.
 */
export declare function contactShadowPlacement(feetX: number, visualFeetY: number, depthY?: number, width?: number, height?: number): {
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
};
