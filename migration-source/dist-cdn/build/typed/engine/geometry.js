/** Stable projection constants verified against Willowmere Build 26. */
export const GRID = Object.freeze({ tileWidth: 96, tileHeight: 48, originX: 1500, originY: 220 });
export function project({ u, v }) { return { x: GRID.originX + (u - v) * GRID.tileWidth / 2, y: GRID.originY + (u + v) * GRID.tileHeight / 2 }; }
export function unproject({ x, y }) { const a = (x - GRID.originX) / (GRID.tileWidth / 2), b = (y - GRID.originY) / (GRID.tileHeight / 2); return { u: (a + b) / 2, v: (b - a) / 2 }; }
export function distanceToSegment(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); }
export function containsPoint(poly, p) { if (poly.length < 3)
    return false; for (let i = 0; i < poly.length; i++)
    if (distanceToSegment(p, poly[i], poly[(i + 1) % poly.length]) < 1e-8)
        return true; let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)
        inside = !inside;
} return inside; }
