# Astra's World

[Player suggestions, optional story paths and concept art](Orrery/README.md)

An abandoned machine keeps the sun in eclipse. Its spiral leads from a black shore through an inverted ocean into a dead observatory. Look north for the eclipsed sun. When the tide comes, jump it or risk standing still on a dial to turn it against the horde.

```
              Star Archive ── Crown of Noon
                   │               │
              Indigo Loom ── Arrival court ─── Pearl Arcade ── Well of Hours
                                   │                │
                                   └── Manta Quay ──┘
```

At low tide, two loops meet in the court. The Loom offers a longer route to the Crown. The Quay has a second entrance through the Arcade. The Inverted Sea opens shortcuts between the Loom and the Quay and between the Crown and the Well once both sides are open. The Dead Engine removes all the partitions. The secret flight crosses the whole arena.


## First expedition

Run `npm run build`, open `Play Nightward.html`, then select **Endless Survival → Astra's World**. Browser ID 4 preserves Adventure at 3. The standalone [Unreal client](../Astra/README.md) launches directly into the Astra’s World character selector. The original Unreal project retains its three grounds.

- The Loom and Arcade cost 15 each, Quay 25, Archive and Well 30 each and Crown 75. The beach teaches four directions. Below it the tide turns through eight bearings. Link different dials for mana, shards and up to six counterattacks. A complete chart shields the party. Bell Divers can be interrupted or tricked into tolling against themselves.
- The Bell Prior, Sirocco, Asterion, the Syzygy, the Last Astronomer and The Last Hour share the guardian targeting and progression slot. The first two fights move to another room on the following wave. After Asterion, the next two descend at the north court. The sixth waits on the salt moon.
- The original score is reproducible with `node Tools/compose-score.mjs orrery --web-only`. Art is generated locally except the level-select WebP, captured directly from the WebGL scene.

## Verification

- Run the C++17 fixtures in `Tools/verify-{orrery-tide,orrery-court,bell-divers,entrances}.cpp`. Covered 64 gate masks, entrance sight lines, six hazard types, boss transitions, rewards and dodges. An independent sweep checked all five bosses at 2,387 positions apiece after fixing unreachable firing positions. Local co-op, levels, shard, online and existing dragon fixtures passed.
- `node Tools/verify-ground-sync.mjs` matched four simulations to wave 16 with 786 kills and 44 enemies. All 147 server tests and `node Tools/verify-online-web.mjs` passed using a disposable local server. No WAN or physical Xbox test.
- After `node Tools/prepare-benchmark.mjs`, `node Tools/benchmark-pacing.mjs --seconds=5` measured 60 FPS with 44 actors in local Chrome. Use `visitCourt(n)` in the benchmark for each boss. Temporary captures in `.web-build/stage1.jpg` through `stage5.jpg`.

## The changing court

- Six galleries now have their own animated landmarks and floor inlays. The heavens change after every guardian. The seven lit dials reveal a constellation above Manta Quay. Two instanced costumes distinguish the pilgrim horde and faster couriers.
- The Prior gives dials a crowd stun. After Sirocco, jumping a tide outside a dial grants an eight-second manta ride. Charge through enemies and collect loot within three metres. Asterion doubles its impact. The Syzygy grants cooldown recovery on dials. The Astronomer makes the wider pickup radius permanent.
- Portal tableaux introduce the fourth and fifth fights. The shared camera gives a nearby guardian extra room while keeping living players in frame. Four Chrome profiles in `Tools/verify-orrery-web.mjs` passed the five fight setups, final entrance and ride expiry, including simulated controllers and reduced split-screen graphics. Captures under `.web-build/orrery-{eyes,shoulder,shared,split}-*.jpg`.
- Fixed two blocked gallery lanes. The full `verify-orrery-navigation.cpp` sweep with argument `all` passed 137,050 paths across legal Crown-open room combinations. Four-seat ground sync, ride, stampede, level, online and local co-op tests passed.

## The Ink Regent

- Every fourth wave, the first heavy is an articulated porcelain crab. Sidestep its committed brushstroke to cut through the dead. Interrupt the stroke or strike its open shell for double damage. Each wizard receives one ivory key on its defeat, automatically spent before shards at the chest. Spatial audio distinguishes the court, tide, toll, ink and skiff.
- After the new galleries, the 44-enemy Chrome benchmark held 60 FPS at 1555×972 over a five-second sample. With the Regent, all four camera profiles passed. Four-seat replay matched 15,073 ticks through wave 16, including guardian, brush and tide state exposed by the checks. See `verify-ink-regent.cpp` for 30/60/120 Hz checks and independent key redemption.
- Fixed the final frame of a lethal reflected Toll restoring an already defeated guardian. Increased final Hammer warning to 1.52 seconds. The simulated solo party did substantially better taking the Archive relic before the Crown, so the second wave hints at that path.

## Nacre’s Passage

- After wave two, a migrating star whale crosses the court at the first quiet intermission. The original timed mana trail was retired after player feedback. The whale flies once.
- Tested all thirteen paths against every gate mask, interrupted and missed trails, and shared pickups. Nacre, court, Regent, tide and Diver checks passed with address and undefined behavior sanitizers. All four Chrome camera profiles passed. The four-seat replay reached wave 11 with matching state through the passage. Cinematic capture in `.web-build/nacre.mp4`.
- Updated the arena guide with the gate graph and combat tips. Asterion’s eclipse fight followed in the next pass.

## Shell terraces and the secret flight

- Added a living nautilus, shell galleries, slopes, high vaults, sea-glass seals and weather that changes with guardian victories. Asterion is an antlered creature with a solar disk. Leave the marked area for Sunbreak and enter it for Moonfall.
- Find one pearl in each area to open the passage at the south end of Manta Quay. Cross it to fly in from the north, charge the manta over enemies and press jump to dive. The party shares discoveries. Each player has a separate 48-second recovery.
- Nacre and flight fixtures cover every mask, 34,225 landing positions, co-op and interrupts. The full guardian navigation fixture passed 137,050 routes. Four-seat replay matched through wave 11. Chrome tested four camera modes including flight, steering and the dive. Repeated both first-person profiles after hiding the mount from its own rider. The split capture shows the second player still sees it. Controllers were simulated.
- The original lock graph remains. The subsequent descent pass changed its terrain and routes.

## The two descents

- The Salt Wake, Inverted Sea and Dead Engine are three connected stages of one run. Defeat the Prior and Asterion to trigger the two 5.2-second descents. A party falls together. Combat and loot clocks pause. Open partitions recede, new banks break the approach and the last seals fall in the engine.
- Built new masked guardian rigs, a black sand shoreline, an ocean overhead with ray silhouettes, the captive eclipse and a broken bronze spiral. The Orrery groups spare mana from one drop into one bead, retaining individual pickup values. In the horde fixture, 68 shards sit beside 15 beads.
- The second review fixed stale post-landing tide cues, false danger on safe dials, a duplicate 2.15-second reveal and a potential blank frame on resolution changes. The camera test now checks flight image contrast. Both ascents and dives stay under player control.
- Physical boundary tests cover 97 wall layouts and 102,675 landing points. Guardian navigation passed 111,578 routes. The court and depth tests passed under address and undefined behavior sanitizers. Four-seat WebAssembly replay matched through wave 11 with separate forced descents landing at tick 157. Checked both falls, the five guardians and secret passage in shoulder, eyes, shared and split views in isolated Chrome with simulated pads.

## The Shears

- New shore silhouettes, twin manta models, matched eclipses and guardian entrances. In the fourth battle, the two rays sweep blades through a target from different angles. Both are vulnerable during the split. A blast covering both can damage them only once. The personal jump cue predicts the next 0.42 seconds of the sweep.
- Verified with a timed dodge at 30, 60 and 120 Hz under sanitizers. Four WebAssembly seats agreed through 98 ticks of the sweep. Tested multiplayer via loopback and all four camera profiles in Chrome. At 1440 × 900 the 44-actor pacing sample averaged 59.8 FPS. The closest shoulder view can crop the upper mask while both lanes stay visible.

## Low tide routes

- Staggered the east and west entrances and moved the eastern breach. Offset bays cut into the Crown, Loom and Quay. The Well now has a single entrance before the first descent. Changed the route buffer to fit the entire active wall array after a sanitizer caught overflow with the new shore.
- Tested the eight seals in 97 layouts. Flood fills checked every pearl, dial and both late shortcuts. No failures in 110,883 guardian paths in legal Crown-open layouts. Verified all 64 ownership masks for the pearl hunt, a 30.3-second simulated collecting route, eight sanitized fixtures and a four-seat replay to wave 14 with 44 active enemies.

## First Dawn

- When the Last Astronomer falls, his six threads unwind at the spot where he died. The sky splits, daylight reaches the floor and seven stars remain. Combat and pending wave starts wait 6.8 seconds. New floor materials change from iron sand to chalk and copper. Companions now sidestep the ink, bells and marked blows and seek a safe dial.
- A lethal shot, a queued wave and the four camera profiles passed. Four seats returned to play on tick 205. The sky following a restart matched the original pixels in both graphics profiles. The 44-enemy local Chrome sample held 60 FPS at 1555 × 972. In a scripted late encounter the party lost at most 5.3% of its ally time to knockdowns. Real player results will vary.

## Expedition review

- Replaced the inherited chest with a hinged shell whose key turns when a player spends the Ink Regent's reward. Refreshed the map portrait. Subdivided the ink warning to follow the ridges and hid companions in the first-person sightline per eye. Inspected the Midnight, Moonfall and shared brushstroke captures.
- Increased Bell Prior health from 1,800 to 3,200 to let it ring. The Well now grants a three-minute shield on this map. In 48 fresh input-only simulations with CPU allies, 47 parties cleared all five guardians and one further wave. Median first fight times rose from 5–10 to 11–17 seconds across three routes. The bot sees the entire map and reacts every 100 ms. These numbers measure feasibility, not human difficulty.
- Reproduce with `Tools/verify-orrery-run.cpp` compiled at C++17 and run with `--sweep --after`. For slower decisions add `--steady`. Use `--trace` for progression and `--late` for a fourth route.

## The Glass Newt

- The space lizard from the optional journey now swims beneath the Dead Engine. Its first hunt begins on the first new wave after dawn, then every third wave. A submerged spine tracks the victim, a locked circle warns of the breach and a fan warns of the bite. Bait the attack onto a dial for double damage and no bite. A kill gives every wizard a key. The Inverted Sea also gained a pearl-lit fossil at its northwest rim.
- The target borrows a horde slot while above the glass and leaves it when diving. The attack settles back from the impact to leave aiming room. The same full simulation feeds every camera. No added stream of motion messages. Input replay matched four seats over all 27 breach ticks, including repair.
- Verified 30/60/120 Hz timing, interrupted and reflected attacks, shared bait, slot exhaustion, the last foe in a wave, uneven walls and 1–4 seats. All 63 parties reaching dawn in 64 input-only trials survived the first hunt. Allies dodged 233 of the 246 hits they previously took in a matched trial. The comparison includes an optional fourth route via --late.

## A chart for the party

- Open the pause menu in this arena to inspect the current shore, gate prices, team positions and the rooms still hiding a pearl. The chart leaves the precise hiding places secret.
- Checked at desktop, laptop and phone widths. A four-client loopback test watched the live chart change while the host moved and another player had the party menu open. The same run passed all four arenas and four Adventure chapters.

## Brine and the score

- Ride Brine in the Indigo Loom. Jump a crest away from a dial for eight seconds of wider, double-damage stampedes at 12.2 metres per second. On foot, Sirocco's skiff still unlocks after the second victory. The radar now points to the next guardian’s gate and shows the price. If another seal blocks the way, it points there first.
- A shared-camera rider could revive inside a closed room. The wider landing check reduced 1,158 inaccessible revivals to zero in 38,382 wall-adjacent placements. Airborne crossings no longer repeat jump warnings after landing.
- Checked gait, seated spells, perspective switching and dismounting in Chrome on four maps. C++ timing, Riptide and Star Passage tests passed. Four-seat replay matched on both descents, dawn, the Shears and the Glass Newt.
- The original score now has live instrumental parts aligned to each chapter, including the final hunt and dawn. Offline mix tests covered 184 seconds, all nine windups and muting. The first three arenas and Adventure matched the previous render byte for byte.

## Astra's World

- The first Glass Newt cracks the deck. After a 5.2-second crash, the party fights on a salt moon. Copper fragments, the pale fossil and a crescent planet carry the spiral and north marker into the fourth zone. Wreckage stays beyond the combat boundary. Six sills stay wardable. The seven hidden pearls remain accessible. The chart tracks the new shoreline.
- Low gravity allows a second jump press to slam into the salt. At the top of the arc, Salt Break hits for 72 base damage within 3.45 m and throws ordinary zombies back. Early taps give a weaker, smaller shock with no stun. This removed a rapid-tap stun loop. Caster ownership, bank occlusion and pickup relocation survive the crossing. Raise targets now move with the terrain too.
- First-person bite warnings check the actual threatened seat. The hunter clears the player sooner on breach. The ship and party tumble, the rim comes apart and the wake turns to salt spray. The landing and the new jump were checked in Chrome in shoulder, eye, shared and reduced split views. An independent review covered 41,181 pursuit routes from the seven entrances and 6.8 million mounted steps around the new banks.
- Run the C++17 pilot with `--sweep --late --six` and optionally `--rapid` or `--apex`. In each of three matched input-only tests, 63/64 solo parties with CPU fill reached dawn. With the revised hunter recoil, 27 survived six full waves after the crash with normal inputs, 31 with rapid taps and 50 with timed dives. These are deterministic bots with full map awareness.
- The 30/60/120 Hz Newt and depth fixtures passed under ASan and UBSan. A separate four-seat WebAssembly replay landed on tick 195 and matched through all four players using Salt Break. Four real Chrome clients passed the local server regression including all four arenas and Adventure.
- After preparing the benchmark, `node Tools/benchmark-pacing.mjs --shores --seconds=6` ran all four zones with 44 enemies on an M1 Pro at 60 FPS (99th percentile 16.8 ms), 1.55 seconds to start in this run. Test real WAN and Xbox separately.

## The seven lanterns

- Reworked the Salt Wake around a weathered ammonite and breaking surf. The Inverted Sea has sweeping shafts of light and a sculpted ray. Seven shared pearls illuminate its markings and seven distant pilgrims carry the same lights across Astra's World. The pearl gate still opens at the Quay. The tide chart remains a separate shield challenge.
- Footfalls, impacts and landings disturb a shared shallow-water field. Run `node --experimental-default-type=module Tools/verify-shore-water.mjs` to check propagation, decay, pausing, split views, four-seat landings and depth changes in both quality modes. During a crush, the shoulder view fades the pixels of nearby undead blocking the wizard and reticle. Six trial camera angles kept the boss and controls steady.
- Four camera profiles passed the staged shore, descent, daybreak, crash and lantern checks. Four seats matched the depth changes, Shears, dawn, Newt and Salt Break. In a 44-enemy Chrome stress test on an M1 Pro, one frame in the Inverted Sea took 100 ms. The repeat with the shoulder cutaway averaged 60 FPS in all four zones, worst 16.8 ms. Four isolated Chrome clients passed the online regression on a loopback server. The [field notes](Orrery/Play/README.md) include ten staged gameplay captures.

## The tide chart and the court

- The pause chart follows the shell path, pools, engine spiral and salt channels. Contiguous banks share a hatched outline. The west shelf bends the route through the opening court while keeping a mounted passage beside the wall. Checked 110,853 guardian paths, 98 layouts and 48 automated expeditions. 46 reached dawn and 45 survived the first stretch on the Strand.
- Keep the shoulder camera steady by cutting through the near side of shells and banks. Fourteen camera placements kept the wizard visible. The first guardian’s dial holds still until the actual wave travels outward. Each player sees a cue 420 ms before local contact. Covered, airborne and out-of-range players can save their jump. Checked 54 combinations of boss, distance and frame rate.
- The Prior drops the impression of his bronze hammer and Starfall uses a compass rose. Asterion’s Moonfall takes the color of the inverted ocean. Chrome passed all four camera profiles for shockwaves and marks. Reviewed the final Moonfall lighting separately in shoulder view. Four-seat replay stayed synchronized across all transitions. One 116.7 ms hitch recurred in the Inverted Sea with 44 enemies. Three further sessions with screenshot capture off averaged 60 FPS across all four zones. Use `--no-screenshots` with the shore benchmark to isolate capture overhead. The cause of the occasional hitch is unresolved.

## Across the current

- The Inverted Sea turns one compass point, the Dead Engine three, and Astra's World reverses course. The longer crossings reach both corners. Tested 96 combinations at 30, 60 and 120 Hz. Three staged jumps in Chrome cleared the diagonal at every depth. All four replay seats agreed through the zone changes, guardians, crash and Salt Break.
- The radar and pause chart mark the moving front with direction arrows. The chart tracks both halves of the Shears and the Newt's breach. A north tick and the offering symbols help players locate the unclaimed prize mentioned when the Engine opens. Checked all three overlays in Chrome.
- Glass Halo, Black Iron and False Moon now preserve a stronger or longer active Well shield. Damage that breaks the ward clears its time. Tested all three spells on a second player under address and undefined-behavior sanitizers.
- Run the expedition pilot with `--sweep --after --late --alone` to turn off CPU companions. Across four routes, four seeds and four heroes, 42/64 solo trials reached dawn and 36 survived the next full Strand wave. With companions those figures were 63 and 62. The early relic route helped most in solo. The pilot has full map awareness, so use these results for relative difficulty.

## The drowned

- The [crowd study](Orrery/Play/README.md#the-same-horde-in-four-places) compares identical approaches across four shores. Moving pools of light, clock markings and salt deposits follow the animated figures. Watch the light on a Bell Diver’s clock for its attack.
- The 44-enemy local Chrome benchmark ran at 60 FPS with capture off in each six-second sample. Rebuild the benchmark and run `node Tools/verify-orrery-web.mjs wardrobe` to check that the active uniforms follow all four zones and clear in all three original arenas.

## Last stand

- On defeat the chart redraws up to eight seconds of a party’s approach at double speed, then leaves the final positions visible. A change of zone or gate resets the trail. Reduced motion shows the final frame directly. Online players still return to the party at the usual time. The summary stays in local memory.
- The `recap` Chrome fixture checks two fallen players, the end frame, restart and reduced motion. The online regression passed four browser clients on loopback. Four WebAssembly simulations matched through each entire first diagonal crossing, including the independently timed contact of all four seats.
- `Tools/verify-horde-sync.cpp` runs all four shores as well as the original arenas. Four native clients agreed through 1,800 ticks per shore at the production cap and in an isolated 256-enemy fixture, including a Glass Newt breach. The enlarged test never reaches the browser renderer or production build.

## Return to shore

- Matched all nine optional journey beats against playable scenes in the creative brief. The 93-second local gameplay reel includes all four environments, the flight, hammer and Shears dodges, the crash and the new crowds. The test rig jumps between encounters. Verified the soundtrack and sampled 24 frames.
- A win in the Orrery now supersedes a tied boss record from a different arena. Merely reaching that guardian keeps the previous record. The wardrobe test in Chrome also loads old wave records and verifies credit on returning to the main menu.

## Voices of the drowned

- The reverse of the pause chart holds [seven engraved memories](Orrery/Play/README.md#inside-a-pearl). Each begins as a compass clue. Party discoveries replace the clues with fragments of the catastrophe. The panel uses the existing shared mask, with no network message, saved file or combat overlay.
- Replayed the whale, exchanged pickups between two seats and checked all seven etchings after the crash. Verified D-pad, B and mouse navigation in Chrome and reviewed a phone-sized layout. The C++ Nacre and depth tests passed under address and undefined-behavior sanitizers. The 147 Node server tests passed.

## A whole expedition with friends

- Run `node Tools/verify-ground-sync.mjs --voyage` after building. Two, three and four simulated players each use their own release WebAssembly game, with focus lock enabled. They choose inputs from their snapshots every 200 ms. All 18 runs across six seeds defeated five guardians, survived the crash and completed the next full wave. The tests compare each tick, check hashes on event frames and replay from prior checkpoints at each landing. These are local codec and simulation tests. Actual internet latency and human difficulty are unmeasured.
- Four coordinated wizards originally ended the Bell Prior fight in 4.4–5.1 seconds, sometimes before a single strike. Health now increases by 75% of base per additional human in that fight and 50% in later fights. The first three guardians check the tide approaching their target. The Prior attacked with the bell and hammer in all 18 runs. Four-player fights with the Prior took 11.4–11.7 seconds. Solo and CPU health settings are unchanged. In the separate 64-run pilot, 45 solo and 62 CPU-assisted runs reached dawn. Of these, 39 and 61 cleared a full wave on Astra's World.
- The boss banner confirms a successful sidestep during windup and identifies the local player still in danger. The two banner tests read the text drawn by Chrome. The four-seat Undertow fixture verifies one warning, three clear signals and one shared digest.
- A digest taken on the exact Salt Break frame used the client’s local caster number. Added canonical seat mapping for event 42. Reproduced the mismatch at tick 218, then verified the four clients agree and can replay through the impact with `--descents`.

## The sound of a discovery

- Collect pearls in any order. Each one plays its own note and briefly stamps the existing counter with the matching engraving. The counter then gets out of the way until another discovery, a nearby glint or a flight prompt. The pause chart keeps the total. Pearl voices opens to the latest witness.
- `node Tools/verify-orrery-web.mjs voices voices-split voices-solo` checks the actual text, order, all seven engravings and menu controls. The shared overhead view shows one team seal and split-screen shows one in each view.
- An Adventure flight regression check sometimes missed a fast trigger release. Two display frames can fit in one server tick. Verified tap counters and spell slots separately from held and released trigger flags. The local four-browser test passed on all eight destinations with no changes to Adventure or the wire protocol.

## Reading the ground

- [Four overhead studies](Orrery/Play/README.md#four-shores-from-above) show the internal routes at matching scale. Ridge shadows sample the nearby banks toward the key light. A broken line of pressure cracks borders the lunar plain. The outside movement limit is still ±23 m in both axes.
- Six [shell galleries](Orrery/Play/README.md#the-watching-shells) now have scalloped crowns and a gold eye on the wardable side. It closes when the ward is raised and opens in proportion to damage. Neither the collision boxes nor the climbing handholds changed. Both `valve` and `valve-lite` in the Chrome suite check the 3.5-second interaction and the six individual eye states. The entrance fixture passed with address and undefined-behavior sanitizers.
- Repeated `node Tools/benchmark-pacing.mjs --seconds=6 --shores --no-screenshots` on the M1 Pro with the new terrain and 44 enemies in Chrome. Each shore measured 60 FPS with a 16.8 ms 99th percentile over its sample. Short local tests cannot rule out occasional hitches.
- The [pause chart](Orrery/Play/README.md#the-watching-shells) shows all six solid shell wells. A gold eye means an active breach. The pale blue line shows remaining ward strength. The final eight seconds of chart playback preserve each ward independently.
- `node --experimental-default-type=module Tools/verify-orrery-watch.mjs` checked four players and six changing wards at 30, 60 and 120 Hz, including gate and shore resets. The Chrome suite passed split-screen, normal and reduced graphics ward tests, Pearl Voices and the defeat replay. Checked the key down to a 393 × 852 viewport.

## The first shadow

Historical prototype. See [One minute past noon](#one-minute-past-noon) for the current timings and victory condition.

- The landing wave and two full waves on Astra's World lead to The Last Hour. Defeating it triggers a three-second release and an eight-second reversal. The [storyboard](Orrery/eclipse.jpg) informed the sun, the wheel and the spiral return. The same eclipse now binds the opening and ending together. See [cycle rules](Arenas.md#astras-world). Slot 4 is a cinematic destination only. Hardware, party, account and wave state stay in one simulation. Snapshots 3456–3458 carry the return count and the two wave markers.
- With the benchmark prepared, run `node Tools/verify-orrery-web.mjs eclipse eclipse-eyes eclipse-shared eclipse-split` for four Chrome views. The staged wave 16 return restored the original positions and six locks. The solo Prior came back with 4,800 HP, up from 3,200. The reduced split profile uses emulated pads.
- `node Tools/verify-ground-sync.mjs --cycles --descents` tests the actual release gameplay with simulated input and a separate staged replay. Seed 113 returned two, three and four wizards on waves 15, 14 and 12. On seed 908 four wizards returned on waves 13 and 21. On seed 113 they died to the second Astronomer. All four clients replayed the scripted return at tick 241.
- `Tools/verify-orrery-return.cpp` passed 90 returns with address and undefined behavior sanitizers. Ten existing co-op, progression and encounter fixtures and 18 pre-return party routes passed. With the pilot's `--sweep --late --apex --six`, 35/64 solo and 59/64 CPU-assisted parties defeated The Last Hour. Of the original parties, 11/64 solo and 29/64 CPU-assisted routes survived six full waves beyond the landing wave. These are bots with full knowledge of the map.

- [Reversal frames](Orrery/Play/README.md#the-first-shadow) show the weather on the ocean planet, seven pins on the dial and fading footprints. The renderer samples each human wizard's first 18 strides locally during the opening 20 seconds of each cycle. The prints appear for 13 seconds after the next return. A new browser session has no previous tracks.
- Four distinct breaker materials share the same jump timing. Chrome profiles `breaker` and `breaker-lite` passed the four jumps each. Six-second 44-enemy samples on an M1 Pro at 1440 × 900 held 60 FPS on all four shores, with a 16.8 ms p99 frame interval. These are local samples.

## The Last Hour and the manta course

- [The seven pilgrims](Orrery/Play/README.md#the-last-hour) rise in groups of three and four. Each follows a pearl, then the guardian. The clock’s arms reverse their sweep. Interrupt them with Salt Break or shelter on a dial. In the release scene the prisoner opens to reveal the eclipse. Twelve strokes and a reversed shore motif accompany the return. Gold seams mark guardians you meet again.
- [Manta Quay](Orrery/Play/README.md#a-route-above-the-waves) now offers a steerable 12-second course. Wide rings and drifting gold ones charge different amounts. Every catch strikes the ground. Seven unlock the strongest dive. Riders choose independently. The deterministic client computes snapshots 3459–3498 from existing inputs.
- Run `node Tools/verify-orrery-web.mjs hour hour-lite slalom slalom-eyes` after preparing the benchmark. Staged Chrome battles recorded 6/6 and a return. Both flight views reached seven linked rings with more than three seconds left. The native flight fixture covers 128 paths at 30, 60 and 120 Hz. Four simulated riders took different paths, linked their dives to the same simulation and stayed synchronized. A separate four-browser local WebSocket test passed.
- The four-shore Chrome test held 60 FPS at 1440 × 900 with 44 enemies for six seconds per shore. These are short local samples. No physical Xbox or long-distance test.

## The keeper and the chase

- Open **Endless Survival → Astra’s World**. Compare the [six guardians and both key bearers](Orrery/Bosses/README.md) with their studies. The new sheet covers Sirocco, both halves of the Syzygy, the Regent and Rime. Each guardian wears different materials and moving details. Rime’s collar is linked to an extra hand beneath the twelve clock arms. The pet shares the keeper’s movement and attack cues. It cannot deal or take damage separately.
- [Two routes](Orrery/Play/README.md#room-to-run) let players retreat while healing. The eastern bend is wider and uses the same bank data for rendering and collision. In the native test, run `Tools/verify-orrery-escape.cpp` with `--sweep` for 12 seeds per pack and circuit. A solo sprint from half health without casts or jumps completed 119 of 120 laps. Only 33 ended with a net gain. These are staged pursuits at wave 3 with 12 enemies and wave 15 with 44. In particular, stragglers can intercept the runner on the return leg.
- After building and preparing the benchmark, run `node Tools/verify-court-art.mjs` with and without `--lite`. The Chrome hour and scars tests covered the final collapse, rewind and rematches. `node --experimental-default-type=module Tools/verify-frost-lizard.mjs` checks every tether connection and samples skinned vertices against the local floor. Contact at the edge of raised banks still needs a human playtest. The native tests covered 30,690 guardian paths and 98 layouts. `node Tools/benchmark-pacing.mjs --seconds=6 --court` held 60 FPS for each guardian with 44 enemies in the final local sample. This load is synthetic, especially for the last guardian who normally fights alone.

## One minute past noon

- Start in **Endless Survival → Astra’s World**. [The story](Orrery/Story.md) connects the child, the Astronomer and the father. The first defeat of the Last Hour brings back the dead in a 20-second reversal. Win the second crossing to see the world restored. The four shores and their guardian encounters change music with the story.
- [Compare the Blender pass](Orrery/Blender/README.md) in both lives. The four editable source files reproduce the browser assets. The effects, rigs and simulation stay in the game.
- After building and preparing the benchmark, run `node Tools/verify-ground-sync.mjs --cycles --descents`. With normal controls, seed 113 reached the return with two, three and four seats. Four seats on seed 908 finished on wave 19. The scripted replay agreed across four cores at tick 600 of the reversal and tick 420 of the restoration. These are local simulations of network clients. The native test in Tools/verify-two-cycles.cpp separately accelerates combat in 18 runs.
- Chrome passed `node Tools/verify-second-toll.mjs` with and without `--lite`, including a clean restart. Short five-second pacing samples in all four regions and six court encounters held 60 FPS with a synthetic 44-enemy horde on an M1 Pro. Measure again on the console and check voice intelligibility on speakers before tuning further.

## Next expedition

Play the opening with a human party on separate machines, including Xbox Edge. See whether players can read the tide, find their first dial and distinguish an active shell from a sealed one without coaching. The next terrain experiment is a narrow inlet extending past the northeast edge. Test actual walking, climbing, navigation, boss placement and camera framing before changing the current square outer limit.

## 18 December 2026 · Native client checkpoint

About 40 minutes of integration and validation. Launch `Astra/Play.command` or see the [native build guide](../Astra/README.md). [Decisions and results](AstraNative.md) cover the Blender assets, UE 5.7 game, local party validation and battle measurements. The packaged tour and 18 simulated routes completed both crossings. Local output is under `.web-build/Astra`. Next, check sustained frame pacing and combat readability on an unassisted run, then test the relay across two physical machines. No production deployment.

## Native art and playability candidate

The first art pass covers [all 66 groups](Orrery/AssetQueue.md). The new native build uses shared spell choreography, Blender effects, adaptive music and updated clues. The [release checklist](Orrery/NativeV1.md) is separate from asset coverage. High priority next steps are first-time navigation, the Inverted Sea retreat, a full unassisted expedition and native networking between physical Macs. Keep the browser service and public relay unchanged.
