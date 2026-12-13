# Nightward environment art

The horizon plates and vegetation atlas were generated specifically for Nightward with the built-in imagegen tool. The terrain, masonry, and bark use CC0 material scans from Poly Haven. Normal maps in this directory use the OpenGL green-channel convention. [Poly Haven license](https://polyhaven.com/license)

| Material | Source |
| --- | --- |
| abbey-floor | [cobblestone floor 09](https://polyhaven.com/a/cobblestone_floor_09) |
| forge-floor | [volcanic rock tiles](https://polyhaven.com/a/volcanic_rock_tiles) |
| forest-floor | [forest floor](https://polyhaven.com/a/forest_floor) |
| stone-wall | [castle brick broken 06](https://polyhaven.com/a/castle_brick_broken_06) |
| rusty-iron | [rusty metal 02](https://polyhaven.com/a/rusty_metal_02) |
| elder-bark | [bark brown 01 by Rob Tuytel](https://polyhaven.com/a/bark_brown_01) |
| tree-bark | [tree bark 03](https://polyhaven.com/a/tree_bark_03) |
| meadow-trail | [grass path 2](https://polyhaven.com/a/grass_path_2) |
| forest-schist | [mossy rock by Rob Tuytel](https://polyhaven.com/a/mossy_rock) |
| carved-stone | [old sandstone 02](https://polyhaven.com/a/old_sandstone_02) |

The outdoor ground materials pack tangent normals, height and roughness into one texture per surface. The forest paths and meadow bridleway both use Rob Tuytel’s Grass Path 2 scan. The modeled leaves use individual contours and color sampled from eye-candy.xyz’s Forest Floor scan. [Grass Path 2](https://polyhaven.com/a/grass_path_2) · [Forest Floor](https://polyhaven.com/a/forest_floor)

## Generated images

The common horizon brief called for a 3-to-1 cylindrical photographic background plate, a central courtyard viewpoint, distant surroundings beyond 30 meters, a horizon near the lower third, and mist along the bottom edge. The runtime wraps the image around the scene and mirrors its continuation behind the player.

- **abbey-horizon.jpg** — A majestic, crumbling medieval Benedictine abbey and enormous weather-worn gothic cloisters visible across an eerie valley under a dim silver blue stormy night sky. Distant central gothic spires and flying buttresses, sharply defined lifelike intricate chipped masonry window tracery, ragged steep slate roofs, dead trees against misty wooded hills, sparse warm amber lights behind lattice windows. Blue charcoal palette, an obscured moon behind storm cloud, moody but readable directional moonlight. Absolutely photographic and grounded, a high-budget gothic horror film shot in an actual location, never a toy or stylized graphic.
- **forge-horizon.jpg** — An enormous ancient iron foundry complex carved into jagged volcanic cliffs at night. Real industrial blast furnaces and masonry chimneys, hanging iron bridges, colossal blackened brick towers, skeletal sagging chains and slanted iron roofs. Molten iron pouring at two distant furnace mouths, rusty saffron light in a few windows, heavy layers of smoke against an ashen, nearly black indigo storm sky. Weathered machinery, nuanced brushed patina, silver rimlight, dark ember orange highlights. Cinematography of a real industrial ruin, charcoal stone, smoky rust and dim vermilion, no geometric fantasy toy shapes or cartoon lava.
- **forest-horizon.jpg** — A haunted, old-growth forest surrounding a forgotten elven sanctuary on a rainy predawn night. Photographic enormous silver-barked gnarled beeches and dark oaks twisted into a high interlocking canopy. Fog passing between layers of damp trunks, tangled vines and ferns, ruined stone lancets disappearing among the trees, a faint bluish glimmer among the branches, cold sky in gaps, no dominant center vanishing road. Detailed realistic terrestrial plant life, muted indigo, desaturated deep emerald, silver directional backlight. A real misty European forest photographed on high-end cinema camera, moody and readable. No anthropomorphic trees or people.
- **foliage.png** — Four photographic cutouts on transparency in a two-by-two atlas. The upper cells contain two irregular oak branches, the lower left contains a ground-level fern, and the lower right contains hanging ivy. The vegetation uses local geometry and alpha testing for parallax and cast shadows.

## The Rowan Guide

The original centaur sheet combines a full equine profile with front and back portraits of the guide. The copper bay coat, braid, antlers, saddle, and embroidered cape use the same source in Chrome and Unreal. The renderer wraps the head with all three views to preserve the guide’s face in profile. The source sheet is in `Web/Art/Source/rowan.jpg`, and `Tools/prepare-centaur-atlas.py` rebuilds the shared albedo with Pillow, NumPy, and SciPy.

## Starling Meadow

The built-in imagegen tool supplied original landscape and vegetation surfaces for the outdoor Adventure chapter. The Web and Unreal versions use the same game-ready images.

- **meadow-horizon.jpg** — Two opposing photographic spring highland vistas, stitched into a continuous horizon, looking across a green valley, with scattered oaks, misty rocky foothills, pale blue sky and warm early sun. The horizon stays below the middle of the plate.
- **meadow-flora.png** — A transparent four-cell botanical atlas of live oak, flowering hawthorn, meadow grasses, and branching golden buttercups.
- **meadow-turf.jpg** and **meadow-turf-normal.jpg** — Dense living grass, clover and plantain seen straight down over one square meter. A fine relief map follows the spaces between the blades.
- **meadow-sign.jpg** — A front-on, empty, dark bottle-green painted oak waymark with worn ochre-gold trim. The game paints the labels separately using each player's active controls.

The Adventure selector pairs the chosen wizard with an original imagegen landscape, `starling.webp` in Chrome and `starling.jpg` in Unreal. The meadow path leads past buttercups to two bronze lanterns at the submerged vault entrance.

- **meadow-skyline.webp** — Three isolated mature trees for the distant field boundaries, with distinct oak, birch and alder silhouettes.

The near trees in Starling Meadow and the Cursed Elvin Forest use reduced scans of [Island Tree 01](https://polyhaven.com/a/island_tree_01) and [Island Tree 02](https://polyhaven.com/a/island_tree_02) from Poly Haven, licensed CC0. Each main trunk has roughly 1,550 triangles. Fine branches and foliage are depth-projected onto intersecting cards in separate volumes, so the crown retains parallax as the player moves.

## First-person wizard hands and implements

The optional illustrated view loads the four original 1672 × 941 transparent, full-color artworks. Each image contains the wizard holding their own paired implements. Elara steadies an armillary, Orren holds an ember lantern, Ivara cups a seed focus, and Sable carries a crescent. Modeled hands are the default. Both styles are available under Settings.

The continuous hand mesh, rig weights, and base pigments come from MakeHuman's CC0 assets. Nightward blends the hand regions of its young female and middle-aged male diffuse skins before applying each wizard's complexion. MakeHuman credits Data Collection AB, Joel Palmius, and Jonas Hauquier. The posed skin also uses Jujube’s knuckle target and Mindfront’s finger, thenar and hypothenar corrections. [CC0 hand morphs](https://static.makehumancommunity.org/assets/assetpacks/hands01.html) [MakeHuman asset catalog](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)

The pores, finger flexions, palm folds, and skin color variation in `grasp-relief.jpg` and `grasp-skin.jpg` use CharMorph Vitruvian's original CC0 hand surfaces by Sean Buckley and Olaf Delgado-Friedrichs. Nightward samples the palm and dorsum separately and registers the finger wrinkles to the metacarpal and finger joints in the rest mesh. The source files are `Skin_Height.1003.exr` and `Light_Skin_Color.1003.exr` from the 4K texture set at commit `c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44`. [Source textures](https://github.com/Upliner/CharMorph-Vitruvian/tree/c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44/textures/4K) · [Author and license record](https://github.com/Upliner/CharMorph-Vitruvian/blob/c252d1fc7f00ba59d87b66b3d32fa3471fc6ee44/config.yaml)

`Tools/prepare-solid-grips.py --base-texture` produces the base atlas with the directory of input assets supplied before the option. `Tools/prepare-grasp-surfaces.py` takes that same directory, registers the source surfaces on the current grip UV islands, and bakes both 1024 × 896 maps. Its docstring lists the input filenames and conversion formats.

The solid wands, relics, sleeves, and costume ornaments are original Nightward models. Their close-up material atlas combines fabric and hide from the original costume artwork with samples of Poly Haven's CC0 bark and iron scans. The mineral inclusions come from the centers of Nightward's four original grip illustrations. `Tools/prepare-implement-surfaces.py` rebuilds both packed textures. [Bark Brown 01](https://polyhaven.com/a/bark_brown_01) · [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02)
