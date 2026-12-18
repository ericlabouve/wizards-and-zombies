# Astra’s World in Blender

Both halves are Nightward WebGL captures. The left uses the character art immediately before the Blender pass, including the new undead variants. The right uses the same pose and lens with the new geometry and rig attachments. Compare the curve of a wing at combat distance, then the eyes, seams and crown in close-up.

![The Syzygy, before and after](4-0.jpg)

![The Last Hour, before and after](keeper.jpg)

[The Astronomer’s mask](astronomer.jpg) · [Rime’s skull and armor](rime.jpg)

| Encounter | First crossing | Second crossing |
| --- | --- | --- |
| Bell Prior | [Living](1-0.jpg) | [Returned](1-1.jpg) |
| Sirocco | [Living](2-0.jpg) | [Returned](2-1.jpg) |
| Asterion | [Living](3-0.jpg) | [Returned](3-1.jpg) |
| The Syzygy | [Living](4-0.jpg) | [Returned](4-1.jpg) |
| Last Astronomer | [Living](5-0.jpg) | [Returned](5-1.jpg) |
| The Last Hour and Rime | [Living](6-0.jpg) | [Returned](6-1.jpg) |
| Ink Regent | [Living](8-0.jpg) | [Returned](8-1.jpg) |
| Glass Newt | [Living](9-0.jpg) | [Returned](9-1.jpg) |

## Editing

[Art/Astra](../../../Art/Astra/Court.blend) contains four editable Blender 5.3.1 files. Court holds masks, armor, bells and the frost lizard’s fittings. Beasts contains the mirrored ornaments. Noon holds the regional keepsakes. Garden contains the willow, fern and lily for the recovery. Keep the named collections and attachment origins. Browser code still controls rig motion, ground contact, skinning, lighting, particles and material changes. The four browser meshes are checked in, so players and the server need no Blender install.

With Blender on your path, run the matching export from the project root after saving edits. Omitting the export argument **regenerates the master from the Python design** and can overwrite hand edits.

```sh
blender -b Art/Astra/Court.blend --python-exit-code 1 -P Tools/Blender/court.py -- --export-only
blender -b Art/Astra/Beasts.blend --python-exit-code 1 -P Tools/Blender/beasts.py -- export
blender -b Art/Astra/Noon.blend --python-exit-code 1 -P Tools/Blender/world.py -- --export-only
blender -b Art/Astra/Garden.blend --python-exit-code 1 -P Tools/Blender/garden.py -- --export-only
npm run build
```

## Comparing future passes

Before editing, save a copy of the current Web folder under a separate directory such as .web-build/before. The following commands use that folder for the left side. Use a baseline with compatible actor interfaces. Keep node_modules reachable from both versions. The viewer works offline and allows synchronized orbit, pan, zoom, close-ups and wireframe. The triangle counter includes visible effects in that pose.

```sh
node Tools/Blender/gallery.mjs .web-build/before
node Tools/Blender/checkGallery.mjs
node Tools/verify-astra-models.mjs .web-build/before
node Tools/prepare-benchmark.mjs
node Tools/Blender/stages.mjs
blender -b --factory-startup --python-exit-code 1 -P Tools/Blender/review.py
```

Open .web-build/BlenderReview.html to compare. The optional .web-build/studies/Review.blend is a static geometry inspection of 16 poses and four stage samples. It excludes shader effects and instanced details. Edit the original collections for production changes.
