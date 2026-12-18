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
