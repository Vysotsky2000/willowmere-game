# Willowmere 2D — illustrated-road survey

The player's automatic route follows image-measured road centrelines; the D-pad remains free movement within the safe walkable surface.

## Reproduce the survey

From the Site checkout root (requires Python, Pillow, NumPy, SciPy, scikit-learn):

1. `python tools/map/road_surface_survey.py` produces a pixel-wise road-material probability field, trained on small labeled patches of this exact village painting. This is **independent of** the route graph.
2. `python tools/map/refine_road_centerlines.py` measures cross-road extents, fits smooth corrections with an explicit displacement budget, anchors shared graph junctions, and writes `dist/village-2d/road-centerlines-v1.js`.
3. Run the local Site preview. On `/village-2d/`, inspect `#world.dataset` to confirm zero invalid segments, all destination/pair routes connected, and `directBankPass=true`.
4. Switch on **Paths** in the page and visually inspect all lanes at multiple zoom levels. The independent classifier cannot always distinguish painted stones from parapets, roofs, rocks, or grass in lamp shadows. Collision constraints and a few bounded, locally locked sections are therefore essential.

The classifier is not a replacement for a proper terrain-label layer. The 2D master illustration lacks separate road and obstacle layers; deriving their mathematically exact boundaries is not possible from RGB alone. The survey is a reproducible, image-grounded approximation, and areas that fail physical collision checks retain their hand-verified route positions.

The west-bank to garden-bank connection passes north of the bridge's upper parapet, rather than crossing its masonry. Keep that connection and both bridge railings physically solid in future edits.

## Foreground art and path geometry

- Do not enlarge a tree's collision polygon to encompass its foliage. The riverbank pines now collide at the *trunk base*, while the needles are composited over the moving sprite using a constrained blue-green pixel mask. This permits the route to remain on the painted road beneath overhanging branches.
- Cherry foliage is similarly extracted from the original lit illustration using a pink-petal mask, while white ground flowers are excluded.
- Lantern foreground clipping is a narrow, lamp-shaped silhouette. Never use a broad rectangle around a lamp: this duplicates unrelated flowers in front of the character. The original painting remains unmodified.
- A hand-traced bridge parapet can cover the sprite only when the sprite stands on the path *behind* the rail; it must not cover a sprite on the bridge deck.
