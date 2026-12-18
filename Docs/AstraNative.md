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

**Progression.** Keep the same wave size and brute schedule. The native client sends two scouts first, then feeds the rest in at 2.12 seconds per zombie on wave one. Later waves accelerate to a 0.56 second minimum interval. With seed 113, 771 or 405 the last arrival moves from 8.75–9.50 seconds to 27.73 seconds. Three idle 120-second simulations previously reached level 4 and now stay at level 1. CPU kills grant XP to wizards who participated in the preceding 12 seconds. Moving, casting, damaging enemies, warding a breach, opening a gate or reviving a teammate count. Human kills and guardian milestones retain shared XP. Allies can still clear a wave without the player. Native relay protocol astral-3 separates builds with different simulation rules.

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

The [art queue](Orrery/AssetQueue.md) ranks 66 active visual tasks by expected visibility. The first pass covers rows 1–27. Costumes gained fitted relief on the backs seen in combat, the drowned have joint coverings and the Bell Diver wears an articulated bell. Shards and mana have independent meshes, keeping spell sparks and quest pearls distinct. The new shared fittings, walls, chests, casting tools and Rowan use the original transforms. New cirque profiles and moving cloud detail support the existing eclipse and regional colors. The subsequent shore pass is documented below.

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

## Salt Wake, Inverted Sea and horde pressure

The first detail pass now covers 34 of the [66 visual groups](Orrery/AssetQueue.md). The 530 mesh sections include two new ray fins. Shell fans, broken foam, seven flame lanterns and an asymmetric eclipse mark Salt Wake. The Inverted Sea has pale tide shelves, a torn overhead ocean, curved ribs, chains and two small schools of rays. The wall layout, floor collision and movement heights are unchanged.

**Distance.** Blender generates 25 lighter representations of existing sections. Across one copy of each, 476,525 triangles reduce to 131,437. Unreal switches each instance according to camera distance, scale and field of view, with a band around 12 m to avoid rapid switching. Focus retains detail farther away. The seawall keeps its full silhouette at every distance because reducing its overlapping plates exposed gaps. At full resolution, the same salt trial averaged 81.07 fps with distance switching disabled and 85.10 with it enabled. The 44-enemy stress case averaged 70.17 and 74.64 respectively.

**Pursuit.** In native Astra only, the ordinary enemies patrol until a wizard is in sight within 6 m, or 5 m on salt. A 1.5 m margin lets an existing chase continue briefly. They seek less crowded targets when three are already pursuing the same wizard, except at point-blank range. Walkers and runners have speed ceilings of approximately 1.85 and 2.25 m/s before gait variation. They commit to a direction for 0.36 s before striking. A wall, a sidestep, getting out of range, stunning or pushing them can prevent a hit. When the spawn queue empties and four enemies remain, they path toward living players. Brutes and scripted enemies retain their special attacks.

**Wave size.** Reinforcements wait at 16 on the first two crossings and 12 on the last two. Starting the lower limit before the salt landing avoids transferring an oversized pack. The salt arrival selection prefers an available entrance at least 9 m from every living player. The 85-enemy test released all 85 including six brutes and entered The Last Hour with zero zombies. Enemy limits are fixed simulation rules for all clients. Rendering speed never affects the count. That release used astral-3. The current client requires astral-4.

**Escape.** A flood fill at 10 cm resolution measured 1,875.6 m² of connected space on salt. The 87.6 m circuit leaves at least 0.97 m clearance beyond the player radius. In the seeded test a solo runner at half health sprinted from a 12-enemy pack on wave 15 and jumped the tide. It completed all 12 laps across 12 seeds, recovering health without casting. The test covers a specific route. Ignoring the tide can still cost 30 HP and cancel a lap's healing.

The following are short 480-frame samples after a 100-frame warmup on the M1 Pro at 1560 × 900. Performance uses 80% internal resolution. Other running apps changed between earlier and later sessions, so compare matching tests within one session. The salt wave starts at 12 and can fall below that as allies score kills. The boss fixture starts in combat after the intro. The stress test deliberately adds up to 44 zombies to a fight that normally has none.

| Native trial | Full resolution | Performance | Full resolution 95th percentile frame |
| --- | ---: | ---: | ---: |
| Salt wave | 85.10 fps | 116.30 fps | 13.59 ms |
| The Last Hour and Rime | 78.04 fps | 104.60 fps | 14.38 ms |
| The Last Hour stress test | 74.64 fps | 97.04 fps | 14.93 ms |
| Inverted Sea stress test with Sirocco | 85.54 fps | 119.68 fps | 12.82 ms |

## Mac playtest candidate · second court pass

The [V1 review](Orrery/NativeV1.md) defines release goals. All 66 art groups have a first detail pass. This is an iteration on the existing Blender masters, joint animations and contour meshes. The court adds 34,194 triangles across 19 forms without new court draw sections. The living Rime retains its existing skeletal mesh. Across all banks there are 542 sections, including 47 in light, plus 25 distance variants and the separate skeletal pet.

**Motion and spells.** The native renderer consumes the original Unreal client’s 36 school compositions through instanced Blender parts. The four basic attacks retain their simple effects. Wizard gestures vary by school. Curses now follow their gameplay timers and expire on the affected target. The Newt marks its bite arc and the keeper’s clock follows the sweep. The practice camera leaves room for summons and attenuates opaque effects near the eyes. The packaged weave trial exercised the 40 releases in both perspectives. It checks release events and missing meshes, and cannot judge the beauty or full lifespan of each effect. Representative first- and third-person captures were inspected separately.

**Music.** A three-note theme reverses on the second crossing, with a major resolution at dawn. Combat percussion changes with proximity and boss health. The bank contains 39 music cues and 20 extra layers alongside 51 spoken lines and 21 effects. Check the balance on speakers and headphones during an unassisted run.

**Survival.** Six paths, two directions, twelve seeds and the native 16 or 12 active enemy cap. All 144 packed laps survived and 110 ended above starting health. The short Inverted Sea route recovered in 2/24 and the Pearl Arcade path in 24/24, with identical gate access. The 87.6 m salt loop recovered in both directions. Scripted movement and timed jumps do not prove a first-time player can find those routes.

**Party.** The native relay preserves a completed seat while slower clients finish. Its existing 10-second deadline still applies. A player who exits during the fight still ends the session. The client now asks for a second press. Four loopback groups covering eleven simulated seats exercised normal completion, early return, a timeout and abandonment. The next section covers the new private relay recovery path.

**Candidate measurements.** M1 Pro at 1560 × 900, Metal. The 3,600-frame full-resolution synthetic fight started with 44 enemies. It averaged 72.46 FPS with 15.39 ms p95, 15.89 ms p99 and 99.8% of frames within 16.67 ms. The 480-frame Performance stress sample averaged 95.73 FPS. The 480-frame Last Hour duel at full resolution averaged 79.33 FPS. These are scripted samples. The packaged two-crossing tour reported 12 defeated guardians. Two local packaged clients agreed at frame 150.


## Private two-Mac playtest · astral-4

**Controls and combat.** Settings can tone down flashes or camera motion separately. The blue trail and shell pairs lead around Pearl Arcade. The toll and shears now cue a jump within the individual player's 0.42-second danger window. Living native players get at least 0.45 seconds of protection after a frozen court scene ends. Previously an interrupted swipe could hit on the first controllable tick. The [swipe test](../Astra/Tests/PostCutSwipe.cpp) covers 20 solo and party scenarios, longer existing protection, downed seats and the unchanged browser behavior.

**Recovery.** Keep the game open. A private seat retries for up to eight seconds from the last received frame. The relay gives a missing seat neutral input, checks the run and token, and replays at most 240 ticks. A lost checksum on the interrupted boundary is resubmitted. An expired seat, a mismatch or an intentional departure still ends the game. This is separate from resuming a saved campaign after closing the app.

**Checks.** The [relay suite](../Astra/Relay/party.test.mjs) exercised 17 native simulation clients across six parties. Additional tests covered half-open connections, stale resume attempts, conflicting checks and loading timeouts. A [package audit](../Astra/Tests/check_package.py) matched all 24 raw game files byte for byte and located all 52 Unreal packages. The two-crossing victory and spell tests are scripted.

**Machines.** One native Unreal client on an M1 Pro laptop, a second native client and the private Node relay on an M4 Mac mini. Same ad hoc signed arm64 executable on both machines. Each rendered a separate 864 × 540 view at a 60 FPS cap. The [exercise](../Astra/Relay/README.md#two-mac-exercise) used scripted movement, jump and spell inputs on the Salt Wake over a private SSH tunnel through Tailscale. Both reached wave two. The clients compared selected game state every 150 ticks, including positions, health, mana, XP and active enemy state. Each test below ran for 1,500 ticks at 30 Hz.

| Run | Matched checks | Laptop RTT median / p95 | Laptop up / down | Final state hash |
| --- | --- | --- | --- | --- |
| Baseline | 10 of 10 | 18.6 / 141.6 ms | 25,205 / 40,768 bytes | 8a1188b2 |
| Two forced socket drops | 10 of 10 | 14.8 / 128.2 ms | 24,924 / 40,892 bytes | 32a960c5 |

Each run had its own random seed. In the second run the laptop recovered from tick 451 through 466 and the mini from 789 through 797. A preceding two-Mac trial also matched all ten checks. Byte counts cover gameplay WebSocket traffic including probes. The round trips are 50 WebSocket ping samples per client per final run. They include tunnel and scheduling delay. The p95 spikes merit a separate investigation before remote release. These samples do not establish input-to-display latency, geographic WAN performance, four simultaneous rendered clients or the synchronization of every story scene. No public listener or production deployment was needed.

**Final client benchmark.** M1 Pro with Metal at 1560 × 900, full resolution. The 3,600-frame synthetic fight started with 44 enemies and averaged 72.17 FPS. The 95th percentile was 15.41 ms and 99.4% of frames met the 16.67 ms target. The 480-frame Last Hour duel averaged 77.40 FPS with a 14.54 ms 95th percentile. Both ran after the remote exercise with no other game client on the laptop. These short captures do not establish a sustained 60 FPS across a full expedition.
