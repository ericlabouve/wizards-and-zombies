# Adventure in Nightward

Choose **Adventure**, a wizard and a chapter. See [Play](README.md#play) for local controllers and [Private party](Relay/README.md) for online sessions. The bindings below are the defaults. Remapped controls follow each player's profile.

## Route and controls

| Chapter | Objective | What to watch |
| --- | --- | --- |
| The Drowned Reliquary | Clear the meadow, enter the cave and follow the lamps to Aster. | Approach the indicated seal after each fight. The mirror warning gives you time to stop casting and dodge reflected spells. |
| Stormflight | Close the gap within 150 seconds. Defeat Aster and then Vyr in flight. | Steer through curves and shoot to slow Aster. Only the chase has a timer. Out riders rejoin at the next boss phase if someone survives. |
| The Last Draw | Win three contests, defeat Aster and his two echoes, then land 300 punches before he does. | The flame, tunnel and hit markers run on the simulation clock. Saved embers power special shots and wards. |
| Beyond the Veil | Follow Aster through the smoke and collect three echoes in the college courtyard. | Watch where the three sparks from Aster's cloak land. Party members can split up to collect them. |

Starting from the menu or retrying sets each player to the selected chapter level. Finishing a chapter in one run preserves each wizard’s higher level, partial XP and treasure spells through the next chapter. A wizard below the new chapter level catches up automatically.

### Stormflight

Your unicorn accelerates automatically. Steer left or right and change altitude with the left stick or WASD. Hold **X** on Xbox or **Left Shift** on the keyboard while steering into a bend. Release after filling at least a quarter of the drift bar for a boost. Flying against the rails costs speed. An amber rail marks the slowdown zone. A hazard warning suggests a direction with a clear path or asks you to defend when a hit is imminent.

Use **RT** for your basic spell, **LB** to defend and **RB** to cast the equipped special. Tap D-pad left or right to change specials. With a mouse, use the left button, right button and both buttons together, respectively. Q and E select specials. On the trackpad layout, use Q for defense, E for the special and T or R to cycle. Solo and online riders can toggle their own camera with the right stick button or V. Local riders share a chase camera.

### The Last Draw

1. **Hold the flame.** Hold RT or left click. Watch the ring over Aster's pipe. Release within 0.85 seconds of the flame going out. Each player must time their own release. Faster releases earn up to three embers.
2. **Rapid puffs.** Beat Aster's 60 taps in ten seconds. A tie with Aster loses. The highest qualifying score wins three embers, with equal rewards for tied teammates.
3. **Smoke tunnel.** Start with RT or left click and use the left stick or A and D to steer. Stay in the opening for at least 16 of 18 seconds. The lower bar tracks how much of the two-second grace period remains. The highest qualifying time wins three embers.
4. **Duel.** Aim manually with the right stick or move the mouse sideways. Hold RT or left click to draw, then release to fire. A two-second charge deals maximum damage, but a hit during that charge can deal up to double damage to you. Hold RB or C on release to spend an ember on an infusion. When you are not charging, use LB or right click to spend an ember on a ward. Defeat all three marked rivals after the split.
5. **Lefty & Righty.** Tap LT and RT, or right and left click. Each press counts. The entire party shares one 300-hit target.

## Rebuild the Adventure art

The packaged game reads the baked assets in [Content/AstraData](Content/AstraData). Blender and Node are needed to regenerate these assets. From the repository root, install the project npm dependencies and point `BLENDER` to a current Blender executable. The scripts have been tested with 5.3.1 on Apple Silicon.

```sh
export BLENDER="$HOME/Applications/Blender 5.3.1.app/Contents/MacOS/Blender"
for kit in reliquary mounts skycourse stormcell
do
  "$BLENDER" -b --factory-startup --python-exit-code 1 -P "Astra/Art/$kit.py" || exit 1
done
python3 -B Astra/Tests/adventure_art.py
```

- [reliquary.py](Art/reliquary.py) imports the original Aster, hound and sentinel poses, bakes portrait data, and regenerates [AdventureBind.inl](Source/Astral/AdventureBind.inl). The [orchard](Art/reliquary_orchard.py) exports [BrookBind.inl](Source/Astral/BrookBind.inl) so moving water follows the baked banks. The landscape, [vaults](Art/reliquary_vaults.py), costume and [college](Art/reliquary_college.py) modules bake the environments, props and duel pieces.
- [mounts.py](Art/mounts.py) reads the checked-in `Content/Data/unicorns.bin` and builds both mount variants, with articulated feathers, separate eyes and saddlecloth panels. [skycourse.py](Art/skycourse.py) and [stormcell.py](Art/stormcell.py) build the mountain course and weather.
- Each script writes a Blender master and a game bank. Keep generated bindings, banks, atlases and source scripts together. Repackage the [Unreal client](README.md) before reviewing changes in the installed game.

## Checks

Run these simulation and animation tests without Unreal, a controller or a network connection.

```sh
mkdir -p .web-build
for test in AdventureProgress Reliquary ReliquaryMotion BeaconRoute SharedFlight FlightTiming SkyMotion LastDraw
do
  c++ -std=c++17 -O2 "Astra/Tests/$test.cpp" -o ".web-build/$test" && ".web-build/$test" || exit 1
done
```

To review actual viewport captures, set `ASTRA_OUTPUT` to the folder containing the packaged `Astral.app`. The [review script](verify.py) launches a temporary game window for each fixture and writes PNGs and logs there.

```sh
python3 Astra/verify.py 113 117 bestiary 118 draught crown
python3 Astra/verify.py 127 mountup 121-duo 122-spectate 124 126 125 129
python3 Astra/verify.py college visions 132 133-duo 134-duo 135 136 137 gloves 138 escape 139
```

The duo fixtures exercise two local seats. The spectator fixture stages four riders with the local wizard down. These are repeatable presentation checks and do not measure online latency.
