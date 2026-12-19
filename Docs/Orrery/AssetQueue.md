# Astra’s World · Native art queue

Work down the list one row at a time. Each row is a visual task, from a whole character with moving parts to a reusable effect. The list covers **66 active tasks** and one retired model. The **603 mesh sections** are pieces of these assets. For example, all fourteen pieces of Elara belong to one wizard, whether a human or the CPU controls her.

Ordering estimates screen time in a run starting on Salt Wake with a full party. The four wizards tie, with menu order breaking the tie. Move the selected pair of grips to the top in first person. Shared items rank before scenery specific to one crossing. Early encounters usually reach more players than the return trip. These are estimates from [spawn rules](../../Source/Nightward/Simulation.h), [scene placement](../../Astra/Source/Astral/Shore.inl) and the [story](Story.md), without player telemetry.

**Current pass.** All 66 groups have now received a Blender detail pass. Further art direction, motion, sound and playtesting remain separate [V1 goals](NativeV1.md). The count includes a group once even when it has several forms or shares geometry. The 25 distance variants do not add groups.

- Rows 35–42 add incised brass, worn plates and rotating wheels, wind-scoured salt, a fractured sky, half-buried wrecks and seven witnesses with chained collars and caged staff lamps.
- Rows 43–63 add relief to all 19 court forms, a fluted chain and a rideable ray with mouth fins, scalloped wings and forked tail streamers. The living Rime keeps its existing skeletal mesh and animation. The returned pet gains frost spines. The whale keeps its spray. Court animation keys are reused, with new runtime cues for the Newt bite and sweeping clock.
- Rows 64–66 use a thawing river, an overgrown armillary and a wave of tree growth. Review the camera at victory as well as during the transition.
- Twenty-eight new [Blender sculptures](../../Astra/Art/sorcery.py) complement the twelve light sections for spell choreography. They share the existing effects groups and include dark glass, leaves, buds, cinders, frost and the two demon cloaks. The original retired coffer still has no live instance.

**Review each row in Unreal.** Compare the linked painting to a close shot and the normal gameplay camera. Check silhouette, contact with the ground or hands, materials in shadow, then movement through a whole action. Capture a matching before and after and check frame time in a crowded fight before advancing. Use the [wizard lineup](../../Web/Art/Source/wizards.jpg), [undead profiles](../../Web/Art/Source/undead-profiles.jpg), [hand study](../Illustrated%20Hands.jpg) and [boss comparisons](Bosses/README.md) as additional angles.

**Menu continuity.** The [menu exporter](../../Astra/Art/menu.mjs) reads the [title painting](../../Content/Data/title.jpg), the four hero portraits in rows 1–4 and the [Astra’s World backdrop](../../Web/Art/Selection/level4.webp). Check the transition from portrait to playable model against the same art. Menu images, material packages and sound clips are separate from the geometry count.

**Finding the source.** Match section names in [AstraData](../../Astra/Content/AstraData) by prefix. Wildcards use shell patterns. Each section belongs to one row, even when several effects use it.

| Prefix | Blender master | Sections |
| --- | --- | ---: |
| A | [actors](../../Astra/Art/actors.blend) | 126 |
| Grip | [grips](../../Astra/Art/grips.blend) | 16 |
| L | [light](../../Astra/Art/light.blend) | 47 |
| V | [passage](../../Astra/Art/passage.blend) | 4 |
| Aegis | [shield and burst](../../Astra/Art/aegis.blend) | 5 |
| FX | [sorcery](../../Astra/Art/sorcery.blend) | 28 |
| S | [shore](../../Astra/Art/shore.blend) | 54 |
| C | [court](../../Astra/Art/court.blend) | 323 |
| Separate skeletal mesh | [Rime](../../Astra/Art/Rime.blend) → [mesh](../../Astra/Content/Rime/Rime.uasset) and [Prowl animation](../../Astra/Content/Rime/Prowl.uasset) | — |

[Bank.inl](../../Astra/Source/Astral/Bank.inl) loads the living Rime separately. [Court.inl](../../Astra/Source/Astral/Court.inl) connects the leash and switches to the returned pet with its keeper. Run `python3 Astra/inventory.py` from the project root to recount the banks.

## Wizards and horde

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 1 | [Elara](../../Web/Art/Selection/hero0.webp) | `A0_* AShoe0_* AWisp0 AOrbit0 ABlink0 APartedLip0` | 16 | Starry brim, silver hair and gold trim from behind. |
| 2 | [Orren](../../Web/Art/Selection/hero1.webp) | `A1_* AShoe1_* AWisp1 AOrbit1 ABlink1 APartedLip1` | 16 | Bronze circlet, beard silhouette and layered red mantle. |
| 3 | [Ivara](../../Web/Art/Selection/hero2.webp) | `A2_* AShoe2_* AWisp2 AOrbit2 ABlink2 APartedLip2` | 16 | Green cowl, branch crown and facial values in shadow. |
| 4 | [Sable](../../Web/Art/Selection/hero3.webp) | `A3_* AShoe3_* AWisp3 AOrbit3 ABlink3 APartedLip3` | 16 | Half mask, crescent and silver hair against plum. |
| 5 | [Common drowned](../../Web/Art/Source/undead.jpg) | `A4_* ABoot4_* ACrest0 AEyes0 AGorget AFallplate` | 16 | Read a broken gait and slumped head even in a crowd. |
| 6 | [Shard](Studies/relics.png) | `LShard` | 1 | Check the slanted turquoise cut and flashing edges at ankle height. |
| 7 | [Mana orb](Studies/relics.png) | `LMana` | 1 | Check blue currents and counter-rotation beside the shard. |
| 8 | [Brute](../../Web/Art/Source/undead.jpg) | `A6_* ABoot6_* ACrest2 AEyes2` | 14 | Broad silhouette and planted stride. Bell Divers also use this body. |
| 9 | [Bell Diver gear](Studies/diver.png) | `ADiver AToll` | 2 | Fit the helmet to the brute rig. Read the toll windup. |
| 10 | [Magic rings](Studies/passage.png) | `LR*` | 8 | Flight cues, telegraphs and caster circles share eight tints. |
| 11 | [Magic beams](../../Web/Art/Selection/quartet.webp) | `LB[0-7] LBark LOnyx LStem LAlloy` | 12 | Check path guides and casting trails against surf. |
| 12 | [Magic motes](../../Web/Art/Selection/quartet.webp) | `LD[0-7] LSpirit LFrostHelm LCoal LBud LFrond LPetal LCinder LObsidian FX* Aegis*` | 49 | Keep sparks behind the silhouette and below hit flashes. |

## First-person view

[Each grip](../../Astra/Art/grips.py) has a matte section and a metallic one. Check both hands through windup, release and recovery using the [native camera](../../Astra/Source/Astral/Magic.inl).

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 13 | [Elara grips](../Illustrated%20Equipment.jpg) | `Grip0* Grip1*` | 4 | Keep the star tip aligned while focusing. |
| 14 | [Orren grips](../Illustrated%20Equipment.jpg) | `Grip2* Grip3*` | 4 | Check knuckle contact and cuff clearance. |
| 15 | [Ivara grips](../Illustrated%20Equipment.jpg) | `Grip4* Grip5*` | 4 | Keep the left grip seated as the wrist turns. |
| 16 | [Sable grips](../Illustrated%20Equipment.jpg) | `Grip6* Grip7*` | 4 | Check the thumb silhouette and metal highlights in darkness. |

## Shared battlefield

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 17 | [Seawall](Studies/tideworks.png) | `SFence` | 1 | Follow slopes without repeating a conspicuous seam. |
| 18 | [Wall beacon](Studies/tideworks.png) | `STower SLight` | 2 | Visible from both sides of the escape route. |
| 19 | [Sealed gate](Studies/relics.png) | `STooth SLock SKey` | 3 | Read the lock and each opening independently. |
| 20 | [Resonator dial](Studies/relics.png) | `LPlate SCarve` | 2 | Keep brass engraving legible underfoot. |
| 21 | [Spell chest](Studies/relics.png) | `SCoffer SClasp` | 2 | Show clasp and clearance on slopes. |
| 22 | [Breach](Studies/tideworks.png) | `SMouth SWell` | 2 | Distinguish a live spawn from an empty mouth. |
| 23 | [Blessing font](Studies/tideworks.png) | `LFont` | 1 | Separate from a temporary sentry using the same base. |
| 24 | [Fossil](strand.jpg) | `SFossil` | 1 | Repeated offshore in three regions. Vary the visible ends. |
| 25 | [Runner](../../Web/Art/Source/undead.jpg) | `A5_* ABoot5_* ACrest1 AEyes1` | 14 | Wave 10 onward. Recognize the forward pitch at speed. |
| 26 | [Quest pearl](Studies/relics.png) | `LPearl` | 1 | Distinguish the seven orbiting quest markers from small mana drops. |
| 27 | [Rowan](../../Web/Art/Source/rowan.jpg) | `A7_*` | 12 | Mounted only. Check foreleg contact and rider seat. |

## Crossing terrain and landmarks

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 28 | [Salt Wake ground](salt-wake.jpg) | `SFloor0 SLine0 SSurf0 SBank0` | 4 | Dark strand, wet tide edge and readable slopes. |
| 29 | [Salt Wake sky](salt-wake.jpg) | `SVault0 SCorona0` | 2 | Frame the eclipse above the starting route. |
| 30 | [Lighthouse](Studies/tideworks.png) | `SBelfry SLamp` | 2 | Group the seven distant lamps along the horizon. |
| 31 | [Inverted Sea ground](inverted-sea.jpg) | `SFloor1 SLine1 SSurf1 SBank1` | 4 | Distinguish upward surf from walkable floor. |
| 32 | [Inverted Sea sky](inverted-sea.jpg) | `SVault1 SCorona1` | 2 | Show the suspended ocean without obscuring threats. |
| 33 | [Sea bastion](inverted-sea.jpg) | `SBastion1 STorus` | 2 | Keep the moving ribs separate from the arena. |
| 34 | [Distant ray](Studies/passage.png) | `SRay SRayL SRayR` | 3 | Ambient school only. Distinguish from the rideable ray. |
| 35 | [Dead Engine ground](dead-engine.jpg) | `SFloor2 SLine2 SSurf2 SBank2` | 4 | Preserve brass seams under moving shadow. |
| 36 | [Dead Engine sky](dead-engine.jpg) | `SVault2 SCorona2` | 2 | Separate the corona from the moving gears. |
| 37 | [Engine bastion](dead-engine.jpg) | `SBastion2 VBell VChime VClock VClockFire` | 5 | Frame the arena without obscuring the route. |
| 38 | [Clock wheel](daybreak.jpg) | `SWheel` | 1 | Check perimeter rotation and the overhead wheel. |
| 39 | [Astra’s World ground](strand.jpg) | `SFloor3 SLine3 SSurf3 SBank3` | 4 | Keep feet and cast shadows anchored in pale salt. |
| 40 | [Astra’s World sky](strand.jpg) | `SVault3 SCorona3` | 2 | Hold the silhouettes against the broken horizon. |
| 41 | [Wreckage](strand.jpg) | `SHull` | 1 | Echo the wheel shapes, half buried and motionless. |
| 42 | [Seven witnesses](last-hour.jpg) | `LVeil LHood LHollow LCollar LStaff` | 5 | Keep hood, light and raised staff distinct in fog. |

## Encounters and short transitions

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 43 | [Ink Regent](beasts.jpg) | `C80B*` | 17 | Recurring key bearer. Keep the shell shrine upright. |
| 44 | [Bell Prior](salt-wake.jpg) | `C10B*` | 22 | Wet mantle and readable hammer windup. |
| 45 | [Nacre](Studies/passage.png) | `C100B* CSpray` | 10 | Whale silhouette clears the spray during flight. |
| 46 | [Riding ray](Studies/passage.png) | `ARay ARayL ARayR ARayTail` | 4 | Read both banks from the saddle and chase camera. |
| 47 | [Sirocco](beasts.jpg) | `C20B*` | 4 | Fin wave frames the pearl. |
| 48 | [Asterion](inverted-sea.jpg) | `C30B*` | 21 | Preserve negative space through branching glass. |
| 49 | [Syzygy · Sun](beasts.jpg) | `C40B*` | 4 | Sunburst stays visible as the pair cross. |
| 50 | [Syzygy · Moon](beasts.jpg) | `C70B*` | 4 | Check both crescent blades against its twin. |
| 51 | [Last Astronomer](dead-engine.jpg) | `C50B*` | 26 | Porcelain face, brass heart and six articulated arms. |
| 52 | [Glass Newt](newt.jpg) | `C90B*` | 33 | Keep gills, gold seams and the coil before takeoff. |
| 53 | [Last Hour](last-hour.jpg) | `C60B*` | 13 | Clock hands and the pulling hand stay separate. |
| 54 | [Rime and chain](beasts.jpg) | `CLink` | 1 | Plus the skeletal pet below. Check collar tension through a lunge. |

## Rewind, second crossing and ending

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 55 | [Returned Ink Regent](returned-keys.jpg) | `C81B*` | 17 | Expose the ribs beneath the cracked shrine. |
| 56 | [Returned Prior](returned-toll.jpg) | `C11B*` | 21 | Broken bell retains a clear hammer cue. |
| 57 | [Returned Sirocco](returned-toll.jpg) | `C21B*` | 4 | A breath passes through open ribs. |
| 58 | [Returned Asterion](returned-toll.jpg) | `C31B*` | 21 | Separate the spine from the antlers. |
| 59 | [Returned Sun](returned-hours.jpg) | `C41B*` | 6 | Keep the radial bones distinct. |
| 60 | [Returned Moon](returned-hours.jpg) | `C71B*` | 6 | Identify the crescent in silhouette. |
| 61 | [Returned Astronomer](returned-hours.jpg) | `C51B*` | 27 | Clockwork remains visible under the broken face. |
| 62 | [Returned Glass Newt](returned-keys.jpg) | `C91B*` | 33 | Keep the tell even with torn fins. |
| 63 | [Returned Last Hour and Rime](returned-hours.jpg) | `C61B*` | 33 | One joint set for both. Reuses CLink, with the collar on joint 119. |
| 64 | [Restored riverbed](Studies/restored.png) | `SFloor4 SLine4 SSurf4` | 3 | Keep the channel open between the trees. |
| 65 | [Restored sky](Studies/restored.png) | `SVault4 SCorona4` | 2 | Show the first unobstructed sunlight. |
| 66 | [Forest](Studies/restored.png) | `STrunk SLeaf SSprouts` | 3 | Check seedling emergence and staggered canopy growth. |

## Unused section

| Order | Asset · art reference | Sections | Count | Review |
| ---: | --- | --- | ---: | --- |
| 67 | [Retired chest](Studies/relics.png) | `LChest` | 1 | Skip. The live chest uses SCoffer and SClasp. |
