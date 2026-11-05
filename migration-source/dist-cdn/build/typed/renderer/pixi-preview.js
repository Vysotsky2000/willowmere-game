/** Standalone, read-only Vite experiment. This never imports / modifies Build26 gameplay. */
import * as PIXI from 'pixi.js';
import { PixiWorldPreview } from './pixi-world.js';
import { decodeRaster, worldToCell, cellToWorld, findRoute, smoothRoute, roadSafe } from '../engine/navigation.js';
import { captureLegacyHero, facingFromVector } from '../engine/legacy-state-bridge.js';
async function loadJson(url, signal) {
    const response = await fetch(url, { signal });
    if (!response.ok)
        throw new Error(`Preview asset unavailable (${response.status}): ${url}`);
    return response.json();
}
export async function start(options = {}) {
    const signal = options.signal;
    const checkAbort = () => { if (signal?.aborted)
        throw new DOMException('GPU preview cancelled', 'AbortError'); };
    checkAbort();
    const host = document.getElementById('stage');
    const status = document.getElementById('status');
    options.onProgress?.('Loading village map and collision grid…');
    const [scene, navSource] = await Promise.all([
        loadJson('/preview/scene-build26.json', signal),
        loadJson('/preview/navigation-build26.json', signal),
    ]);
    checkAbort();
    // A valid JSON scene can still be visually empty if an export silently drops
    // the buildings or bridge. Reject incomplete snapshots before allocating GPU
    // textures, rather than showing another Build25-like empty village.
    const required = ['preview-hero', 'bridge-back', 'bridge-front', 'tavern', 'smith', 'alchemist', 'stable'];
    const ids = new Set(scene.sprites.map(item => item.id));
    const missing = required.filter(id => !ids.has(id));
    const scenery = scene.sprites.filter(item => item.layer === 'scenery').length;
    if (missing.length || scenery < 50)
        throw new Error(`Incomplete village scene: missing ${missing.join(', ') || 'scenery'} (${scenery} scenery sprites)`);
    const nav = decodeRaster(navSource);
    const renderer = new PixiWorldPreview(PIXI);
    try {
        options.onProgress?.('Starting WebGL renderer…');
        await renderer.initialize(host, window.innerWidth, window.innerHeight);
        checkAbort();
        await renderer.setSnapshot(scene, { signal, onProgress: (loaded, total) => {
                if (!signal?.aborted)
                    options.onProgress?.(`Decoding village artwork ${loaded}/${total}…`);
            } });
        checkAbort();
    }
    catch (error) {
        renderer.destroy();
        throw error;
    }
    const hero = scene.sprites.find(e => e.id === 'preview-hero');
    if (!hero) {
        renderer.destroy();
        throw new Error('Build26 preview hero missing');
    }
    let actor = { x: hero.worldPosition.x + hero.size.x / 2, y: hero.depthY };
    let camera = { x: actor.x - window.innerWidth / 2, y: actor.y - window.innerHeight / 2 };
    // If integrated beside the old game later, the legacy world is authoritative.
    // The preview only reads its state; it must never move its player or save.
    const observedOwner = window.MQ;
    let route = [], targetIndex = 0, dragging = false, dragged = false;
    let walked = 0, facing = 'se';
    let fromX = 0, fromY = 0, downX = 0, downY = 0, last = 0;
    const report = (message) => { status.textContent = `${renderer.spriteCount} sprites · ${message}`; };
    report('Tap the road to walk; drag to inspect · preview only');
    window.__mqGPU = { ready: true, sceneCount: renderer.spriteCount };
    function tapToWalk(px, py) {
        if (observedOwner)
            return; // Never issue a second gameplay command.
        const goal = { x: px + camera.x, y: py + camera.y };
        const waypoints = findRoute(nav, worldToCell(actor, nav), worldToCell(goal, nav));
        if (waypoints.length < 2) {
            report('Path blocked or destination already reached');
            return;
        }
        // Follow a collision-checked polyline instead of turning at every 1/4-cell
        // A* waypoint. This removes the small zigzag on bridge approaches without
        // allowing shortcuts through buildings or off the protected village road.
        const smooth = smoothRoute(nav, waypoints);
        route = smooth.slice(1).map(p => cellToWorld(p, nav));
        targetIndex = 0;
        const safe = roadSafe(nav, waypoints[waypoints.length - 1]);
        report(`Walking ${smooth.length - 1} smooth segments · ${safe ? 'safe village road' : 'wilderness'} (no encounters in this preview)`);
    }
    host.addEventListener('pointerdown', event => {
        if (event.button !== 0)
            return;
        dragging = true;
        dragged = false;
        fromX = downX = event.clientX;
        fromY = downY = event.clientY;
        host.setPointerCapture(event.pointerId);
    });
    host.addEventListener('pointermove', event => {
        if (!dragging)
            return;
        if (Math.hypot(event.clientX - downX, event.clientY - downY) > 9)
            dragged = true;
        if (dragged) {
            camera = { x: camera.x - (event.clientX - fromX), y: camera.y - (event.clientY - fromY) };
            route = [];
        }
        fromX = event.clientX;
        fromY = event.clientY;
    });
    host.addEventListener('pointerup', event => {
        if (!dragging)
            return;
        dragging = false;
        if (!dragged)
            tapToWalk(event.clientX, event.clientY);
    });
    host.addEventListener('pointercancel', () => dragging = false);
    const move = (dt) => {
        const observed = observedOwner && captureLegacyHero(observedOwner);
        if (observed) {
            actor = observed.feet;
            renderer.setSpriteAtlasFrame('preview-hero', observed.frame, observed.mirror);
            renderer.moveSprite('preview-hero', observed.spriteTopLeft, observed.depthY);
            return;
        }
        let moved = 0;
        let remaining = Math.min(.06, dt) * 85; // original iso world pixels per second
        while (remaining > 0 && targetIndex < route.length) {
            const next = route[targetIndex];
            const dist = Math.hypot(next.x - actor.x, next.y - actor.y);
            if (dist < .001) {
                targetIndex++;
                continue;
            }
            const dx = next.x - actor.x, dy = next.y - actor.y;
            // Derive facing from the motion vector BEFORE stepping. When a step
            // finishes exactly on a waypoint, the old code read (0,0) and briefly
            // changed the hero to southeast, producing visible animation flicker.
            facing = facingFromVector(dx, dy, facing);
            const step = Math.min(remaining, dist);
            actor = { x: actor.x + dx / dist * step, y: actor.y + dy / dist * step };
            remaining -= step;
            moved += step;
            if (step >= dist - .001)
                targetIndex++;
        }
        if (targetIndex >= route.length)
            route = [];
        walked += moved;
        const pose = captureLegacyHero({ s: { started: true, worldVersion: 6, worldX: actor.x, worldY: actor.y },
            explore: { moving: moved > 0, facing, walked } });
        renderer.setSpriteAtlasFrame('preview-hero', pose.frame, pose.mirror);
        renderer.moveSprite('preview-hero', pose.spriteTopLeft, pose.depthY);
    };
    window.addEventListener('resize', () => { renderer.resize(window.innerWidth, window.innerHeight); camera = { x: actor.x - window.innerWidth / 2, y: actor.y - window.innerHeight / 2 }; });
    let alive = true;
    function frame(time) {
        if (!alive)
            return;
        if (last > 0)
            move((time - last) / 1000);
        last = time;
        // Follow the moving hero only when walking, not while the user is inspecting.
        if ((route.length || observedOwner) && !dragging)
            camera = { x: actor.x - window.innerWidth / 2, y: actor.y - window.innerHeight / 2 };
        renderer.render(time, camera);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.addEventListener('pagehide', () => { alive = false; renderer.destroy(); }, { once: true });
}
