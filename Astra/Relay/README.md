# Private native parties

Astra's World supports one group of two to four native clients per relay process.
Each computer renders its own perspective and owns one controller or keyboard.
Use the **same packaged build** for everyone. This listener reuses Nightward's
`Room`, `Peer` and 30 Hz binary stream on a separate port. The browser lobby,
its passwords, and production deployment are independent. Browser clients and
native clients cannot join the same run.

## Join from the game

Start the relay before joining. **Online Party** defaults to `ws://127.0.0.1:8488/online`. For a remote private relay set `ASTRA_PARTY_URL` to its trusted `wss://` endpoint and `ASTRA_PARTY_KEY` in the native process environment. The key is never part of the address or the menu. Only configure a host you trust with this key. The existing `-PartyURL` command line still connects directly.

Choose an unclaimed wizard, enter a unique name or leave it blank for an automatic name, and set the same party size as the other players. Choose **Join party**. Press Escape or B to leave the waiting room.

## Local test

From the repository root, install the project's npm dependencies if needed.
Use Node 22 and a C++17 compiler for the integration test.

```sh
node --test Astra/Relay/party.test.mjs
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
loading. Esc during active play leaves the group and ends the run for everyone.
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
selected gameplay state is compared every 150 ticks. A mismatch, lost frame,
or disconnect during active play stops the run. This prototype does not perform reconnects,
state repair or server-authoritative combat. Performance over a WAN and
mixed hardware needs separate measurement.

The integration test opens four ephemeral loopback relays and starts eleven
independent headless C++ simulation processes. For each group it compares
every received frame and the final state digest, checks extra connections
cannot evict players and exercises simultaneous completion, early exit after
completion, the ten-second deadline and mid-match disconnects.
This tests the shared wire code and simulation. It does not exercise
Unreal's rendered client, TLS or a live Mac mini.
