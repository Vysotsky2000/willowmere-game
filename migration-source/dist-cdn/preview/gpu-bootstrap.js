/** Willowmere GPU preview launcher.
 * Does not import PixiJS until an actual WebGL2 context has been confirmed.
 * In the absence of WebGL, a working Canvas2D walking preview is selected.
 * It never reads or writes game progress.
 */
const status = document.getElementById('status');
const startMark = (kind, message) => {
  window.__mqRenderer = { mode: kind, detail: message };
  if (status) status.textContent = message;
};
function toCanvas(reason) {
  startMark('fallback', `Opening the Canvas walking demo (${reason})…`);
  const url = new URL('./canvas-proof.html', location.href);
  url.searchParams.set('fallback', reason);
  location.replace(url.href);
}
function hasWebGL2() {
  const c = document.createElement('canvas');
  try {
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false, antialias: false });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
const GPU_IMPORT_TIMEOUT_MS = 10000;
const GPU_SCENE_TIMEOUT_MS = 30000;
async function withTimeout(task, maxMs, reason) {
  let timer;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(reason)), maxMs); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function loadGPU() {
  if (!hasWebGL2()) return toCanvas('no-webgl');
  startMark('loading', 'WebGL2 supported · loading PixiJS…');
  // Prevent an unavailable CDN from making the screen appear hung indefinitely.
  // A still-pending import cannot create a renderer because start() is never called.
  const abort = new AbortController();
  try {
    const module = await withTimeout(import('../build/typed/renderer/pixi-preview.js'),
      GPU_IMPORT_TIMEOUT_MS,'GPU module download timed out');
    if (typeof module.start !== 'function') throw new Error('GPU entry point missing');
    // Timeout covers map fetch, Pixi app initialization, and texture decoding.
    // On failure, abort the in-progress scene before leaving the page so a late
    // texture response cannot install a stale GPU scene behind the Canvas demo.
    await withTimeout(module.start({signal:abort.signal,
      onProgress:message=>{if(!abort.signal.aborted)startMark('loading',message);}}),
      GPU_SCENE_TIMEOUT_MS,'GPU scene loading timed out');
    startMark('gpu', 'PixiJS WebGL · tap roads to walk · drag to pan');
  } catch (err) {
    abort.abort();
    console.warn('Willowmere GPU preview unavailable; using Canvas2D:', err);
    toCanvas('gpu-load-failed');
  }
}
loadGPU();
