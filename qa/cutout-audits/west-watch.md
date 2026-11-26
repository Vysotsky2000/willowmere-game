# West Stable and West Forest optional encounters

| Artwork | Role and contact |
| --- | --- |
| `west-forest/watch-art/tackling.svg` | Losslessly embedded transparent raster. The figure ends at the four feet. Open reins, negative space below the saddle and gaps between the legs reveal the stable. |
| `west-forest/watch-art/ringward.svg` | Losslessly embedded transparent raster. Space between the raised shield, forked branches, root limbs and body reveals the forest. |

Both are encounter portraits over the current room painting. The transparent margins and internal holes can be checked on the asset gate’s checkerboard. The feet and foliage of the navigable scene continue to use the existing woodland renderer. The focused tests decode and inspect both alpha channels. Run `node --test tests/west-watch.test.mjs` and `npm run preview:cutouts`.

The phone contact sheet shows a rein placement in the stable, the loose buckles, the ward selected on a moonlit stone, and the quiet Ringward in daylight. [Game screenshots](west-watch-review.svg)
