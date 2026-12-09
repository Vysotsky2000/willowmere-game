# Outdoor lamp register

| Bank | Interactive | Visible authored fixtures | Exclusions |
| --- | ---: | ---: | --- |
| Original west village | 27 | 28 | The right-hand lamp at Garrick’s gate belongs to the mill rescue. Its original progression still sets the glass. |
| Blackwater Row | 6 | 8 | Both lamps at the far west end of the painted stone bridge stand beyond this map’s walkable entrance. They remain part of the distant bridge painting. |

West registrations cover the 17 existing road and bridge posts, two small Lantern Tavern table lanterns, the pair flanking the tavern door, and one exterior wick each at the flower villager, healer, shop, southwest cottage, forest cottage and left side of Garrick’s gate. The library entrance pair are among the 17 road posts. The alchemist’s blue vessel and the illuminated windows belong to their existing scenes.

East registrations cover the two near stone-bridge piers, the Bell workshop steps, the watch shelter, Oren’s verge and the existing culvert fixture. The bakery window and the rescued cottage receipts retain their own progression. Ordinary street lights touch one per-character outdoorLamps entry each.

The two receiver plates are `east-village/lamp-receivers.svg` and `village-2d/lamp-receivers.svg`. Their pixels store a color coefficient and alpha for the actual pane, steps, tabletop, post or nearby pavers. The map provides the surface texture. The west painting already includes warm illumination, so its receiver reduces that light when the wick goes out. The east painting starts with cold glass and receives a local warm pass. Both are composited below the travelers. The accompanying outdoor-lamps.js files give source coordinates, contact height and texture registration.

The original Blackwater bend lighting proof in PR #511 supplies the independent rescue and wick states, a visible reaching Shade and a nearby torch action. The outdoor implementation reuses the canonical canal Shade art. The generic controller queries nearby fixtures in spatial bins and draws one cached receiver surface. Only the lamp currently changing exposure gets an additional fade pass. A failed decode, interruption or offscreen crossing leaves a lit wick available for a later walk. A restored lamp stays restored on later loops and reloads.

West street Shade appearances share the existing six-win unlock, including its legacy Witness receipt. Cinematic Scares must be on for a new west crossing. A hero can relight a previously dark, reachable wick at any win count with either preference.
