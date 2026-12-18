# Astra’s World · native production decisions

The player approved this direction after the [Rime study](../Astra/Art/Rime.blend). [Run or build the client](../Astra/README.md). The goal is a visually ambitious downloadable game. Instant browser access is secondary.

- Blender is the master for character meshes, articulated assemblies, environment surfaces and material data. Preserve editable sources, generators, living and revenant variations, rig and floor checks.
- Target Unreal Engine 5.7 on Metal first. Isolate the new client in Astra. Keep the current browser release, the original Nightward project and the other modes intact.
- Keep one shared Night::Simulation with arena ID 4. Preserve both crossings, the seven pearls, pursuit and evasion routes, the four shores, all guardians, the reversal and restored dawn. [Story](Orrery/Story.md) and [player checklist](Orrery/README.md) are the design record.
- Preserve the Mac mini as the online authority for party coordination and shared events. Do not deploy this experiment to the live service. Validate multiplayer separately before claiming compatibility.
- Review each scene at player height. Favor readable attacks, material depth, silhouette, contact with terrain and animation over density. Retain the Rime study’s balanced lighting on M1 Pro and make higher cost lighting opt-in.
- Benchmark the real encounter with wizard, keeper, Rime, spells and horde. The isolated 63 fps result does not establish a battle budget. Record device, resolution, sample length, typical and slow frame times. Verify the packaged app separately from editor footage.

## 18 December 2026 · Native checkpoint

**Scope.** The playable Mac Development build starts from a four-wizard selector. The six Blender masters include both court anatomies, four terrain states plus the healed forest, first-person grips, costumes, casts and relays of light. The runtime consumes 523 mesh sections plus the animated Rime skeletal asset. Court and wizard assemblies preserve existing Nightward silhouettes and motions, with new Blender bakes and native animation. The audio bank contains 51 spoken takes, 34 music cues and 21 effects.

**Benchmark.** Apple M1 Pro, Metal SM5, 1560 × 900 window, 480 uncapped frames after 100 warmup frames in each run. The Last Hour, Rime, three allies, 44 enemies, incoming attacks, auto casting, HUD and sound were active. Two captures used the same packaged executable in the staging and final locations. Ordinary play targets 60 fps.

| Rendering | Average fps | Median ms | 95th percentile ms | 99th percentile ms |
| --- | ---: | ---: | ---: | ---: |
| Full, first | 83.44 | 11.95 | 13.10 | 13.61 |
| Full, repeat | 82.53 | 11.98 | 13.44 | 15.46 |
| Performance, first | 107.06 | 9.00 | 11.40 | 15.46 |
| Performance, repeat | 110.01 | 8.93 | 10.99 | 12.25 |

An earlier full-resolution build measured 46.31 fps. The final version excludes the sky, distant shells, floor and view-mounted hands from casting dynamic shadows. System load and shader caches may also affect results. These repeatable short samples measure a crowded encounter with an enlarged boss health pool, invulnerability and extra mana. Sustained performance through a whole unassisted fight remains unmeasured. Use **G** or **D-pad Up** for the 80% preset with lighter shadows, ambient occlusion, reflections and bloom.

**Validation.** The shared simulation passed 18 accelerated two-crossing routes. The packaged tour independently reached victory with 12 scripted guardian kills, both Newt encounters and the rewind. Captures cover the entry, flying forks, first-person hands, Nacre, pearl journal, reversal, both final boss forms and restored dawn. The relay passed 2–4 seat headless checks. Two local Unreal processes matched hashes through frame 600 in a separate smoke test. These tests used a private loopback listener.

**Next review.** Play a full, unassisted expedition with an Xbox controller and then test two physical Macs on separate connections. Review foreground occlusion and sustained GPU pacing before a distribution build. Local split-screen, a remote lobby UI, voice-generated God Mode, browser cross-play, other platforms and production hosting are outside this client checkpoint.

## Salt Wake playtest revision

**Space.** The original 341 m² enclosure is too small for four wizards. On both crossings the Indigo Loom and Pearl Arcade now form part of the starting beach, with their long dividing walls submerged. Crown of Noon, Manta Quay, Star Archive and Well of Hours remain gated. Flood fill from the spawn at 10 cm intervals, allowing 41 cm clearance for a wizard, measures about 777 m² of connected ground. Keep at least 720 m² in regression tests and preserve ways around the flanking rocks. Check turning space with three allies as well as solo.

**Progression.** Keep the same wave size and brute schedule. The native client sends two scouts first, then feeds the rest in at 2.12 seconds per zombie on wave one. Later waves accelerate to a 0.56 second minimum interval. With seed 113, 771 or 405 the last arrival moves from 8.75–9.50 seconds to 27.73 seconds. Three idle 120-second simulations previously reached level 4 and now stay at level 1. CPU kills grant XP to wizards who participated in the preceding 12 seconds. Moving, casting, damaging enemies, warding a breach, opening a gate or reviving a teammate count. Human kills and guardian milestones retain shared XP. Allies can still clear a wave without the player. Native relay protocol astral-2 separates builds with different simulation rules.

**Art audit.** Run `python3 Astra/inventory.py` for current counts. The previous 523 sections represented parts of models in five mesh banks. Rime has a separate Blender master, skeleton and animation. Many character, court and hand meshes are derived from earlier Nightward work. A Blender export alone does not constitute a full resculpt.

| Native mesh bank | Sections | Origin |
| --- | ---: | --- |
| Court | 323 | Guardian and creature rigs including revenants, articulated with sampled poses |
| Actors | 102 | Wizards, undead, mounts and details. 62 sections now carry UVs and tangent frames |
| Shore | 52 | Blender terrain, skies, architecture and props for four regions and the restored world |
| Light | 33 | Reusable spell and encounter geometry, including the retained legacy coffer |
| Grips | 16 | First-person sections derived from the original modeled hands |

The new shore uses individually fluted shell paving, woven brass gates, scaled seawalls, a pearl clasp chest and an engraved dial. Unreal adds contact shadows, atmospheric depth, moving surface relief and roughness variation. Character rendering now uses the original seven pairs of color and normal maps on 3D geometry. The portrait shader uses vertex alpha to distinguish textured faces and clothing from untextured inserts. Future art reviews should compare matching gameplay views and close-ups, especially facial movement, the court’s rigid joints and the low-poly horizon.

**Performance check.** The 44-enemy packaged test recorded 53.0 fps full and 67.9 fps at 80% across 480 frames each while an earlier copy of Astral was also running. Repeat on an otherwise idle GPU before comparing with the original baseline.

## Nightward front end and the first shared asset pass

The native entry point now follows the browser title and wizard selection layout using the original paintings, fonts, logo and sigils. [Play instructions](../Astra/README.md) describe the controls and offline browser handoff. Astra’s World runs in Unreal. Adventure and the other grounds have native selectors but still use the packaged web game. This checkpoint does not change the live service. Native feedback stays local and the private relay is separate.

The [art queue](Orrery/AssetQueue.md) ranks 66 active visual tasks by expected visibility. The first pass covers rows 1–27. Costumes gained fitted relief on the backs seen in combat, the drowned have joint coverings and the Bell Diver wears an articulated bell. Shards and mana have independent meshes, keeping spell sparks and quest pearls distinct. The new shared fittings, walls, chests, casting tools and Rowan use the original transforms. New cirque profiles and moving cloud detail support the existing eclipse and regional colors. The next inspection starts at row 28 with ground materials, shoreline transitions and the silhouette of the beacon.

There are now 528 banked mesh sections, six Blender masters, a separate skeletal Rime, 52 Unreal asset packages including 30 materials, and 106 audio clips. Counts describe all variants on disk. The runtime does not draw every triangle of every variant in each frame.

**Packaged checks** on the same M1 Pro at 1560 × 900, with 44 enemies, the Last Hour, Rime, three allies and an auto-casting wizard. Each sample covers 480 frames after 100 warmup frames.

| Preset | Before this pass | New average | Median | 95th percentile | 99th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full | 53.0 fps | 48.07 fps | 20.57 ms | 24.20 ms | 27.21 ms |
| Performance | 67.9 fps | 60.94 fps | 16.21 ms | 18.48 ms | 20.70 ms |

The new visuals cost measurable GPU time. Prioritize distance-based simplification of repeated props, horizon geometry and crowd adornments before further increasing geometric detail. Browser results and a sustained 60 fps minimum cannot be inferred from these measurements.

- The automated menu check traversed the four directions, cast every standard spell in practice, and entered an unmodified wave-one run. First- and third-person screenshots confirmed the targets and health bars.
- The accelerated packaged tour reached victory after both crossings and all twelve guardian encounters.
- The two-client loopback check initially overflowed during startup. The queue now covers the relay’s ten-second digest history and drains large backlogs in bounded batches. The two clients reached the same state digest at tick 150 on retest. This is a synchronization check on one Mac. Network latency and prolonged background suspension remain separate tests.
- The offline browser handoff opened Ivara at Stormflight and Sable at Mount Pyre with CPU allies disabled. These checks covered selection and launch readiness.
