# West Stable and the western forest

The lane sign opens a separate stable yard. The western gate opens the forest. Each scene uses the hero’s feet for both movement and depth.

| Asset | Layer and inspection |
|---|---|
| `west-forest/forest-art/scene-raster.json` | Fixed scene. The split oak, hut, glade and slate pool use the reviewed forest painting. |
| `west-forest/stable-art/scene-raster.json` | Fixed scene. Three stalls face the open yard. |
| `west-forest/bridle-sign.svg` | Raised cutout. Only the plank, horseshoe, post and lamp are visible. The village blocks the post’s foot. |
| `west-forest/pony.svg` | Actor cutout. Air shows through the legs and around the mane and tail. Physical contact uses a shallow ellipse at the hooves. |
| `west-forest/west-rail.svg` | Raised cutout from the west paddock rail. The two boards and four posts retain the paint from the yard. The space below and between the boards is transparent. |
| `west-forest/east-rail.svg` | Raised cutout from the east paddock rail. Its foot line follows the rise towards the eastern post. |
| `west-forest/lower-west-rail.svg`, `west-forest/lower-east-rail.svg` | Original timber from the two rails south of the road, with transparent space between and below the boards. Contact follows the post feet. |
| `west-forest/interior-art/scene-raster.json` | Original 1536 × 1024 room painting at the same scale as the yard. |
| `west-forest/inner-left-door.svg`, `west-forest/inner-right-door.svg` | The painted open leaves at the threshold. Their lower edges define angled contact lines. |
| `west-forest/inner-west-stall.svg`, `west-forest/inner-middle-stall.svg`, `west-forest/inner-east-stall.svg` | Rear stall boards and posts cover the bodies of horses standing inside the stalls. The aisle is always behind the player. |
| `west-forest/fork-pines.svg` | Raised needle pixels at the fork into the fern glade. Transparent gaps expose the underlying scene and any actor behind the branches. |
| `west-forest/moonlit-art/scene-raster.json` | Optional lighting for the same forest map. |
| `west-forest/fork-pines-moonlit.svg` | The existing pine alpha with needle colors sampled from the moonlit map at (438, 444). |

The ground, hoofprints, and baked shadows are drawn before the actors. Only the transparent object images are eligible for a later pass.
