# Outdoor bank foreground inventory

The east painting uses a 1536 × 1024 source. The west bank retains the original overworld scale. Both resolve foreground at the actor’s feet and clip the actor on a small transparent surface. Visible ground, shadows and lights behind an actor come from the normal scene. The two outdoor-pieces.js manifests give the name, source and atlas rectangles, and ground-contact vertices for every packed piece.

| Bank and painted group | Earlier behavior | Candidate treatment |
| --- | --- | --- |
| Blackwater, Brina’s bakery and boarded cottage uphill | Approved two-building preview split roofs, walls, breadboard, sign and rails | Retained those cuts, wall footprints and rear paths |
| Blue ivy cottage on the opposite side of the bend | Approved revised rake, gable, three flower sprays and corner post | Retained the approved source alpha, sole alignment and individual contact transitions |
| Bridge and culvert | Separate front lantern, chimney, four rail runs and terminal post from #537 | Retained the original foreground and existing culvert light order |
| Waterfall and shutters cottages, two upper houses and gate-lane cottage | Hero could cover projected roof and wall paint | Independent silhouettes and front verge rails. Solid shutters workshop base corrected where it crossed the approach |
| Watch shelter, well and Oren’s cottage | Painted as part of the street | Separate roof, pillars, hanging bell, barrel, canopy, open well rim, bucket, cottage roof and gables. Only the exposed shelter post and cottage base gained local footprint corrections |
| Eastern culvert house and southern waterfront | Background painting | Separate east house, boarded shed, blue shed, canal store and bridge cottage roof. Water and docks beyond the authored footpaths keep their original limits |
| East fences, lamps and low planting | Some actor overlap reached the flat scene | Separate painted timber sections around the Bell wall, shutters, waterfall, watch garden, Oren’s yard and waterfront. Street fixture silhouettes and near-leaf runs on the approaches to the watch, cottage, steps, bridge, well, gate and shutters. The approved bend flowers keep three individual contacts |
| West tavern, library, alchemist, flower villager, healer, garden cottage, gardener, southwest cottage, shop and forest cottage | Vetted contours and independent physical foundations, with a foreground painting pass | Original contour registrations, foundations, doors and return points retained. Packed original-paint silhouettes remove the whole-actor depth transition |
| West public well, tavern tables, plaza bench, barrels and 17 street or bridge posts | Some fixtures reused rectangular samples or whole-paint clips | Individually cropped original silhouettes. Existing solid feet still control collision |
| West yard and paddock rails | Shared rail runs | Packed timber sections with interpolated ground contacts. Existing isolated west-garden fence, gate openings, bridge stone and mill artwork retained |
| West flower beds, low roadside plants, trees and outer forest edge | Existing plant layers and canopy depth | Retained the working plant artwork and clipped travelers at their planted soles. The inaccessible outer woodland and distant landscape remain background |

The east atlas contains 70 pieces in addition to the 14 approved lane pieces and seven earlier bridge and culvert pieces. The west atlas contains 60 pieces. Counts describe individual rendering pieces, including posts and small sprays, rather than buildings.

To extend this inventory, trace the overhang and the projected solid base separately on the original painting. Keep air between slats, leaves and piers transparent. Register the original source pixels, then set the ground-contact vertices along the base. Only change walkability where an actual support intersects the existing path. Inspect the checkerboard and walk both directions with the camera following the soles. Test the nearest door after returning from its interior.
