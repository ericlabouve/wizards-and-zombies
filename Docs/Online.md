# Online parties

Open the server’s HTTPS URL in Chrome or Microsoft Edge. Each person uses their own device and can pair one Xbox controller or use their keyboard and pointer. Press a button on the controller to activate it. Enter the shared party password on the first visit in each browser profile and choose **Online party**. All players should use the same server URL.

**Xbox controls in Edge.** If the left stick moves a cursor, look for the [controller icon beside the address bar](https://nvidia.custhelp.com/app/answers/detail/a_id/5298). Select it with **A** and choose **Use game controls**. You can also try holding **☰ Menu** on the title or pause screen to open [Edge’s controller menu](https://docs.webrcade.com/platforms/xbox/). Press the D-pad to confirm the game highlight moves.

**Xbox graphics.** Use the same address on Xbox and computer. Nightward automatically uses Xbox graphics in Microsoft Edge on every device. Chrome keeps its standard graphics, even with an Xbox controller. The main menu footer says **Xbox graphics** when the profile is active. Older `/xbox` bookmarks still work. The Xbox profile draws the 3D scene directly at up to 960 × 540 and keeps the interface separate. It skips dynamic shadow maps, reflections and the HDR effects pass. The console still needs WebGL 2 and a compatible controller.

**Concurrent games.** The server hosts two independent local games and one online party of up to four players at the same time. A single-player run or a pair sharing one screen takes one local slot. Starting through **Online party** uses the party even if the host plays alone. Local starts never take seats from the party or block it from starting. When both local slots are occupied, another local start must wait. If the party is also playing or loading, new visitors can choose **Try again** when a game ends.

A hosted solo or couch game keeps its slot while paused and between chapters. Returning to the main menu, finishing the game or closing the tab releases it. These games need a live server connection. The standalone HTML file works offline and uses no server slot.

1. **Gather your party.** Everyone enters a different name and chooses **Save name**. Wait until everyone is present, then the host chooses **Lock party** to reserve the current roster of one to four people. The room shows who is hosting.
2. **Choose a mode.** The host picks **Endless survival** or **Adventure**. Anyone can open **Settings** to adjust their own view, controls and sound. The host can choose **Party room** to reopen the roster for new arrivals.
3. **Choose your wizard.** Each player picks a wizard and selects **Ready**. Picking an occupied wizard swaps places if the other player is still choosing. The host picks the arena or starting chapter. Changing the destination clears readiness. Once everyone is ready, the host starts the game. To skip waiting for Ready, the host can select **Force start**. Everyone joins with their current wizard and play begins once all devices finish loading.

**Removing a player.** Before a match, the host can choose **Kick** next to a name and confirm. At mode or wizard selection, open **Manage party** first. The other players keep their wizard choices and Ready status. Kicking someone does not ban them from joining an open room.

**Downloads.** The main menu starts loading wizard portraits in the background. Each lobby prioritizes a portrait of the current lineup. Three-player parties also preload the other trios after the host locks the roster. Swapping wizards moves each name to the corresponding character. The bar on the wizard selection screen counts ready assets for the selected game on your device. Changing the selection updates the count. You can press **Ready** during downloads. During **Entering the veil**, the bar tracks asset counts, lighting, shaders and the first frame. The percentage represents preparation stages, not time remaining. If others are still loading, you’ll see how many players are ready. Data Saver and very slow connections defer downloads until the game starts.

**Personal controls.** At wizard selection, use **Settings** beside **My controls** to switch between first and third person on your device. Your wizard and Ready status stay the same. For button assignments, use **Settings → Controls** or **My controls**. You can also open **My controls** from the party menu during play. The match continues while you edit. Choose a preset, select an action, then press a key or controller button, or select the input on the diagram. Choosing a button already in use swaps the actions. **Restore defaults** affects only your displayed preset.

Online profiles start with this browser’s local bindings. The game saves changes under your party name in this browser on this device. Reuse your name to recover the layout even in another party seat or on another wizard. People sharing a browser should use distinct names. A different computer or browser needs its own setup.

**Inactive parties.** After two hours without activity from anyone, the server ends the online party and releases its seats. This applies in the lobby and during a run. A new member, lobby actions, or gameplay controls restart the clock for everyone. Pings and automatic reconnects do not. You can start a new party immediately.

When the game ends, the party returns to mode selection with its names and seats intact. Press **V** during play for frame rate, round-trip time and traffic in bytes per second. This estimate includes WebSocket framing and heartbeats and excludes TLS, IP, relays and asset downloads. A gap above 80 ms shows the longest pause between received updates in the last reporting interval. Network jitter and a busy browser can both cause gaps. Escape opens the party menu while the game continues. The host can end the run for everyone. If disconnected during play, leave the tab open for up to 30 seconds to reconnect. Leaving or timing out ends the run and reopens the party room.

In the online lobby, choose **Settings → First person → Movement preview** to try an immediate response to walking. This option starts off and is saved on this device. On connections with at least 20 ms of measured round-trip time, it can move your camera up to 18 cm ahead while waiting for confirmed input. The camera can correct itself on a sudden stop. The preview respects walls and gates and switches off during focus, casts, mounting, stale updates and catch-up. Character positions, spell hits and damage still follow the shared simulation.

Each browser has a separate full-screen view and saves its own progress. The standalone file keeps local play including two controllers and split screen. The online menu appears on the password-protected site.

Each machine runs the simulation on its CPU and renders the scene with its own WebGL 2 device. Frame pacing, drawing resolution and shadows adapt locally. The server sends controls rather than video. A phone can open the site, but movement and combat still need a supported gamepad or keyboard and pointer. Desktop browser emulation does not establish performance on physical phones.

If the public Funnel URL works with Tailscale disconnected but fails when connected, the device may be using the private route. Check whether that device is permitted to reach the game node on TCP 443 before troubleshooting the game password.

## Hosting

Use Docker Compose with the included Dockerfile. Build from the repository root. No Docker host ports are published. The dedicated Tailscale container and game share one network namespace. Keep the DNS identity, HTTPS permission, any Funnel grant and the password volume separate from other services.

On first setup, run these commands on the Docker host.

```sh
docker volume create nightward_credentials
docker run --rm -it --network none -v "$PWD/Server:/setup:ro" -v nightward_credentials:/keys node:22-bookworm-slim sh -ec 'node /setup/set-password.mjs /keys/nightward_password && chown 1000:1000 /keys/nightward_password'
docker compose up -d tailscale
docker compose exec tailscale tailscale up --hostname=nightward --accept-dns=false
```

Use a unique game password, 12 characters or longer. The setup tool saves a salted scrypt verifier and refuses to overwrite an existing file. Keep the device authentication link private. Put the exact origin in the host’s ignored `.env` file, for example `NIGHTWARD_ORIGIN=https://nightward.example.ts.net` with no trailing slash. Use the actual node name assigned by Tailscale.

```sh
docker compose up -d --build game
docker compose ps
docker compose exec tailscale tailscale serve --bg http://127.0.0.1:8080
```

For public HTTPS, enable [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel) for just this node and use `docker compose exec tailscale tailscale funnel --bg http://127.0.0.1:8080` in place of Serve. Check `docker compose exec tailscale tailscale funnel status`. Verify the URL from a device outside the tailnet before sharing. The login form and health check are public. Game and WebSocket requests require a valid login session. To turn off public access, run `docker compose exec tailscale tailscale funnel --https=443 off`.

### Remembered browsers

Use a browser profile you trust. Anyone using that profile can enter Nightward. The game renews a secure, HTTP-only cookie on each visit for up to 400 days. Clearing site data, closing a private session, browser expiry, or using a different profile can require the password again. The Docker deployment keeps a one-way identifier and expiry per browser on the devices volume. Names and network addresses never grant access.

To change the password and revoke all remembered browsers, do this between games on the Docker host. The command prompts for the new password twice. Recreating the game container loads the new verifier and disconnects current sessions.

```sh
docker run --rm -it --network none -v "$PWD/Server:/setup:ro" -v nightward_credentials:/keys node:22-bookworm-slim sh -ec 'node /setup/set-password.mjs /keys/nightward_password.next && chown 1000:1000 /keys/nightward_password.next && mv /keys/nightward_password.next /keys/nightward_password'
docker compose up -d --no-deps --force-recreate game
```

### Preferred host

The first player hosts until the preferred host joins the open party. The role transfers automatically, keeping wizard seats in place. If the host leaves, the earliest remaining player takes over.

To enable this on the included Tailscale deployment, set `NIGHTWARD_HOST_LOGIN_HASH` in the host’s ignored `.env` file to the lowercase SHA-256 hex digest of the preferred user’s exact Tailscale login name encoded in UTF-8 without a trailing newline. Leave it unset for first-join hosting. With the option set, the server binds to loopback and relies on [Tailscale identity headers](https://tailscale.com/docs/features/tailscale-serve#identity-headers). Keep the trusted Tailscale proxy as the only entry point.

The preferred host signs in with Tailscale connected on a device under that account. Look for **Host recognized** on the password form. Host priority is separate from remembered access. A verified visit keeps priority in server memory for up to 12 hours. New public Funnel sessions are guests. Display names have no effect on hosting.

### Updates

For updates, transfer the project and repeat `docker compose up -d --build game` between matches. This ends active matches and preserves remembered browsers when the password verifier and devices volume stay the same. Leave the volumes in place. The deploy host requires the source and assets, a Docker engine, and network access during the build. The final container runs as a non-root user with a read-only filesystem.

## Simulation and checks

The server assigns wizard seats, seeds the run and orders controls at 30 Hz. Each client consumes the same inputs, including its own. Ground combat runs in WebAssembly. Later Adventure chapters use seeded fixed steps. This model suits trusted friends. The server does not independently adjudicate combat or recover a game after a page refresh.

Version 3 encodes changes to the eight gameplay bytes per seat with short codes for common actions and movement. It also tries a range-coded representation when a baseline exists, retaining the shorter packet. Angles, axes, flags, slots and flight tap counts retain full precision. An unchanged server tick requires one payload byte. A held primary repeats server-side until release or a 250 ms input timeout. The protocol supports older transports. A separate build check prevents mixing simulation versions.

The server keeps 40 seconds of ordered inputs. After an interruption, a client resumes with a fresh baseline. Twelve or more missed frames travel in one message with runs of unchanged input packed together. No live tick waits for a batch. During active play a silent socket is retried after approximately 1.5–2 seconds. Lobby and loading screens allow longer gaps.

Every 150 ground ticks, multiplayer clients send a nine-byte report with the tick and a checksum of shared gameplay state. Each client retains four private checkpoints and a bounded input log in memory. On disagreement, clients replay from an earlier local checkpoint and compare again. No peer sends memory or supplies a replacement world. Repeated disagreement raises a warning. Recovery covers recent drift in active ground play. Hidden state, older divergence and a mismatch that has already ended a run or changed chapters can require a restart.

Once the online lobby selection settles for half a second, Chrome can start downloading the selected arena or chapter, the chosen wizards and their starting equipment. It queues up to three resources at a time, including the chest model or Adventure dialogue and music when enabled. Changing the selection discards queued work. A request already in flight can finish. Starting a match immediately uses the normal loaders and reuses pending and completed downloads. Data Saver and connections reported as 2G or slower skip this optimization. The server still validates authenticated requests, including revalidations. A slow first scene has up to two minutes to load. The server precompresses large eligible resources at startup and offers Brotli where it beats gzip. Each variant has a separate cache validator. The offline build still embeds its assets.

Each participant can advance a shared conversation. A Continue or Skip applies to the line or cinematic on screen when the button was pressed. The first wizard in seat order speaks for the party. The party clock pauses at chapter loading boundaries until all seats are ready. Faster paths hold cinematic presentation by up to 100 ms to compensate for different round-trip times. Gameplay inputs bypass that delay. Clients agree on simulation ticks, while network transit, frame timing and audio playback can differ across devices.

Run these from the project with Node 22, Chrome and npm dependencies installed.

```sh
npm run build
node --test Server/*.test.mjs
node Tools/verify-party-start.mjs
node Tools/verify-online-web.mjs
node Tools/verify-online-web.mjs --rtt=120 --silent --motion
node Tools/verify-ground-sync.mjs
node Tools/verify-ground-history.mjs
node Tools/verify-online-motion.mjs
node Tools/verify-online-traffic.mjs
node Tools/verify-online-horde.mjs --ticks=420 --map=2 --seed=5582 --fault
node Tools/verify-online-horde.mjs --enemies=256 --ticks=1800 --map=2 --seed=5582 --sustain --fault
node Tools/verify-shared-scenes.mjs --tribunal --slow-load --jitter --reconnect
node Tools/verify-shared-scenes.mjs --slow-load --jitter --reconnect
node Tools/verify-single-session.mjs
node Tools/verify-online-loading.mjs --progress
node Tools/verify-online-loading.mjs
node Tools/verify-online-loading.mjs --save-data --runs=1
node Tools/verify-online-loading.mjs --rapid-switch --map=3 --chapter=2 --runs=1
node Tools/verify-mobile-web.mjs
node Tools/verify-online-chapters.mjs
node Server/soak.mjs 120
node Server/benchmark.mjs
node Server/benchmark.mjs --legacy --combat
node Server/benchmark.mjs --v1 --combat
node Server/benchmark.mjs --v2 --combat
node Server/benchmark.mjs --combat
```

The four-browser game check compares player and enemy states at matching ticks, active models, spell releases, basic cast targets and animated effects through a reconnect. Its optional round-trip delay in milliseconds applies to WebSockets. The shared scene checks use four browser contexts with different delays. The tribunal test uses a temporary build that places the party at the encounters. Other chapter starts use the regular lobby.

The horde check renders a disposable wave-58 build in four Chrome views on one GPU. The game normally supports 44 active enemies. The 256 option enlarges only the temporary simulation and actor buffers, disables conflicting boss target indices and checks every enemy row on every tick. The sustain option replaces fallen enemies. Fault injection reduces one player's health on one client at tick 110 and requires the party to agree again by tick 165. To measure one view on the same hardware use `--views=1` without fault injection. Allow extra time for compilation and GPU warm-up.

The loading benchmark runs a separate local Chrome session. It defaults to 10 Mbps, 80 ms simulated round trip, five seconds in the lobby and another second after Ready. It reports cold and repeat visits, response bytes by phase and the time from Start to play. Pass --verbose for file timings or --lobby-ms=0 --ready-ms=0 for an immediate start. These are controlled local checks. For internet measurements, use V on each player's machine during the same match.

Add `--webkit` to the mobile test to include a locally installed Playwright WebKit engine. The soak test reconnects the fourth player once per minute and checks all missed frames against the other clients. Run for 2,300 seconds or more to cross 65,535 input updates.

Compare the last four commands for identical continuous steering, aiming and casting patterns. The regular test changes the aim every tick to measure latency. The benchmark creates four disposable WebSocket clients on loopback and reports input delivery percentiles, throughput and reconnect behavior. It excludes rendering, TLS, IP framing, internet latency and the initial download. Server responses compress the game and support authenticated conditional requests on later visits.
