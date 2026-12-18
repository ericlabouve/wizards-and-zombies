# Nightward integration and test notes

These are starting points from the original three-arena build. Check the current tree before editing. Reuse established patterns where they fit the new design.

## Keep map identities stable

- `Web/layouts.json` contains Endless maps 0–2. **Adventure already uses ID 3.** `build.mjs` checks for exactly three maps, appends the dungeon and generates `Source/Nightward/WorldData.inl`. Simply appending a fourth JSON entry would collide with Adventure. Separate menu indices from persistent IDs and preserve existing saved runs, records and replays.
- Audit `Web/game.js`, `Web/selection.js`, `Web/hud.js`, `Web/partyAssets.js`, `Web/online.js`, `Server/room.mjs`, `Web/bridge.cpp` and the native menu. Check admission ranges, artwork, previews, asset warming, room settings, world lookup and save validation together. Some artwork indices are already reserved for Adventure chapters. Exercise every existing mode after changing registration.
- Read `encodeArena` in `build.mjs`, the C++ arena structures and bridge offsets before changing capacities. Keep generation and storage consistent. Regenerate derived data via the build. Check fixed map tables such as centaur sites, survival entrances and dragon nests, even if this arena has its own bosses.

## Make the stage work in play

- Start from `Source/Nightward/Simulation.h` and its included encounter files. Keep gameplay state, damage, timers, seeded randomness, triggers and cinematic transitions deterministic. Extend snapshots, replay and checksums for new persistent state. Keep decorative particles and camera motion client-side.
- Trace layout to `Web/arenas.js`, the level module, `Web/realmScenes.js` and `Web/game.js`. Align terrain, gate visuals, enemy paths, collision, targeting, pickups and camera culling. Check locked and unlocked routes from both sides. Verify that affordable progress remains possible without wave-clear XP or shards.
- Give the stage its own visual language. Use the existing wizards, dragons and Celestial Titan as fidelity references for silhouette, articulation, materials, anticipation, impact and recovery. Inspect real gameplay captures from first person, third person and shared overhead. Make sure effects leave threats visible. Check cutscene framing, audio cues, skipped scenes, restart and return to play.

## Choose verification that covers the change

Run from the repository root. Inspect current test fixtures first. Tests that iterate only the original maps establish regression coverage. Add targeted deterministic fixtures for new behaviors and include the new arena in relevant test matrices.

- Build with `npm run build`. Check generated diffs and avoid committing the bundled HTML.
- For simulation changes, use focused C++17 tests such as `Tools/verify-coop.cpp`, `Tools/verify-levels.cpp`, `Tools/verify-shards.cpp` and `Tools/verify-online.cpp`. For example, run `c++ -std=c++17 -O2 Tools/verify-coop.cpp -o .web-build/astra-coop && .web-build/astra-coop`.
- For multiplayer changes, use `node Tools/verify-ground-sync.mjs` after building and `node --test Server/*.test.mjs` for server regressions. Check solo, CPU fill, local split and shared cameras, plus up to four online clients with independent views. Compare enemies, spell effects, gates, boss phases and cutscene timing across clients.
- For browser runs inspect `Tools/prepare-benchmark.mjs` and its compiler paths before using `Tools/verify-local-coop.mjs` or `Tools/benchmark.mjs`. Use an isolated profile and a reproducible seed. Capture a crowded wave and the busiest encounter. Target 60 FPS on the development laptop. Compare frame times, slow frames and loading against an existing arena at the same resolution. Check reduced graphics and Xbox controls separately. Label simulated hardware and untested devices.
- Keep the enlarged stress fixture in `Tools/verify-horde-sync.cpp` separate from production. The original WebGL snapshot reserves 44 enemy rows. Never feed an expanded test world into a smaller bridge.
