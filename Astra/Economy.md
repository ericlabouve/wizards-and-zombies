# Astra’s World gate prices and fight pacing

**A solo wizard with CPU allies can aim for the Bell Prior on wave 2.** A stop at the Star Archive first costs six shards and the relic adds 50% to spell damage. The Well of Hours offers a heal and shield instead. Each visit is optional. The two side beaches start open.

| Native destination | Previous price | Shards now |
| --- | ---: | ---: |
| Manta Quay | 25 | 4 |
| Star Archive | 30 | 6 |
| Well of Hours | 30 | 6 |
| Crown of Noon | 75 | 14 |
| All four | 160 | 30 |

Each seal unlocks the whole room for the group, even if it has several entrances. Sirocco and Asterion prefer unopened rooms. Entering the Dead Engine opens every remaining seal for free. The rewind locks the four gates again but preserves the party’s collected shards, levels and permanent damage upgrades. No more than 60 shards are needed for all doors across both crossings. Chest prices are separate. A key from the Ink Regent or Glass Newt covers a chest draw.

## What half the kills buys

Each enemy drops a separate copy for every human, including enemies killed by CPU allies. The two income columns show collecting 80% of **all** piles and collecting 80% of just **your half** of the kills. Neither includes guardian rewards or tide bonuses. XP assumes a representative half of kills at the low end and full credit at the high end. Active players receive CPU kill XP within 12 seconds of participating. Ranges show expected values for these two scenarios before guardian rewards.

| Wave cleared | Enemies this wave | Heavy among them | Cumulative earned shards, all / own | Cumulative XP | Level |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 15 | 1 | 9.2 / 4.6 | 160–320 | 1–2 |
| 2 | 20 | 1 | 20.4 / 10.2 | 370–740 | 2–3 |
| 3 | 25 | 1 | 33.6 / 16.8 | 630–1,260 | 3–4 |
| 4 | 30 | 2 | 52.0 / 26.0 | 950–1,900 | 4–5 |
| 5 | 35 | 2 | 72.4 / 36.2 | 1,320–2,640 | 4–6 |

A walker averages 0.5 shards and a heavy averages 4.5. The expected payout per wave is `(0.5 × enemies + 4 × heavies) × pickup fraction`. The old Crown price exceeded mean earnings after five full waves. With independent whole-pile pickup at 80%, the chance of affording the new Crown directly by wave 2 is 95.6%. The chance of covering **all four doors** by wave 3 is 80.0%. If only your half of kills is reachable, the latter chance reaches 81.6% by wave 5.

## Guardian readiness

The level column is a target for the first crossing. A guardian victory awards enough XP to reach the next fight’s target even if the player missed most enemy XP. There is no mandatory level gate. The base primary multiplier excludes charging and relics. The wave and time columns are from a headless pilot with three CPU allies and tap attacks. The pilot takes different routes and collects loot as it moves, independently from the pickup model above.

| Guardian | Target level | HP and mana each | Base primary | Guardian HP, first / return | Typical wave, first / return | Median first fight, rush / relic first |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Bell Prior | 3 | 120 | 1.5× | 3,200 / 4,800 | 2 / 8 | 24s / 14s |
| Sirocco | 6 | 144 | 2× | 4,200 / 6,300 | 3 / 9 | 26s / 16s |
| Asterion | 10 | 207 | 3× | 9,200 / 13,800 | 4 / 10 | 37s / 23s |
| Syzygy | 13 | 299 | 4× | 15,750 / 23,625 | 4 / 10 | 48s / 32s |
| Last Astronomer | 17 | 430 | 5× | 24,000 / 36,000 | 4 / 10 | 62s / 39s |
| Last Hour | 19 | 516 | 5.5× | 32,000 / 48,000 | 7 / 13 | 58s / 41s |

After the first Last Hour, level 20 retains 516 HP and mana and a 5.5× base primary. The second crossing adds 50% guardian HP. The Ink Regent replaces a heavy every fourth wave. The Glass Newt follows the Astronomer and the Last Hour waits for the landing wave and two more clears. The second and third guardians relocate on the next wave. The following two fight in immediate succession, so the wave number can stay the same.

Across four seeds, four wizards and three routes, all 48 pilots reached the Crown by wave 2 and defeated the Astronomer. 43 beat the first Last Hour and 30 completed both crossings. The relic-first route finished 16/16, the shield-first route 9/16 and the direct route 5/16. This is a skilled pilot with full map knowledge. Actual players can move more slowly, miss drops, or use charged shots. The last fight’s time includes only successful defeats. Additional human players increase guardian health.

## Reproduce

From the project root, run the economy and purchase checks, then the input-only playthrough. The sweep uses seeds 7, 113, 441 and 908. The default trace is Sable on seed 113.

```sh
mkdir -p .web-build
clang++ -std=c++17 -O2 Astra/Tests/Economy.cpp -o .web-build/economy
.web-build/economy
clang++ -std=c++17 -O2 Tools/verify-orrery-run.cpp -o .web-build/economy-run
.web-build/economy-run --native --both --trace --sweep
```
