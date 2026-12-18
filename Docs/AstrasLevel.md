# The Drowned Orrery

A palace once used to chart the sea of stars now floods with it. Look north for the eclipsed sun. When the tide comes, jump it or risk standing still on a dial to turn it against the horde.

```
   Star Archive ←→ Crown of Noon ←→ Well of Hours
         ↕                ↕                ↕
    Indigo Loom ←→ Arrival court ←→ Pearl Arcade
         ↕                ↕                ↕
         └────────── Manta Quay ───────────┘
```

Players begin in the court with a chest and a protected southern approach. The first two galleries flank the party. A cheap side gate opens a new route and another threat. The north vault houses the guardian. Further victories and the returning tide keep the palace changing after the vault falls.

## First expedition

Run `npm run build`, open `Play Nightward.html`, then select **Endless Survival → The Drowned Orrery**. Browser ID 4 preserves Adventure at 3. The native Unreal menu still offers its original three grounds.

- The Loom and Arcade cost 15 each, Quay 25, Archive and Well 30 each and Crown 75. Four approach directions alternate. Link different dials for mana, shards and up to six counterattacks. A complete chart shields the party. Bell Divers can be interrupted or tricked into tolling against themselves.
- The Bell Prior, Sirocco, Asterion, the Syzygy and the Last Astronomer share the guardian targeting and progression slot. The first two fights move to another room on the following wave. After Asterion, the last two descend at the north court. Defeating the fifth leaves survival running.
- The original score is reproducible with `node Tools/compose-score.mjs orrery --web-only`. Art is generated locally except the level-select WebP, captured directly from the WebGL scene.

## Verification

- Run the C++17 fixtures in `Tools/verify-{orrery-tide,orrery-court,bell-divers,entrances}.cpp`. Covered 64 gate masks, entrance sight lines, six hazard types, boss transitions, rewards and dodges. An independent sweep checked all five bosses at 2,387 positions apiece after fixing unreachable firing positions. Local co-op, levels, shard, online and existing dragon fixtures passed.
- `node Tools/verify-ground-sync.mjs` matched four simulations to wave 16 with 786 kills and 44 enemies. All 147 server tests and `node Tools/verify-online-web.mjs` passed using a disposable local server. No WAN or physical Xbox test.
- After `node Tools/prepare-benchmark.mjs`, `node Tools/benchmark-pacing.mjs --seconds=5` measured 60 FPS with 44 actors in local Chrome. Use `visitCourt(n)` in the benchmark for each boss. Temporary captures in `.web-build/stage1.jpg` through `stage5.jpg`.

Next pass: strengthen the transition shots, make the sky respond to the court and the hidden chart, and test first-person and shared cameras against each attack.
