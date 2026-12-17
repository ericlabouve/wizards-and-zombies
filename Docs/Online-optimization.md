# Nightward online testing · December 12, 2026

Mac mini release `7ff3b3fe5672b6d831c7` • Four seats • 30 simulation updates per second

The largest measured gains were lower traffic, faster recovery after a connection went silent, and closer timing across Adventure scenes. The laptop-to-Mac-mini test showed no reliable reduction in network travel time. No one played from San Francisco during these checks.

## Traffic and response

| Test per player | Previous protocol | Version 3 |
| --- | ---: | ---: |
| Mixed inputs, upload | 410.5 B/s | 387.8 B/s |
| Mixed inputs, download | 435.6 B/s | 350.9 B/s |
| Mixed inputs, replay after 20 seconds | 7,000 B | 5,167 B |
| Idle replay after 20 seconds | 1,824 B | 40 B |
| Four-client combat on Mac mini, upload | 310 B/s | 286 B/s |
| Four-client combat on Mac mini, download | 599 B/s | 507 B/s |

The mixed profile used two minutes of repeatable inputs. Combat used 300 ticks. These counts include WebSocket framing and exclude asset requests, IP, TLS and tunnel overhead. The game compares compact encodings and keeps the shorter one. Live play retains all 30 updates per second. Only recovery batches missed updates. Trials that skipped live ticks or discarded analog samples traded away responsiveness or precision.

A separate four-client test traveled over an SSH tunnel on the private Tailscale connection to the Mac mini. Median input delivery to all clients was 31.3 ms before and 31.8–35.7 ms after. The slowest 5% started at 101.5 ms before and 103.6–106.8 ms after. Public Funnel sign-in and health checks passed on both routes. HTTP health checks do not measure gameplay latency.

With 120 ms of added round-trip delay, the optional first-person movement preview responded in 13 ms and shared movement was confirmed in 163 ms in the release check. This camera effect is off by default. It can correct up to 18 cm. Hit detection and shared positions stay unchanged. A silent disconnect reconnected in 1.78 seconds and recovered 58 updates in a 34-byte packet.

## Reliability

A candidate build ran four clients in isolation on the Mac mini for 18 minutes. All 32,400 ticks arrived in order at 30 Hz and all 540 replayed frames matched. The largest interval was 64 ms. The laptop test crossed tick 65,535 and finished with 73,746 ordered ticks and 1,230 matching replay frames. It recorded one 1.2-second stall while the machine was also compiling graphics. A stall can be visible even when every input is eventually delivered.

## Endless load

The released game allows **44 active enemies**. A disposable wave-58 build temporarily expanded the simulation and renderer, disabled conflicting boss markers and kept 256 enemies alive by replacing defeated enemies. These results describe a stress test, not a change in difficulty.

| Map | One view FPS | Four views FPS per view | Peak textures per view in four-view test |
| --- | ---: | ---: | ---: |
| Vesper Abbey | 59.9 | 38.1 | 310 |
| Mount Pyre | 59.9 | 38.5 | 309 |
| Cursed Elvin Forest | 59.9 | 36.8 | 325 |

Chrome used 1280 × 720 viewports with adaptive rendering. Four simultaneous views shared one laptop GPU for 1,800 ticks per map and ended at 65% render scale. Separate one-view runs lasted 900 ticks each. Frame rates vary by device. These tests measured different numbers of clients on the same hardware.

All four clients agreed on every enemy row at every tested tick. The test also removed 49 HP from player four on just one client at tick 110. All three maps detected the mismatch at tick 150 and agreed again by tick 165. The game uses private checkpoints and local replay to repair recent divergence during ground combat. A discrepancy that already ended a run or crossed a chapter can require a restart.

## Adventure and loading

Four Chrome sessions ran with 0, 40, 80 and 120 ms of added round-trip delay, jitter, intermittent 36 ms stalls, a reconnect and an extra four-second wait on one client. The first chapter used a scene-start fixture. The timing checks measured browser presentation and voice start events. Physical speakers and displays can introduce further differences.

| Chapter | Median / maximum caption spread | Median / maximum voice spread |
| --- | ---: | ---: |
| 1 and summit transition | 27.5 / 62 ms | 21 / 42 ms |
| 2–4 | 11 / 23 ms | 11 / 18 ms |

A separate 10 Mbps, 80 ms loading test allowed five seconds of lobby time and a second after Ready. Vesper Abbey took 5.14 seconds from Start to play on the first visit and 0.84 seconds on the repeat visit. The repeat visit transferred zero response body bytes. No asset downloads finished during the four seconds of active play observed in either run.

## Repeat the checks

See the [online guide](Online.md) for commands and limitations. Use the horde command with map numbers 0, 1 and 2. For the one-view runs, remove `--fault`, add `--views=1` and use `--ticks=900`. For a real remote comparison, press **V** on each device during the same wave and compare FPS, round-trip time, update gaps and traffic. A busy browser can also cause a gap.
