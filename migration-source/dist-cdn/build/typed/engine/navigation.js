import { project, unproject } from './geometry.js';
export function decodeRaster(src) {
    if (src.version !== 26 || src.step !== .25 || src.width !== 121 || src.height !== 121)
        throw new Error('Wrong Build26 navigation schema');
    const decode = (data) => {
        const raw = atob(data);
        if (raw.length !== src.width * src.height)
            throw new Error('Invalid collision length');
        return Uint8Array.from(raw, c => c.charCodeAt(0));
    };
    return { step: src.step, width: src.width, height: src.height, walkable: decode(src.walkable), safeRoad: decode(src.safeRoad) };
}
export const worldToCell = (point, nav) => {
    const { u, v } = unproject(point);
    return { x: Math.round(u / nav.step), y: Math.round(v / nav.step) };
};
export const cellToWorld = (point, nav) => project({ u: point.x * nav.step, v: point.y * nav.step });
export function walkable(nav, p) {
    return p.x >= 0 && p.y >= 0 && p.x < nav.width && p.y < nav.height && nav.walkable[p.y * nav.width + p.x] === 1;
}
export function roadSafe(nav, p) {
    return walkable(nav, p) && nav.safeRoad[p.y * nav.width + p.x] === 1;
}
/** Correctly snap clicks on a roof/wall back onto a physically standable point. */
export function nearestStandable(nav, p, radius = 6) {
    if (walkable(nav, p))
        return p;
    for (let r = 1; r <= radius; r++)
        for (let y = -r; y <= r; y++)
            for (let x = -r; x <= r; x++) {
                if (Math.max(Math.abs(x), Math.abs(y)) !== r)
                    continue;
                const at = { x: p.x + x, y: p.y + y };
                if (walkable(nav, at))
                    return at;
            }
    return null;
}
/** Check a straight segment in the quarter-cell Build26 collision raster.
 * Sampling at 1/8 of a grid cell prevents a smoothed path from stepping
 * through a wall, a bridge rail or the river. At diagonal grid transitions
 * BOTH adjacent cells must also be free, just as in A* itself.
 */
export function canTraverseSegment(nav, a, b, stayOnRoad = false) {
    const allowed = (p) => stayOnRoad ? roadSafe(nav, p) : walkable(nav, p);
    if (!allowed(a) || !allowed(b))
        return false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 8));
    let previous = a;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const cell = { x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t) };
        if (!allowed(cell))
            return false;
        const dx = cell.x - previous.x, dy = cell.y - previous.y;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1)
            return false;
        if (dx && dy && (!allowed({ x: previous.x + dx, y: previous.y }) || !allowed({ x: previous.x, y: previous.y + dy })))
            return false;
        previous = cell;
    }
    return true;
}
/** Remove short raster zigzags without cutting through architecture or water.
 * Preserve the original paved-road preference: a run of safe-road cells can
 * only be simplified along other safe-road cells. Keep short segments (10
 * quarter cells maximum) so village turns and landmarks remain legible.
 */
export function smoothRoute(nav, path, maxSpan = 10) {
    if (path.length <= 2)
        return [...path];
    const result = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
        let far = i + 1;
        let allRoad = roadSafe(nav, path[i]);
        const limit = Math.min(path.length - 1, i + Math.max(1, Math.floor(maxSpan)));
        for (let j = i + 1; j <= limit; j++) {
            allRoad = allRoad && roadSafe(nav, path[j]);
            if (canTraverseSegment(nav, path[i], path[j], allRoad))
                far = j;
        }
        result.push(path[far]);
        i = far;
    }
    return result;
}
/** A* routing uses real Build26 collision; diagonal corner-cutting is forbidden.
 * Safe paved routes have a small preference but do not allow cutting through a wall.
 */
export function findRoute(nav, start, destination) {
    const source = nearestStandable(nav, start, 4), target = nearestStandable(nav, destination, 6);
    if (!source || !target)
        return [];
    const size = nav.width * nav.height, index = (p) => p.y * nav.width + p.x;
    const goal = index(target), initial = index(source);
    const came = new Int32Array(size).fill(-1), g = new Float64Array(size).fill(Infinity);
    const done = new Uint8Array(size);
    const q = [];
    const put = (id, priority) => { q.push([id, priority]); let i = q.length - 1; while (i > 0) {
        let j = (i - 1) >> 1;
        if (q[j][1] <= q[i][1])
            break;
        [q[i], q[j]] = [q[j], q[i]];
        i = j;
    } };
    const take = () => { const top = q[0]; const last = q.pop(); if (q.length) {
        q[0] = last;
        let i = 0;
        while (true) {
            let j = i * 2 + 1;
            if (j >= q.length)
                break;
            if (j + 1 < q.length && q[j + 1][1] < q[j][1])
                j++;
            if (q[i][1] <= q[j][1])
                break;
            [q[i], q[j]] = [q[j], q[i]];
            i = j;
        }
    } return top[0]; };
    const heuristic = (x, y) => Math.hypot(target.x - x, target.y - y);
    g[initial] = 0;
    put(initial, heuristic(source.x, source.y));
    while (q.length) {
        const cur = take();
        if (done[cur])
            continue;
        done[cur] = 1;
        if (cur === goal) {
            const result = [];
            for (let i = cur; i !== -1; i = came[i])
                result.push({ x: i % nav.width, y: Math.floor(i / nav.width) });
            return result.reverse();
        }
        const x = cur % nav.width, y = Math.floor(cur / nav.width);
        for (const dy of [-1, 0, 1])
            for (const dx of [-1, 0, 1]) {
                if (!dx && !dy)
                    continue;
                const nx = x + dx, ny = y + dy, next = { x: nx, y: ny };
                if (!walkable(nav, next))
                    continue;
                if (dx && dy && (!walkable(nav, { x: nx, y }) || !walkable(nav, { x, y: ny })))
                    continue;
                const nid = index(next);
                if (done[nid])
                    continue;
                const cost = (dx && dy ? Math.SQRT2 : 1) * (roadSafe(nav, next) ? .91 : 1);
                const candidate = g[cur] + cost;
                if (candidate < g[nid]) {
                    g[nid] = candidate;
                    came[nid] = cur;
                    put(nid, candidate + heuristic(nx, ny) * .88);
                }
            }
    }
    return [];
}
export function heightAt(point) {
    const { u, v } = unproject(point);
    function hill(cu, cv, ru, rv, h) { const d = ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2; return d < 1 ? h * (1 - d) ** 2 : 0; }
    return hill(7, 9.5, 4, 2.4, 36) + hill(23, 7, 4, 4, 23);
}
