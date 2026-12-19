# Native survival art

Vesper Abbey, Mount Pyre and the Cursed Elvin Forest share one simulation with the browser game. Their native scene assembly lives in [SurvivalWorld.inl](Source/Astral/SurvivalWorld.inl). The client animates its own meshes from the current simulation state. Foliage, wing flutter, airborne ash and birds never advance the gameplay random stream.

## Working with the masters

The compiled game uses the checked-in assets. Artists rebuilding them should start at the project root with the project’s Node dependencies installed through `npm ci`. The following commands use Blender 5.3.1.

```sh
blender="$HOME/Applications/Blender 5.3.1.app/Contents/MacOS/Blender"
for source in survival glade_mesh portals pickups survivalboss; do
    "$blender" -b -t 3 --python-exit-code 1 -P "Astra/Art/$source.py" || exit 1
done
```

Each script writes its master to `Astra/Art` and geometry to `Astra/Content/AstraData`. Regenerating overwrites the corresponding master. Save hand edits separately or incorporate them into the source scripts first.

| Master | Contents |
|---|---|
| [survival.blend](Art/survival.blend) | 70 sections for terrain, buildings, atmosphere, gates and fallback trees. The script also exports 18 distance variants. |
| [glade.blend](Art/glade.blend) | Two scanned trunks with 141 depth-separated leaf panels between them, plus curved ferns. The crowns use alpha masking and independent wind weights. |
| [portals.blend](Art/portals.blend) | 14 sections for lair doors, hoard, reliquaries, nests and breach stones. The surface of each mirror is animated by [PortalArt.inl](Source/Astral/PortalArt.inl). |
| [pickups.blend](Art/pickups.blend) | 18 sections for treasure, altars, shards and wards, including an animated chest review. |
| [survivalboss.blend](Art/survivalboss.blend) | 267 sections across four dragon and four tree rigs. Blender exports the rigid joints to [SurvivalBind.inl](Source/Astral/SurvivalBind.inl) and four weighted skins to `survivalboss.skin`. |

The [browser sculpt extractor](Art/survivalboss.mjs) uses the original rest meshes. Blender recuts the sails, bakes scale texture and bark, and adds the heraldry, armor and detailed scutes. [SurvivalBosses.inl](Source/Astral/SurvivalBosses.inl) assembles these pieces and poses the joints. [SurvivalGesture.inl](Source/Astral/SurvivalGesture.inl) handles head tracking, eyelids, jaw tissue, wing tension, tail follow-through, ward gestures and the uprooting ritual.

## Rebuilding the foliage material

[Web/Art/Sources.md](../Web/Art/Sources.md) identifies the original CC0 Poly Haven Island Tree scans, tree bark and generated foliage atlas. [glade_mesh.py](Art/glade_mesh.py) uses the original indexed trunk scans and crown panel data. Assigning a painted canopy to a single plane would lose the parallax between branches.

On macOS, prepare the PNG import sources, then run the Unreal Editor Python script with the editor scripting and Python plugins enabled. The script reuses existing imported atlas assets. When changing the photographic sources, reimport their corresponding textures in the editor.

```sh
bash Astra/Art/glade_atlas.sh
engine="${UE_ROOT:-/Users/Shared/Epic Games/UE_5.7}/Engine"
env -u DEVELOPER_DIR "$engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" \
    "$PWD/Astra/Astral.uproject" -nullrhi -nosplash -NoLoadStartupPackages \
    -ExecutePythonScript="$PWD/Astra/Art/glade.py" -EnablePlugins=PythonScriptPlugin \
    -unattended -NoP4 -NoSound -stdout -FullStdOutLogOutput
```

Wait for `ASTRA_READY_GladeLeaves`. The script saves `GladeOak`, `GladePine`, `GladeFern` and `M_GladeLeaves` under `/Game/AstralArt`. Run `bash Astra/build.sh full` to cook the material and package the client. The wind phase follows the visual clock, so it freezes on pause. Reduced motion leaves the branches motionless. If the installed build lacks the foliage material, the forest uses the sculpted Blender canopy instead.

## Validation

```sh
python3 Astra/Tests/survival_art.py
c++ -std=c++17 -O2 Astra/Tests/RealmContacts.cpp -o /tmp/realm-contacts
/tmp/realm-contacts
```

The asset audit checks every triangle index, rig parent, wing seam, UV mask, source texture copy and distance reduction. The contact test checks melee and fire outlines against the simulation, along with the centaur’s landing and stampede timing.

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
