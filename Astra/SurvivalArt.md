# Native survival art

Vesper Abbey, Mount Pyre and the Cursed Elvin Forest share one simulation with the browser game. Their native scene assembly lives in [SurvivalWorld.inl](Source/Astral/SurvivalWorld.inl). The client animates its own meshes from the current simulation state. Foliage, wing flutter, airborne ash and birds never advance the gameplay random stream.

## Working with the masters

The compiled game uses the checked-in assets. Artists rebuilding them should start at the project root with the project’s Node dependencies installed through `npm ci`. The following commands use Blender 5.3.1.

```sh
blender="$HOME/Applications/Blender 5.3.1.app/Contents/MacOS/Blender"
for source in survival glade_mesh vesper pyre portals pickups survivalboss; do
    "$blender" -b -t 3 --python-exit-code 1 -P "Astra/Art/$source.py" || exit 1
done
```

Each script writes its master to `Astra/Art` and geometry to `Astra/Content/AstraData`. Regenerating overwrites the corresponding master. Save hand edits separately or incorporate them into the source scripts first.

| Master | Contents |
|---|---|
| [survival.blend](Art/survival.blend) | 70 sections for terrain, buildings, atmosphere, gates and fallback trees. The script also exports 18 distance variants. |
| [vesper.blend](Art/vesper.blend) | Six sections for the Abbey’s stone gate arch, gilt seals, flagstones and three ivy drapes. |
| [pyre.blend](Art/pyre.blend) | Five lava spillways and their basalt flues, plus the recessed caldera pool. |
| [glade.blend](Art/glade.blend) | Two scanned trunks with 141 depth-separated leaf panels between them, plus curved ferns. The crowns use alpha masking and independent wind weights. |
| [portals.blend](Art/portals.blend) | 14 sections for lair doors, hoard, reliquaries, nests and breach stones. The surface of each mirror is animated by [PortalArt.inl](Source/Astral/PortalArt.inl). |
| [pickups.blend](Art/pickups.blend) | 18 sections for treasure, altars, shards and wards, including an animated chest review. |
| [survivalboss.blend](Art/survivalboss.blend) | 267 sections across four dragon and four tree rigs. Blender exports the rigid joints to [SurvivalBind.inl](Source/Astral/SurvivalBind.inl) and four weighted skins to `survivalboss.skin`. |

The [browser sculpt extractor](Art/survivalboss.mjs) uses the original rest meshes. Blender recuts the sails, bakes scale texture and bark, and adds the heraldry, armor and detailed scutes. [SurvivalBosses.inl](Source/Astral/SurvivalBosses.inl) assembles these pieces and poses the joints. [SurvivalGesture.inl](Source/Astral/SurvivalGesture.inl) handles head tracking, eyelids, jaw tissue, wing tension, tail follow-through, ward gestures and the uprooting ritual.

## Rebuilding materials

[Web/Art/Sources.md](../Web/Art/Sources.md) identifies the original CC0 Poly Haven Island Tree scans, tree bark and generated foliage atlas. [glade_mesh.py](Art/glade_mesh.py) uses the original indexed trunk scans and crown panel data. Assigning a painted canopy to a single plane would lose the parallax between branches.

On macOS, prepare the PNG import sources, then run the Unreal Editor Python script with the editor scripting and Python plugins enabled. The foliage and Abbey scripts reuse existing imported atlas assets. The Pyre script reimports its generated masks and source rock textures on every run. When changing the photographic sources, reimport their corresponding textures in the editor.

```sh
bash Astra/Art/glade_atlas.sh
engine="${UE_ROOT:-/Users/Shared/Epic Games/UE_5.7}/Engine"
for shader in glade abbey pyre_material; do
    env -u DEVELOPER_DIR "$engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" \
        "$PWD/Astra/Astral.uproject" -nullrhi -nosplash -NoLoadStartupPackages \
        -ExecutePythonScript="$PWD/Astra/Art/$shader.py" -EnablePlugins=PythonScriptPlugin \
        -unattended -NoP4 -NoSound -stdout -FullStdOutLogOutput || exit 1
done
```

Wait for `ASTRA_READY_GladeLeaves`. The script saves `GladeOak`, `GladePine`, `GladeFern` and `M_GladeLeaves` under `/Game/AstralArt`. Run `bash Astra/build.sh full` to cook the material and package the client. The wind phase follows the visual clock, so it freezes on pause. Reduced motion leaves the branches motionless. If the installed build lacks the foliage material, the forest uses the sculpted Blender canopy instead.

[abbey.py](Art/abbey.py) logs `ASTRA_READY_AbbeyStone` and `ASTRA_READY_AbbeyHorizon`. It imports the original Web/Art cobble, broken brick and old sandstone scans, the matching normal maps and the Nightward panorama. The material samples albedo and relief once per pixel. The world-aligned mapping holds a fixed course height across scaled columns, other masonry and distance switches. The simulated gate remains five metres wide and the hanging plants share the forest’s wind and motion settings. Launch with `-PlainAbbey` for the previous geometry and materials.

[pyre.py](Art/pyre.py) calls [pyre_fields.py](Art/pyre_fields.py) to bake route wear and heat into the green and red channels of a linear 2048² terrain atlas. The paths curve around the same basalt columns as in [mountPyre.js](../Web/mountPyre.js). A matching 256² tile supplies turbulent flow for the molten pool and five western and northern cascades. [pyre_material.py](Art/pyre_material.py) creates PyreLand, PyreFall and PyrePool. The crust on the summit plug brightens before impact, then falls away when Big Pappa emerges. Launch with `-PlainPyre` for the original fissure geometry.

## Validation

```sh
python3 Astra/Tests/survival_art.py
c++ -std=c++17 -O2 Astra/Tests/RealmContacts.cpp -o /tmp/realm-contacts
/tmp/realm-contacts
```

The asset audit checks every triangle index, rig parent, wing seam, UV mask, source texture copy and distance reduction. In the Abbey it also checks for a continuous floor and a clear gate span. The contact test checks melee and fire outlines against the simulation, along with the centaur’s landing and stampede timing.

For a visual pass, run the native development client with the corresponding `-Trial` number.

| Trials | Check |
|---|---|
| 110–112 | Starting views, including glass, birds, volcanic sky and foliage |
| 140, 151 | Mirror readability and locked lair gate |
| 145–146 | The forest guardian’s reveal and gameplay silhouette |
| 148–150 | Opening chest, altar and braced doorway |
| 152–154 | Breath warning, fire contact and guardian root attack |
| 155 | A moving centaur charging a line of enemies |
| 156–158 | Startled undead, rupturing summit and Big Pappa in flight |
