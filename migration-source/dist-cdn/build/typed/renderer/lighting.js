/** Independent deterministic ground-light mask. No browser/canvas dependency.
 * Uses the same world pixels as Build 26 building footprints.
 * Output is RGBA, with zero alpha outside the light. Never writes a dark circle.
 * This is static point-light occlusion for the *preview*, not final PBR lighting.
 */
export function segmentsIntersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const denom = rx * sy - ry * sx;
    if (Math.abs(denom) < 1e-8)
        return false; // collinear rays do not block whole surface
    const qx = c.x - a.x, qy = c.y - a.y;
    const t = (qx * sy - qy * sx) / denom;
    const u = (qx * ry - qy * rx) / denom;
    return t > 1e-5 && t < 1 - 1e-5 && u >= 0 && u <= 1;
}
function pointInPolygon(pt, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i], b = polygon[j];
        if (((a.y > pt.y) !== (b.y > pt.y)) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x)
            inside = !inside;
    }
    return inside;
}
/** Ray blocked by a wall between source and ground sample, not beyond it. */
export function rayOccluded(from, to, blockers) {
    for (const poly of blockers) {
        if (poly.length < 3)
            continue;
        if (pointInPolygon(from, poly))
            continue; // source inside its owner's wall: avoid false blackout
        if (pointInPolygon(to, poly))
            return true;
        for (let i = 0; i < poly.length; i++) {
            if (segmentsIntersect(from, to, poly[i], poly[(i + 1) % poly.length]))
                return true;
        }
    }
    return false;
}
/** Soft penumbra from 3 slightly displaced rays; no round opaque boundary. */
export function lightAt(light, world) {
    const dx = (world.x - light.position.x) / light.radius;
    const dy = (world.y - light.position.y) / (light.radius * .68);
    const r2 = dx * dx + dy * dy;
    if (r2 >= 1)
        return 0;
    let weight = Math.pow(Math.max(0, 1 - r2), 2.2) * light.intensity;
    // A window lights the path OUTSIDE the wall, not an artificial circular halo
    // beneath the whole house. Smooth angular penumbra prevents visible wedges.
    if (light.direction && light.coneHalfAngle !== undefined) {
        const length = Math.hypot(world.x - light.position.x, world.y - light.position.y);
        if (length > 1e-5) {
            const directionLength = Math.hypot(light.direction.x, light.direction.y);
            const alignment = ((world.x - light.position.x) * light.direction.x + (world.y - light.position.y) * light.direction.y) / (length * directionLength);
            const outer = Math.cos((light.coneHalfAngle + 12) * Math.PI / 180);
            const inner = Math.cos(Math.max(0, light.coneHalfAngle - 12) * Math.PI / 180);
            const t = Math.max(0, Math.min(1, (alignment - outer) / (inner - outer)));
            weight *= t * t * (3 - 2 * t);
        }
    }
    const obstacles = light.occluders ?? [];
    if (!obstacles.length)
        return weight;
    const to = world, src = light.position;
    const offset = 2.5;
    const visibility = [{ x: src.x, y: src.y }, { x: src.x - offset, y: src.y + offset }, { x: src.x + offset, y: src.y - offset }]
        .reduce((n, origin) => n + (rayOccluded(origin, to, obstacles) ? 0 : 1), 0) / 3;
    return weight * visibility;
}
export function rasterizeLight(light, resolution = 96) {
    if (!Number.isInteger(resolution) || resolution < 8 || resolution > 256)
        throw new Error('Invalid light resolution');
    const rgba = new Uint8ClampedArray(resolution * resolution * 4);
    const red = (light.color >>> 16) & 255, green = (light.color >>> 8) & 255, blue = light.color & 255;
    for (let y = 0; y < resolution; y++)
        for (let x = 0; x < resolution; x++) {
            const px = light.position.x + ((x + .5) / resolution - .5) * light.radius * 2;
            const py = light.position.y + ((y + .5) / resolution - .5) * light.radius * 2;
            const alpha = lightAt(light, { x: px, y: py });
            const index = (y * resolution + x) * 4;
            rgba[index] = red;
            rgba[index + 1] = green;
            rgba[index + 2] = blue;
            rgba[index + 3] = Math.round(255 * alpha);
        }
    return { width: resolution, height: resolution, rgba };
}
/** Build once per source revision. Identity covers occluders and intensity. */
export function lightFingerprint(light) {
    return JSON.stringify([light.id, light.position.x, light.position.y, light.radius, light.intensity, light.color, light.direction ?? null, light.coneHalfAngle ?? null, light.occluders ?? []]);
}
