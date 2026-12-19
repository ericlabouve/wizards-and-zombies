# Magic in Astra’s World

In the Unreal edition, open **Guides → Spellbook** and select a spell. Choose **First person** or **Third person** and use **Replay** to reset the practice group. The readout shows what the cast actually did. During a run the book shows the source of each spell and which ones you know.

## In the game

These frames come from the packaged Unreal client. Each school has its own casting motion, weapon trail and effects. The [Blender scene](../../../Astra/Art/sorcery.blend) supplies 28 reusable shapes. The [effect code](../../../Astra/Source/Astral/Sorcery.inl) places and animates them using the actual trajectory, radius and timing of the spell.

**Elara · Daybreak** — a glacier dragon leans into the lane and exhales frostfire.

![Elara casting Daybreak](Daybreak.jpg)

**Orren · Furnace Heart** — a firebird opens its wings above the target group.

![Orren casting Furnace Heart](Furnace.jpg)

**Ivara · Orchard** — saplings unfold into fruit trees around a healing refuge.

![Ivara casting Orchard](Orchard.jpg)

**Sable · Night Ferry** — the ferryman cuts a channel through the crowd.

![Sable casting Night Ferry](Ferry.jpg)

## Crossing the surface

The rising tide carries the party through the surface on rays. The twin guardians power the wheels of the Astronomer’s ship.

![The approach to the clock ship](Arrival.jpg)

## Concept paintings

The paintings guide the silhouettes, effects and camera composition. The game renders the figures in real time.

[Four schools](FourSchools.png) · [Protective spells](Wards.png) · [Passage between worlds](Crossings.png)

## Reproduce the camera review

From the project root, set ASTRA_OUTPUT to the directory containing the packaged Astral.app. Run the following commands to capture all 40 spells in both perspectives, the three crossings, guardian entrances, focus tests and the opening route. The optional last command records 480 frames of locomotion at a fixed simulation rate of 30 fps.

```sh
python3 Astra/Tests/review.py scene cast
python3 Astra/Tests/gallery.py
python3 Astra/Tests/review.py stride
```

Open Review.html in the output directory. For a motion reel, encode stride%02d.png at 30 fps.
