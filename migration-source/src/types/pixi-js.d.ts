/** Compile-only declaration used when npm is unavailable.
 * The CDN preview imports the real PixiJS v8 distribution at runtime.
 * This is NOT an implementation of PixiJS and does not validate its APIs.
 */
declare module 'pixi.js' {
  const PIXI: any;
  export = PIXI;
}
