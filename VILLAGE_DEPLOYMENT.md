Village v4 integration

Existing repository revision: 635f434. Existing test homepage retained at /test-grounds.html; preserved full RPG restored at / with a village link. /classic/ is unchanged. Village uses the supplied master illustration and collision mask, has no save access, and requires no CDN.

Fixes: walkable bridge spawn; zero-length segment checks; collision-safe connection from endpoints to A* lattice; camera clamps to map edges and tap transforms follow camera.

QA: 26 collision-checked endpoint routes across bridge, square, upper stairs, gate, doorways and dock; off-route blocking; 393x852 browser load, walking and zoom. This illustration study retains a simple marker avatar and has no elevation or foreground occlusion layers.
