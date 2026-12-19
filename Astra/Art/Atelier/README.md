# Nightward wizard workshop

Open **Elara.blend**, **Ivara.blend** or **Sable.blend** in Blender 5.3.1 to inspect the individual studio models. Each uses metres, faces negative Y and has its own landmarks, clothing and implements. The procedural files are the authoritative sources for game exports. The studio files are editable copies. Hand edits to a studio file do not automatically change a packaged game.

| Wizard | Modelling source | Details |
|---|---|---|
| Elara | elara.py | Silver curls, felt crown, celestial embroidery, gnomon and armillary sphere |
| Ivara | ivara.py | Braided locks, hawthorn antlers, layered leaves, seed focus |
| Sable | face.py, locks.py, couture.py, regent.py | Chestnut hair, violet mantle, crescent staff and orbital companion |

## Rebuild

Run these commands at the repository root with BLENDER pointing to the executable. Start with the checked-in base banks or follow the [native art pipeline](../../README.md#art-pipeline) first. Run the atelier export **after** actors.py and distance.py. Rebuild the native client after changing the generated bind tables.

```sh
"$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/game.py -- 0 2 3
python3 Astra/Tests/wizard_necks.py
bash Astra/build.sh stage
```

The neck test requires NumPy. Blender's bundled Python also works. Set RIG_OUT to an existing scratch folder to inspect both banks and all three bind files there before applying them. Pass the same folder to wizard_necks.py. An individual model can be rebuilt by supplying only its number. Orren and unrelated actors are carried through from the base bank.

The exporter reduces articulated parts separately and preserves the painted eyes, lid and lip inserts. Elara's face has an independent geometry budget to protect the neck under the hat. The wand crystal is checked against the shaft axis. Hair, felt and cloth receive secondary movement from the native material and the actor's spring state. Elara's band stays pinned while the brim, tip and pendant have different bending weights.

## Studio review

```sh
PARTS=elara SAVE=1 SIZE=80 "$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/studio.py -- Elara hero regalia spell rear
PARTS=ivara SAVE=1 SIZE=80 "$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/studio.py -- Ivara hero spell rear
SAVE=1 SIZE=80 "$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/studio.py -- Sable hero three rear
SAVE=1 "$BLENDER" -b .web-build/atelier/Elara.blend --python-exit-code 1 -P Astra/Art/Atelier/aurora.py -- .web-build/atelier/Northlight 1 64 110
SIZE=72 "$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/millinery.py -- 1 2 3 4 5 6
```

Northlight is a six-second Blender acting study. Unreal drives poses from live actions. The six millinery options render separately under .web-build/atelier/hats. They have no effect on the active roster. Run the packaged Unreal portrait, expression and groom captures for the appearance players actually see.
