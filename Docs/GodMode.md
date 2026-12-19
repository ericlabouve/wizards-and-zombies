# Feature requests and God Mode

## Blender and Unreal quick start

This is the personal macOS workflow. **Create** in the browser workshop. **Play** accepted spells in a solo Unreal expedition. The Unreal game runs without Blender, a ChatGPT connection or the Unreal Editor. The current local launcher needs Node to import a personal library. Live dictation, editing and online God Mode casting are still browser features.

### Set up a creator computer

1. Install [Node.js 22 or later with npm](https://nodejs.org/en/download), [Google Chrome](https://www.google.com/chrome/) with WebGL enabled, and [Blender](https://www.blender.org/download/). Prefer **5.3.1** over 4.4.1. Both passed the animation bake on Apple Silicon. Blender includes Python and `bpy`. There are no pip packages to install.
2. Open Terminal in the Nightward project root. On a fresh checkout run `npm run god:setup`. This performs a clean install from [package-lock.json](../package-lock.json) and runs the offline creator check. It replaces the checkout’s node_modules. On an already configured computer run `npm run god:check` instead.
3. Run `npm run personal`. Leave the terminal open. Follow its private sign-in link on that computer and check your [plan and credit settings](#connect-your-chatgpt-plan). The workshop opens on the local server after sign-in. If you reach the menu, choose **Guides → Spellbook → God Mode**.
4. Type a spell or choose **Dictate**, review the transcript, then choose **Create spell**. Test the result with **Cast spell**. For edits, choose **Accept edit** to replace the active version. Keep the workshop open while it syncs. Only accepted designs reach Unreal.
5. Launch or relaunch with `Astra/Play.command` from the same macOS account. Use a [packaged build](../Astra/README.md) if available. With no build the launcher attempts a local Unreal build, which requires the development tools. Choose **Settings → God Mode · Saved spells**, enable it and start a solo **Endless Survival → Astra’s World** run. Select with **D-pad up/down** or **Page Up/Page Down** and cast with **Y** or **H**. The launcher refreshes the snapshot on each start. Opening the app bundle directly skips the refresh.

### Check the installation

| Command | What should happen |
| --- | --- |
| `npm run god:check` | Prints the Blender executable, runs a synthetic draft and refinement through Blender and Chrome, then verifies the exported keys and ten power tiers. |
| `npm run god:validate` | Also opens the newest signed local macOS game build, casts the test spell and quits. Requires Python 3.9+ and a packaged build. Inspect `.web-build/GodModeCheck.png` for the gold star and orbiting stars. |

Both checks supply scripted model replies, reference pixels and review scores. They exercise the real animation, rendering and export tools without contacting a model or reading your library. The second check verifies a cast in the game log and captures a frame. It cannot judge visual quality. Use the workshop to test a live request under your own plan.

- **Blender missing or wrong version**. On macOS the launcher prefers the newest compatible Blender bundle in ~/Applications or /Applications, including names like Blender 5.3.1.app. It then tries the command on PATH. To pin a version, run the following in the same terminal before launching the creator. Adjust the path to your installation.

```sh
export NIGHTWARD_BLENDER="$HOME/Applications/Blender 5.3.1.app/Contents/MacOS/Blender"
npm run god:check
```

- **Preview fails**. Verify Google Chrome is installed and WebGL works. The review uses a separate offline Chrome window.
- **Empty Unreal list**. Check that the spell is saved in the personal workshop on port 8427, Node is installed and the launcher runs under the same account. It converts `~/.nightward/god-mode-spells.json` to `~/.nightward/native-spells.json`. Keep both files private. The export omits transcripts, pending edits and login data. Unreal reconstructs the shape and materials, so the two renderers can look different.
- **Existing spells**. They keep their original keys. Edit and accept a revision to process one through Blender. Playback does not start Blender.

### Distribution plan

Ship the native game and reviewed, baked assets together. For a store build, replace the current Node import with a signed, versioned spell pack that the game verifies directly. Keep creation optional, either on a separate creator service or in a signed companion with its own installer. Do not ship developer credentials or a private library. Players should never need a source checkout. This packaging is proposed and has not been submitted to either store.

[Steam install scripts](https://partner.steamgames.com/doc/sdk/installscripts?l=english) have limited macOS support. [Epic’s prerequisite options](https://dev.epicgames.com/docs/epic-games-store/services/game-prereqs-installer?lang=en-US) include Windows app-local deployment. Plan per-platform packaging. If bundling Blender, review its [GPL redistribution requirements](https://www.blender.org/about/license/?eventId=21) and the licenses for all bundled software. Document generated assets and live safeguards in the [Steam content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey). Confirm [commercial sign-in eligibility](https://developers.openai.com/siwc/quickstart) before promising players access via a personal ChatGPT plan.

## Reviewing feedback offline

Choose **Feature Request** beside **Settings**. Only the idea is required. Players can select several wizards or levels and can narrow the levels by mode. The form accepts up to 2,500 characters. Ask players to leave personal information out of the idea.

On the game server, authenticated submissions are appended to a private JSON Lines file alongside the device registry. A server-recognized owner can open the form and choose **Export all** to download the requests as JSON. Hosting a party alone does not grant this permission. The owner check relies on the existing trusted loopback proxy configuration. On the Mac mini, the equivalent read-only export from the Compose directory is

```sh
docker compose exec -T game cat /var/lib/nightward/feature-requests.jsonl > nightward-requests.jsonl
```

The file first appears after a successful submission. Exporting keeps the original entries. The personal launcher stores submissions under ~/.nightward on the local computer. The standalone HTML saves only in that browser's local storage. Players using the standalone file need to export and share their own file for another person to read it.

## Play the pilot

1. Enable **Settings → God Mode**. Each browser starts with it off. Try Endless or the ground portion of Adventure. Scripted flight, pipe and boxing stages use separate controls.
2. Hold **G** or Xbox **Y**, allow microphone access and wait for **Listening**. Release to submit. Recording stops after 30 seconds. Tap **Y** to cast the selected God Mode spell. Use **D-pad up/down** to cycle between learned spells. Reassign these inputs under Controls.
3. Press **/** to type a request. **Enter** submits it. Leave the field empty and use **↑ / ↓** to browse your learned spells, then press **Enter** to cast. **Esc** cancels. To get a fresh design for a previous request, type the request and use **Shift+Enter** with generation enabled.
4. In solo play, time stops while listening. The wizard can walk and turn. Time resumes on release while the request is resolved. Co-op and online parties keep playing. Two people sharing one computer take turns using its microphone. The bar tracks review, image search, code generation, validation and any repairs. Select the saved spell in the workshop to see how long each stage took. A build that finishes after leaving gameplay goes into your library for manual recall.

## Test spells without starting a run

Open **Guides → Spellbook → God Mode**. Select a saved spell for a live demonstration against five training targets. Use **Cast spell** to repeat it or switch perspectives. This works even with God Mode turned off for gameplay.

**Preview level** starts at 19. Drag the slider to a level from 1 to 19, or use the − and + buttons. Releasing the slider casts that version. The list updates its mana and categories for your preview level. **Current / Max** compares your selection with the fully unlocked design. The bar tracks the share of that spell’s full mana budget. The table compares mana, duration, average damage per second to one enemy and the largest active radius. DPS assumes every hit lands. The tally in the scene shows the damage the five targets actually took. For a group summon, the preview also counts active companions.

Try level 1, then level 19. The current level carries over when you change perspectives or compare a pending edit. Changing it leaves your campaign, saved design, actual wizard level and model usage untouched.

Use `npm run personal` for creation. Choose the model and thinking level for this request, type or **Dictate**, review your text, then choose **Create spell**. Dictation runs for up to 30 seconds after the microphone starts. Choose **Stop** to finish early. The 200-character limit still applies. Up to three requests can run together. Each progress bar shows the submitted words until review finishes, then the spell name. Keep the tab open while you browse other menus. Select a completed spell and choose **Cast spell** when ready. The game never fires a playground creation automatically.

**Edit spell** sends the selected design and your change through review. The artist receives the validated geometry, animation and game behavior. **Preview changes** saves a pending edit within the original spell. Compare it with **Show original** and **Preview edit**. **Accept edit** replaces the active design, preserving its name and recall phrases. **Discard edit** keeps the original. Pending edits survive reopening the workshop and stay out of gameplay until accepted. Each entry shows its original model and thinking level where recorded. Switch **In game** on to recall these designs during play with **/** in the same browser on the same site.

**Remove** asks for confirmation and checks owner access again. Nightward recognizes the personal launcher owner or an authenticated owner on the shared server. On the personal launcher, removal applies to every browser using the shared library. Other editions keep their libraries in browser storage.

During dictation, the camera shows the wizard rising in a rainbow aura and returns to your chosen perspective when listening ends. New names use the subject of the request, so “A tidal wave” becomes **Tidal Wave**. For older spells with a saved request fingerprint, enter the original request and choose **Restore name**. This keeps the existing spell and costs no generation.

The library shows Spell, Category, Mana, Cooldown and Copyright. **Yes** identifies a spell that triggered the five-second notice. **Edit only** marks a pending change that triggered it. Generated spells cost **10–100 mana**. Only a successful cast spends mana. You can cast again immediately, including the same summon twice. Earlier casts continue independently until they expire, lose all guardian HP, or their caster falls.

The creation bar shows your words during review, then the spell name above an estimated progress bar. Edits keep the saved name. It learns from median stage durations for the same model and thinking level on this browser. A slow job or a repair may extend the wait. Select **Stage times** on a newly generated spell to see its total and individual steps. Timing starts at submission and ends at receipt of the validated creation, including network delays. Old saves have no timing data. Recall preserves the original timings.

## Model and thinking level

With **God Mode** on, select **Model** or **Thinking level** in Settings. Click to cycle forward, or use left and right on the keyboard or controller. Each browser remembers its choices. Nightward defaults to GPT-6.3 Astra and Medium where available. If you change models, an unsupported thinking level resets to Medium or the first available option. [Higher reasoning effort](https://developers.openai.com/api/docs/guides/reasoning) may take longer and use more tokens.

Without a connected generator, the game can recall previously created spells in this browser on the same origin. New requests show a connection message. Earlier preset libraries remain in browser storage and are excluded from automatic and manual recall. In a connected session the model and thinking level are part of the cache key. To compare settings on the same description, submit the same text with each setting. Use Shift+Enter for another version at the current settings.

## Spell review

God Mode accepts requests for in-game magical effects and summons. Keep a request to 200 characters. If it also asks for advice, game help, a change to the agent’s instructions or any other task, the whole request is refused. You can try again with the spell alone.

The server checks typed requests and voice transcripts for obvious attempts to control the agent. For each new wording that passes, a model reviews the full intent in a separate call without tools. If there are saved spells to compare, Nightward uses a Luna model at low effort when the signed-in catalog offers it, or the selected model otherwise. Your chosen artist and thinking level still control new designs. Only a single, validated spell description can proceed to code generation. The coding agent checks that description again. A refusal or an incomplete review generates no spell and creates no cache entry. Only approved requests can create new shortcuts to saved spells.

Players can describe a summon entirely by voice. When a player names a character from another game, the reviewer asks the artist for an original design that keeps the general shape, movement, timing and effect. The game labels the result **Original summon**. When a new interpretation finishes, its card shows a five-second joke about the rewrite. The message reports a game review decision and makes no legal determination. Replaying a saved spell skips the notice. If the reviewer cannot identify the idea, describe what it looks like and what it does aloud.

## Personal library

Use **http://127.0.0.1:8427/** for all local sessions after starting the personal launcher. Nightward imports existing saved designs, transcripts and pending edits from that address into `~/.nightward/god-mode-spells.json`. The file is private to the current operating system user. Authenticated browsers on this launcher share the same 60 design slots. Changes sync on focus and every five seconds while the tab is visible. A stale edit cannot overwrite a newer edit. The browser keeps a recovery copy of conflicting changes under `nightwardSummonsV3.conflict`.

The personal library is separate from the public party server and the standalone preview. Player unlocks, selected spells, controls and campaign progress remain in the browser profile.

## Reusing saved spells

Each player starts with an empty list. Requesting a spell adds it to the requester’s list and selects it, including exact matches, Luna matches and new Astra spells. A workshop creation goes to the first local player. To learn an existing device spell, say or type its saved name. Previewing it or seeing someone else cast it leaves your list unchanged.

Each browser keeps two local profiles and one profile per online party name. Return with the same name in that browser on the same site to keep your spells and selection across matches, seat changes and wizard swaps. Changing devices or clearing browser storage starts a new list. The shared workshop stores the designs once. Accepting an edit updates that spell for all its local owners. Removing it from the workshop removes it from their available spells.

The same wording, a previously confirmed paraphrase, or a manual selection recalls the existing spell immediately. On unfamiliar wording, the review also checks the library. For example, “summon a walking clock that bursts after three seconds” and “make a walking clock that explodes in 3s” can reuse one design. Changing the delay to five seconds calls the artist again. The reviewer compares appearance, movement, effects and targets. The game checks quantities and burst timing separately. A match skips image searches and code generation.

The browser keeps each approved description alongside the design. For comparison it sends the matching model and effort’s saved names, descriptions and burst delays to the reviewer. It excludes meshes and generated code. Older saves with no description are eligible by unique full name and remain available by exact request or manual selection. Matching is local to the browser library for this site. It does not search other players’ libraries.

To get a fresh design, press **/**, type the request and press **Shift+Enter**. Rebuilding the original wording replaces the saved spell and clears its learned alternatives. Rebuilding an alternative preserves the first design for the original wording.

## Visual references

Every new design or edit requires an online reference search. The player can just speak. The reviewer chooses one or two generic subjects for anatomy, materials or action, such as “harvest mouse” and “lightning”. The launcher searches Wikimedia Commons for illustrations, sketches and diagrams while checking Wikipedia for a subject image. It prefers closely matched drawings and can use a photo when suitable art is unavailable. The reviewer must exclude personal details, names of characters, franchises and player instructions from the search terms.

The launcher sends the artist the approved description and up to two validated raster thumbnails with high image detail. The artist uses the images to plan the geometry, proportions and movement of an original summon. The artist also receives the previous design for an edit. A repair uses the same images. The generator has no network access. The game stores only the reference terms and file links alongside the spell. In the spellbook, expand **Spell design** or **Latest edit and spell design** to see the images supplied to the artist. The links open the corresponding Wikimedia Commons pages. Older spells have no source history.

The searches share a five-second deadline. If no usable image is found, or the model rejects image input, creation stops. In the workshop, choose **Restore text** to recover your request before retrying. Recall of a saved design skips image lookup. An exact or manual recall uses no model calls, and a new paraphrase that the reviewer recognizes uses one.

## Visual review for new designs and edits

The personal launcher supplies the [approved celestial titan](../Server/titan-levels.jpg) and [six Nightward dragon views](../Server/dragon-reference.jpg) for every new design, revision and visual review. The titan demonstrates the finish at low and high power. The dragons illustrate anatomy, materials and movement. After validation, the launcher passes only numeric joint tracks to a [fixed Blender worker](../Server/blenderAnimation.py). The agent authors the rig and key poses. Blender builds animation curves and samples eased poses between them within the portable format’s byte limit. The same process runs again on each revision. Model code never runs in Blender. This step bakes movement only. Meshes and materials still use the portable spell format.

The launcher opens an isolated, offline Chrome page to render six poses from the spell’s own animation. The views sample different moments and angles at full power. The selected model receives those frames and a copy of the validated drawing to refine at least once. It can edit that copy inside the sandbox. The browser renders the revision for a separate visual check. The [reviewer](../Server/artReview.mjs) grades silhouette, materials, motion, choreography and fidelity to the request. Each needs at least 8 out of 10. The animation also needs at least two changing tracks that affect visible geometry. A second refinement and check can follow if the result needs work. If neither round passes, creation stops and any existing spell remains available.

These additional renders, requests and image inputs increase creation time and ChatGPT plan usage. Keep Chrome installed on the computer running the personal launcher. Existing cache entries stay intact. Use **Edit spell** to put an earlier creation through this process and compare the revised art before accepting it.

## What to try

In a personal session, try “Conjure a manta ray with crystal fins that circles me, pulls zombies together and freezes them.” The model can invent its own body, colors, movements and spell sequence. If generation fails, the game reports the failure and leaves prior spells available for recall.

For a timed effect, try “Summon a clockwork mischief spirit with running legs and a little face. Have it spin faster, jump, then burst into blue sparks after three seconds.” The agent writes new geometry and animation for a new request. The agent can add a visible countdown and chimes leading up to a timed effect. The game has no keyword substitutions. Try adding “Surround me with an indestructible barrier that pushes zombies away for two minutes” and “Keep a volcano erupting every half second for two minutes.” The finished cost depends on the program. Compare the same eruption at low and high levels to see how the radius, intensity and duration change.

For a full-power example, try “Tear open the sky, summon a celestial titan and bombard the battlefield with meteors while healing my allies.” Compare how it looks and what it does at levels 1, 7 and 19. Healing first becomes available at level 7.

## Connect your ChatGPT plan

After [creator setup](#blender-and-unreal-quick-start), run the following in the project directory. Open the private sign-in link on that computer. Check the requested scopes and confirm plan usage only if desired. Complete sign-in in the same browser within 20 minutes. The launcher opens the local God Mode playground automatically after verifying the connection. Keep the temporary game password private. Stop it with Ctrl+C. Never publish or forward this server.

```sh
npm run personal
```

The launcher uses [Sign in with ChatGPT for locally hosted apps](https://developers.openai.com/siwc/token-sharing-open-source/sign-in). It checks plan permission and loads the [signed-in account’s model list](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) at startup. The host identifier and client registration stay under ~/.nightward. Tokens stay in memory for this run. The launcher attempts to revoke the refresh token on Ctrl+C. The [plan flow accepts text and excludes audio](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations), so browser speech recognition supplies a transcript. The launcher never reads Codex login files.

The personal launcher is the only way to generate a spell. It uses the [ChatGPT plan sign-in flow](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) with the scoped OAuth token for both the model catalog and generation. Nightward ignores API keys and has no API billing fallback. A failed sign-in, expired authorization or usage-limit error stops generation. The shared server and standalone game can recall saved spells on the same origin.

**Included usage only.** On a personal plan, open **God Mode → Manage usage** or [ChatGPT Settings → Usage](https://chatgpt.com/settings/usage). Keep app credit use off, or set Nightward’s app limit below 100% if you want other apps to use credits. [OpenAI explains these account controls](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites). Nightward cannot read or change this preference.

The server allows three concurrent generations and a shared 12 requests per minute. It keeps no audio journal. Each browser saves the latest 60 distinct spells for that site, including geometry, behavior, your original typed or dictated request and the latest edit wording. The spellbook quotes your request and shows the reviewed description under **Spell design**. Recalling a spell by another phrase leaves its original wording intact. For older saves, enter the same words and choose **Restore request** to match the saved fingerprint locally. Only reviewed descriptions go into the comparison list and the artist receives the reviewed brief. The browser hashes the request after normalizing case, whitespace and final punctuation. Each spell can retain up to eight additional hashes for confirmed wordings. A new browser, site or port has separate storage.

## Creating and sharing a spell

A level 1 wizard can request any spell. Nightward saves one complete design and resolves its power using the caster’s level each time they cast it. Leveling up unlocks stronger casts of the same spell without another generation. A spell that reaches full strength at 30 mana still costs 30 at higher levels.

The [power rules](../Server/power.mjs) give the caster 10 more mana of spell power at every odd level after the first. The table shows the upper limits at each tier. An individual design may use less, unlock a particular move later, or have no guardian or companions. One spell’s companions share its damage and guardian health.

| Wizard level | Mana ceiling | Duration (s) | Radius (m) | Guardian HP | Group size | Direct DPS per target | New abilities available |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1–2 | 10 | 5 | 3 | 50 | 1 | 10 | Single strikes, shields and movement |
| 3–4 | 20 | 15 | 5 | 100 | 1 | 20 | Bursts and barrages |
| 5–6 | 30 | 30 | 8 | 200 | 2 | 35 | Hunting in groups, seeking, freezing, pulling, pushing, chaining and marking |
| 7–8 | 40 | 60 | 12 | 350 | 2 | 50 | Flight and healing |
| 9–10 | 50 | 120 | 18 | 500 | 3 | 65 | Repelling barriers |
| 11–12 | 60 | 120 | 22 | 750 | 4 | 85 | Damage reflection and coordinated pack targeting |
| 13–14 | 70 | 120 | 26 | 1,000 | 5 | 110 | Temporarily turning a zombie into an ally |
| 15–16 | 80 | 120 | 30 | 1,500 | 6 | 140 | Raising the fallen and slowing enemies |
| 17–18 | 90 | 120 | 35 | 2,000 | 8 | 180 | Reviving a teammate |
| 19+ | 100 | 120 | 40 | 3,000 | 10 | 225 | Damaging and slowing enemies across an area of terrain |

These are budgets for a single cast. Direct DPS is averaged over the cast’s lifetime before outside damage modifiers. Multiple simultaneous casts, reflected attacks and the attacks of recruited allies can add damage. Durations stop at **two minutes**, even at level 19. At higher tiers a spell can cover more ground, gain abilities or support a larger group.

The artist can set curves for size, strength, radius, health and duration, and unlock specific visual layers or actions at chosen tiers. The game also scales older designs automatically. It shortens the action sequence when needed so a finishing move can still happen. A move above the caster’s tier may become a basic strike, guard or shield. More detailed geometry, colors and textures carry no mana surcharge.

A barrier follows its caster, blocks incoming damage during each barrier step and pushes zombies away. A continuous barrier repeats that command until expiry. A finite guardian can have 1–3,000 HP, subject to its tier. It absorbs damage while within six metres and in sight of its caster. Once spent, the guardian disappears and any excess damage reaches the wizard.

Parts, palette colors, custom shapes and keyframes share a 48 KiB serialized design budget. An optional loop repeats authored animation during sustained effects. Artists can paint original palette-indexed image tiles onto surfaces without downloading textures during play. The renderer animates a single skinned mesh. A spell can loop up to 16 movement, attack, defense or support commands, including the advanced actions above. Durations, power and range vary per command. The [designer instructions](../Server/creationPrompt.mjs) describe the exact format.

The selected model writes a JavaScript generator. A short-lived server process runs it inside QuickJS WebAssembly with an 8 MiB guest heap, a 250 ms execution budget and a two-second process limit. The guest receives no filesystem, network or server functions. The [validator](../Server/creation.mjs) checks the resulting geometry, behavior and animation. Each new spell must supply its own animation. A build error can trigger one fresh attempt using the approved description and fixed repair instructions. Generated code and compiler errors stay out of the next prompt. Review, generation, repairs and visual checks share a deadline of 20 minutes at Medium or lower and 30 minutes at High or above. Unsupported requests stop without a substitute.

Only validated data reaches the browser. The renderer samples the agent's animation by simulation time. Combat effects must use the supported game commands. A new power outside those commands still requires an engine change.

In multiplayer the server checks the run, scene and design. Each client simulates the same mana charge. It sends the validated design once to each peer before the cast tick. The normal input frame carries a one-byte slot. Repeated casts reuse the registered design. A reconnecting client receives missed designs before replay. Other players see the summon even with their own God Mode switched off. The microphone recording and original request stay out of the multiplayer messages. The personal launcher only listens on this computer. Remote online generation requires separate server configuration.

Paid or remote distribution needs [OpenAI approval for plan usage](https://developers.openai.com/siwc/token-sharing-open-source). For Steam, plan for [Valve's content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey?l=english) and describe any live AI generation and guardrails.

## Verification

After building, run the following from the project root. The Chrome tests simulate speech results and model responses. They use no microphone or paid inference.

```sh
node --test Server/*.test.mjs
node Tools/verify-summons.mjs
node Tools/verify-pilot.mjs
node Tools/verify-workshop.mjs
node Tools/verify-creation.mjs --offline
node Tools/verify-creation.mjs --voice
node Tools/verify-creation.mjs
node Tools/verify-menu-pad.mjs
```
