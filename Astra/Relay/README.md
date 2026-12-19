# Private native parties

Each relay supports one group of two to four native clients. Choose an Endless arena or any of four Adventure chapters. A party travels together through the subsequent chapters, and each machine saves its own completion record.
Each computer renders its own perspective and owns one controller or keyboard.
Use the **same packaged build** for everyone. This listener reuses Nightward's
`Room`, `Peer` and 30 Hz binary stream on a separate port. The browser lobby,
its passwords, and production deployment are independent. Browser clients and
native clients cannot join the same run.

## Join from the game

Start the relay before joining. **Online Party** defaults to `ws://127.0.0.1:8488/online`. For a remote private relay set `ASTRA_PARTY_URL` to its trusted `wss://` endpoint and `ASTRA_PARTY_KEY` in the native process environment. The key is never part of the address or the menu. Only configure a host you trust with this key. The existing `-PartyURL` command line still connects directly.

1. Choose **Online Party**, enter a unique name, and select **Join**. The first player hosts. While the room is open, the host can remove a player and anyone can update their name.
2. Select **Lock party** when two to four people have joined. The host chooses **Endless Survival** or **Adventure**. Use **Party room** to reopen seats.
3. Choose your wizard and select **Ready**. A ready wizard is reserved. The host chooses a ground or chapter. A destination change clears the votes. **Force start** skips voting. The server still waits for every game to finish loading.
4. After a run, the roster stays connected at mode selection. The host can also choose **End match** from pause. Leaving a live match ends that run for the group. A lost connection has a short grace period in play.

**Quick party** and direct command-line launches use the separate automatic join flow. Set the same party size and Adventure chapter on each client. It starts on the last join and closes after the run. A relay can serve only one of the two flows at once.

## Casting saved spells

Enable God Mode and select an accepted spell on your own Mac during ground combat. Each player controls their own selection and spending limit. Other players see the summon even if they have no saved spells or leave God Mode off. Flight and Last Draw keep their own controls.

A cast shares the selected design with the private relay. The relay validates the design against the 48 KiB browser schema and sends everyone the artwork and a numeric program for the chosen spending limit. The rest of the library, edits awaiting approval, prompts and model details stay local. Each machine checks the wizard's current level, health and mana before applying the cast. The relay accepts a burst of three requests per seat and replenishes one every 15 ticks.

Slots 48 through 51 identify relay-issued casts for seats 0 through 3. The corresponding text record carries the run, tick, seat and a unique art serial. Ordinary one-shot spells take priority. Reconnects replay the records for missed frames and keep earlier active summons. The loopback test below casts two visually different spells while a fourth client reconnects and compares all four simulations.

## Local test

From the repository root, install the project's npm dependencies if needed.
Use Node 22 and a C++17 compiler for the integration test.

```sh
node --test Astra/Relay/party.test.mjs Astra/Relay/gather.test.mjs
# Also exercises two packaged clients when a Mac build is available
node --test Astra/Relay/gather-probe.mjs
# Two synthetic libraries, wheel selection, three rendered summons and a forced reconnect
node --test Astra/Relay/magic-probe.mjs
node Astra/Relay/server.mjs
```

The default listener accepts IPv4 loopback connections only. Launch two copies
of the Mac package in separate terminals, adjusting its path if necessary.

```sh
APP=.web-build/Astra/Astral.app/Contents/MacOS/Astral
"$APP" -PartyURL=ws://127.0.0.1:8488/online -PlayerName=Alice -PartySize=2 -PartyHero=0 -windowed -ResX=960 -ResY=540
```

```sh
APP=.web-build/Astra/Astral.app/Contents/MacOS/Astral
"$APP" -PartyURL=ws://127.0.0.1:8488/online -PlayerName=Ben -PartySize=2 -PartyHero=1 -windowed -ResX=960 -ResY=540
```

Use a different name per seat and the same `-PartySize` on every client.
Names can contain 1–20 letters, numbers, spaces, periods, hyphens and
underscores. The first to request a wizard gets that wizard. Hero numbers
are 0 Elara, 1 Orren, 2 Ivara, 3 Sable. Omit `-PartyHero` for automatic
assignment. The game starts once all named players join and acknowledge
loading. Esc during active play opens the party menu while combat continues. Confirming **Leave party** ends the run for everyone.
Once your client reports victory or defeat, you can return home while the
remaining clients finish. The relay keeps your seat neutral until everyone
finishes or ten seconds have passed since the first completion. Launch again
for a fresh party. Without `-PartyURL` the normal local menu opens.

## Optional private Mac mini listener

This is a separate opt-in service. Bind to a private interface and restrict
the port to the intended players. Set these environment variables on the
server before running `node Astra/Relay/server.mjs`.

- `ASTRA_BIND` is the host's private IPv4 address.
- `ASTRA_PORT` defaults to 8488.
- `ASTRA_TLS_CERT` and `ASTRA_TLS_KEY` are file paths to the certificate
  chain and its private key. The certificate must cover the relay hostname
  and be trusted by each client.
- `ASTRA_PARTY_KEY` is a separate random shared party secret of 32–128
  URL-safe characters (letters, numbers, underscore and hyphen).

Only share the party secret with the group. Set it as an environment
variable on each machine launching the game. Use
`-PartyURL=wss://<private-hostname>:8488/online` with the trusted private
hostname. Keep the secret out of command arguments, source files and logs.
Do not distribute a TLS private key with the game.

## Synchronization

Each client sends 10-byte controls to the relay. The relay timestamps them
and returns ordered frames of 24, 34 or 44 bytes. Every client advances the
same seed and canonical seat order, including its own seat. A checksum of
selected gameplay state is compared every 150 ticks. On a brief disconnect
during play, current native clients keep their simulation in memory and retry
automatically for up to eight seconds from the last frame. The party continues
with neutral input for a disconnected seat. The relay retains that seat for
ten seconds. The client must return with its original session token, run and
roster, then process every missing tick in order (up to 240 frames) before
returning to live play. Closing the app cannot restore a run on relaunch.

Explicitly leaving an active game still ends it for the group. A checksum
mismatch, frame gap or expired connection ends play. The relay does not
repair simulation state or run server-authoritative combat.

The integration test opens six ephemeral loopback relays and starts seventeen
independent headless C++ simulation processes. For each group it compares
every received frame and the final state digest, checks extra connections
cannot evict players and exercises completion, early exit, deadlines,
mid-match disconnects, neutral input, resumed play and explicit departure.

After packaging on macOS, run the rendered two-client probe normally and with
a forced disconnect at tick 45. Both variants compare frame 150 hashes. The extended stall test requires a replay of more than 120 missed ticks and compares both clients at frame 300. One client opens My controls from the live party overlay and returns to combat. When testing a build in another directory set ASTRA_OUTPUT to the full path of the directory containing Astral.app.

```sh
node --test Astra/Relay/menu-probe.mjs
ASTRA_TEST_RECONNECT=1 node --test Astra/Relay/menu-probe.mjs
# Map IDs 0–2 for the returning Endless grounds, 3 for Adventure, 4 for Astra’s World
ASTRA_TEST_MAP=3 ASTRA_TEST_CHAPTER=2 ASTRA_TEST_RECONNECT=1 node --test Astra/Relay/menu-probe.mjs
# Pause the disconnected test process for 5.2 seconds before it can rejoin.
ASTRA_TEST_RECONNECT=1 ASTRA_TEST_STALL=1 node --test Astra/Relay/menu-probe.mjs
```

## Two-Mac exercise

Use the same locally built app and this relay checkout on two trusted Macs.
The current native protocol is `astral-17`. Update clients and relay together. Input flag 16 holds a charge and slot 0 releases it. Neutral input cancels the charge. The 10-byte seat input uses flag 32 for dodge and 64 for a fresh parry attempt. Bits 10–13 carry the Use prompt when Use is pressed. Otherwise they carry a single counter flick (1 left, 2 right, 3 up, 4 down). All seats simulate the same quarter-speed interval at the usual relay tick rate. The rhythm gate allows 140 ms on either side of a beat plus two relay ticks of late tolerance. Each seat tracks its own target, sequence, length, beat deadline and incoming damage. The party checksum includes the pending hit. Every peer resolves the unblocked share locally. Bits 14–15 select the previous target, next target or next weak point. The server needs the shared
`Server` modules and the installed `ws` dependency. This test runs an
isolated listener. Pick unused loopback ports and a writable working directory.
Forward the guest port to the host over an existing trusted SSH connection.
Start the guest within a minute of starting the host.

```sh
# In a guest terminal, leave the private tunnel open during the exercise
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18986:127.0.0.1:18987 your-host

# On the host
node Astra/Relay/pair-probe.mjs host /path/to/Astral.app 18987 baseline

# In a second guest terminal
node Astra/Relay/pair-probe.mjs guest /path/to/Astral.app 18986 baseline
```

Repeat on both machines with `recovery` to drop the guest at tick 451 and
the host's own player socket at tick 789. The relay stays running during
these two interruptions. Both clients must restore their original seats.
The test drives two named wizards through normal movement, jump and spell
inputs, with no invulnerability or extra resources. Each run compares ten
state hashes over 1,500 ticks at 30 Hz. The app requests a viewport capture
at tick 900 on both machines and writes an exercise log in the working
directory. The screenshots capture the next rendered frame, which may
include a later simulation tick. Test processes quit automatically. Close
the tunnel afterwards.

Ping times include WebSocket processing and any tunnel delay. The traffic
counters include WebSocket overhead and the test pings after gameplay starts.
SSH, IP and link overhead are outside those counters. A short test cannot
establish internet performance or verify every cutscene across a full run.
