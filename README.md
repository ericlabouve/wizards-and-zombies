# Nightward — Endless Vigil

Defend a ruined abbey, chase a necromancer through the clouds, or face the dragons of Mount Pyre. [Build and play](#build-and-play) solo, share a screen with a friend, or [host an online party](Docs/Online.md) for up to four players.

![Nightward’s main menu with Endless Survival, Adventure and Online Party](Docs/Start.jpg)

### God Mode at Vesper Abbey

<img src="Docs/God-Mode.jpg" width="100%" alt="Elara levitates inside a rainbow of light while listening for a spell">

Hold **Y** on Xbox or **G** on a keyboard to dictate a spell.

### Big Pappa arrives at Mount Pyre

<img src="Docs/Big-Pappa.gif" width="100%" alt="Zombies scatter as the caldera erupts and the final dragon takes flight">

The fifth dragon, **Big Daddy**, bursts through the summit after Big Mamma falls.

## Feature requests and God Mode

**Unreal players and spell creators** can follow the [Blender setup and Unreal casting check](Docs/GodMode.md#blender-and-unreal-quick-start). The current personal creator uses Blender for new animation and revisions. The packaged game plays accepted spells in solo mode.

Open **Feature Request** beside **Settings** to submit an idea. For voice summons, enable **Settings → God Mode** and hold **G** or Xbox **Y** during ground combat. Tap **Y** to cast and use **D-pad up/down** to cycle through your learned God Mode spells. Press **/** to type a summon or browse your saved spells. Run `npm run personal` and sign in with ChatGPT for new agent-authored designs. No OpenAI API key is used. God Mode defaults to GPT-6.3 Astra with Medium thinking. Offline play supports recall of saved designs. See the [pilot guide](Docs/GodMode.md) for offline export, the personal ChatGPT launcher, and multiplayer behavior.

## Online play

Open the hosted game in Chrome and select **Online party** for one shared match with up to four computers, each with its own view. Two independent solo or couch co-op games can run alongside that party. See [Online parties](Docs/Online.md) for joining, hosting, and verification.

## Build and play

Install Git and Node.js 22 with npm. From a terminal, run

```sh
git clone https://github.com/ericlabouve/wizards-and-zombies.git
cd wizards-and-zombies
npm ci
npm start
```

If a coding agent already has the repository open, run just `npm ci` and `npm start` at the repository root. Keep optional and development dependencies enabled. The initial download includes a compiler.

`npm start` builds the game and opens **Play Nightward.html** in Chrome on macOS or the default browser on other desktops. To build without launching, run `npm run build`. If a graphical desktop is unavailable, copy the resulting HTML file to a computer with Chrome and open it there. The WebGL game runs offline without a server or Unreal Engine.

## Getting started

The game, art, audio synthesis and fonts are bundled in that file. Choose **Adventure** to travel from Starling Meadow to the Drowned Reliquary alone or with a second local player. Choose **Endless survival** for one or two local players and optional CPU allies. Open **Settings → View** from the main menu or pause screen to switch between first and third person. Chrome remembers the choice.

For the fourth arena choose **Endless Survival → Astra's World**. Follow the shell path toward the eclipse. Jump the tide or stand on a brass dial to turn it against the dead. After the whale passes, open **Pause → Pearl voices** for clues to a hidden flight route. [See the expedition in play](Docs/Orrery/Play/README.md) if you want to preview the later shores and bosses.

Changing the arena or wizard updates the backdrop and the illustrated half-elf portrait. Elara carries a spiral of starlight, Orren a fiery phoenix, Ivara a living green aura and Sable a silver lunar veil. [View the selection screen](Docs/Selection.jpg).

On the wizard selection screen, set **Players · 2**. Both players start without a wizard. Move along the shared row using the D-pad or left stick and press **A** on each controller to confirm a different wizard. Their joint portrait appears when both have chosen. Each of the six pairs has its own jointly posed painting. [See Elara and Sable in character selection](Docs/Local-Party.jpg). In Survival, turn **CPU allies** on to fill the party to four or off to play with just the humans. With two players, first person splits the screen left and right and lets each wizard explore freely. Third person starts high overhead. Small movements leave the camera still. It rises smoothly when the wizards are more than nine metres apart. In Endless Survival, both players can explore the entire unlocked arena independently, even in opposite corners. Switching views preserves their positions. In Adventure the shared view keeps living wizards within 18 metres of each other. When one falls, the survivor can roam the entire unlocked map. The camera follows the survivor and a distant partner returns nearby on a wave or encounter clear. Individual undead can wander, react to spell hits, and approach different wizards from different directions. With two humans, each CPU escorts a different player. Both support the survivor if a player falls. Allies evade dragon breath and nearby attackers while casting. Approach a fallen ally to shorten the revival time. In co-op, a surviving wizard can approach and interact to revive their partner. The run ends when both human wizards fall. Each map records the highest wave reached in this browser.

In Chrome, the [Endless arena guide](Docs/Arenas.md) covers Mount Pyre’s five-way Caldera, the two mirror shortcuts at Vesper Abbey, the hidden boss in Briar Hollow and [the tides and six guardians of Astra's World](Docs/Arenas.md#astras-world).

In **Endless survival**, unlock a gate with shards to find a friendly centaur. Brine waits in the Indigo Loom in Astra's World. Jump over a star tide from the saddle to double Brine’s stampede damage for eight seconds. The Rowan Guide waits in the other three arenas. Approach and press **F** or **X** on the Xbox controller to mount. Move normally for a 9 m/s canter and keep casting from the saddle. Stampede triggers automatically at 4 m/s or faster. Run through a crowd to knock zombies aside and deal up to 48 base damage per zombie per pass. Brutes move a shorter distance. Standing still does no damage. Use the same button in open space to dismount. The guide stays where you leave him. [See Elara riding in the forest](Docs/Centaur.jpg). For exact locations, open the spoiler in the [arena guide](Docs/Arenas.md).

## Adventure

In Chrome, use **Adventure → Choose starting level** to start at any of the four levels. The selected level sets both wizards’ starting level, full health and mana, primary attack strength and level spells. Level 1 starts with the three starter spells. Later starts also keep each wizard’s chest discoveries. Advancing directly from one level to the next carries your earned stats forward. Your best saved XP remains separate.

You start in the sheltered grass of Starling Meadow, alone or with your local co-op partner. The three signs show your active controls. Leave camp to find the first walkers. Clearing each of the first three encounters awards enough shards for the next seal. Spend them to open Bellflower Hollow, Kingfisher Brook and Lantern Rise. At the ruined arch, interact to descend into the Flooded Vestibule. Your health, spells, XP and remaining shards carry through.

Follow the gold marker through the Drowned Reliquary to find Aster, the friend who once entrusted you with his lantern. In shared third person the vault ceiling disappears during gameplay, then returns for story scenes. Clearing a chamber lets you interact with the next seal and recover up to 35 health. Bone hounds move quickly. Armored sentinels hit harder and take longer to bring down. The mystery chest, altar and spell progression also work during the expedition.

At the Pale Tribunal, approach Aster and interact to speak. The conversation uses four in-engine shots. Continue at your own pace or skip directly to the duel. Watch the direction of his soul lance, the radius of his grave ring and the green summons. A silver shimmer warns that his mirror ward is forming. During the ward, offensive spells that reach him fly back toward their caster’s position. Move aside or absorb the impact with a shield. Healing and defensive casts still work during his mirror ward.

His first defeat starts a three-shot cutscene. Aster collapses, drinks a luminous potion, then rises at twice his original height. His new health bar holds 1,380 HP, his lance and ring hit 30% harder, and he can summon a second creature. After his second defeat, Aster casts a portal, runs through it and escapes. Each wizard casts a portal and follows him to Storm Peak. [View the duel](Docs/Adventure.jpg) or [see the escape](Docs/Escape.jpg).

### Level 2 · Stormflight

Close the 530 m gap to Aster before the **2:30** countdown expires. Your unicorn accelerates automatically. In co-op, the game averages both riders’ speeds. Steer toward Aster until you see **Target locked** and hold your basic cast. Hits slow him and the HUD shows how fast you’re closing the gap. Freeze and vortex spells slow him the most. Bank into bends and avoid the rails. Charge a drift by steering into a bend and release it after the meter passes the first mark for a burst of speed. Fly above or below poison clouds. Red rings mark where lightning or dragon fire will land.

| Flight action | Keyboard | Xbox |
|---|---|---|
| Steer, climb and dive | A/D, W/S | Left stick |
| Drift | Space | LT |
| Basic spell | Click or F | RT |
| Defensive spell | Q on Laptop, right click with mouse | LB |
| Cycle learned special spells | Tab or T, Q/E with mouse | D-pad left/right |
| Cast equipped spell | E on Laptop, both mouse buttons with mouse | RB |
| Skip a flight scene | Enter | Y |
| Pause | P or Esc | Menu |

At **0 m** the countdown stops and attacks begin dealing damage. Keep the target locked while dodging. Defeat Aster (2,760 HP), then defeat his flying dragon Vyr to win. Co-op riders share their forward progress and steer independently. The two players share a chase camera in third person and get their own split-screen views in first person. If a rider falls, the remaining rider can bring them back by reaching the next fight. Losing the trail or falling as a team lets you retry from the summit.

### Level 3 · The Last Draw (Chrome)

Aster challenges you to three contests. Use **RT** on Xbox, or **F** or left click on the laptop. Enter or Y skips a cinematic. A missed contest repeats by itself, keeping earlier wins.

1. **Hold and release.** Both players hold the trigger. Watch Aster’s flame. Release within 850 milliseconds after it goes out. Each wizard earns one to three tokens. An early release loses the round. Longer draws increase that wizard’s shot spread in the duel.
2. **Rapid taps.** Tap once to ready up. The clock starts when everyone is ready. Beat Aster’s 60 taps in ten seconds by pressing and releasing the trigger repeatedly. Holding counts only once.
3. **Smoke tunnel.** Tap to begin. Steer left or right with the stick or A/D to stay inside Aster’s twisting tunnel for a total of at least 16 of the 18 seconds. Watch the bends approaching. They get faster near the end. A chime and a brief vibration on supported controllers mark each second inside.

For the last two contests, the top player wins all three tokens if they beat Aster. A tie between players awards three tokens to each. Both players advance together.

**Pipe duel.** Press the trigger or left mouse button when ready. Move with WASD or the left stick and aim with the mouse or right stick. Hold to charge your pipe, then release to blow smoke toward your aiming dot. Lead moving targets. At two seconds your shot reaches full strength, movement is slower and incoming damage doubles. Release before incoming smoke hits. Hold **RB** or **E** as you release to spend a token on a smoke spell. Crown of Comets fires three converging puffs, Bloom of Glass fans out and the Hollow Sun launches a large smoke orb. **LB** or right click raises a ward for one token between draws.

Aster summons a brute every third volley. Dodge its red circle or fire at it when it gets close. After Aster’s first defeat he splits into three. They circle the arena and fire in quick succession. Each shadow can summon a zombie every other cast, up to one at a time. Defeat Aster and both shadows. If everyone falls, press the trigger to retry the current fight with that phase’s starting tokens.

**Lefty & Righty.** Once the gloves come off, magic stops. Tap **LT** for a left punch and **RT** for a right punch. On a laptop use **F** and **J** or the left and right mouse buttons. Race Aster to 300 punches. Your first punch starts the fight. Each trigger pull counts once, and teammates combine their hits. Aster lands one punch every 0.42 seconds. If he gets to 300 first, punch again to retry just this round. A knockout unlocks Beyond the Veil.

### Level 4 · Beyond the Veil (Chrome)

Follow Aster as the smoke clears. Walk through all three echoes in the courtyard to finish this short epilogue. Both players use a shared arena camera for the contest, duel and epilogue. Your view setting stays in effect for exploration and flight.

Dialogue and captions play together in the browser campaign. Five offline voices were rendered with [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). The generation script is in `Tools/compose-story-voices.mjs`.

Clearing a level saves it locally. Return to **Adventure** and choose any level with any wizard or pair. A checkpoint records completed levels, not a position during the race. **Main menu → Settings → Reset Adventure** asks for confirmation before clearing campaign progress, wizard XP and spell unlocks. It preserves Endless records and controls. Chrome and Unreal keep separate saves.

## Controls

Open **Settings → Controls** from the main menu or pause screen. Choose **Laptop**, **Laptop with mouse** or **XBox** to see the physical input layout. On Laptop, press **Tab** to cycle through every learned spell, including your basic and defensive spells. Click the trackpad to cast the selection, or hold to repeat as mana and cooldown allow. T cycles backward and B opens the spellbook. Slide one finger on the trackpad to aim in first or third person. Secondary click focuses your aim. With **Laptop with mouse**, move the mouse to aim. Scroll forward once to focus and backward to return to normal aim. In Endless, **Settings → Endless auto aim** controls whether focus locks onto an enemy. **Default** enables it only for two local players sharing the overhead view. **Always on** enables it in every view, and **Always off** keeps focus manual. The choice is saved on this device. Adventure keeps third-person controller lock. When lock is enabled, hold **LT** to select a nearby enemy. Point the right stick toward your preferred target before pulling LT. Each player's colored ring follows their target as they move. If it dies, goes out of range or passes behind a wall, the wizard seeks another target. Release LT to aim freely. XBox covers both the 360 and One controllers. Its center buttons are Back/Start on 360 and View/Menu on One. Existing controller settings migrate to the shared layout.

In the browser edition, select a bound action and press its new input. Assigning an occupied input swaps the two actions. The HUD follows the new binding and each preset remembers its changes. Escape cancels the assignment, and resetting restores the current preset. [View the laptop layout](Docs/Controls.jpg).

| Action | Keyboard and mouse | Xbox controller |
| --- | --- | --- |
| Move and sprint | WASD, hold Shift | Left stick, hold left-stick click |
| Look and focus aim | Move mouse, scroll forward to focus and backward to unfocus | Right stick, hold LT to focus or lock on when enabled |
| Basic spell | Left click, hold to repeat | Hold RT |
| Defensive spell | Right click | LB |
| Equipped special spell | Click left and right together | RB |
| Previous or next equipped spell | Q or E | D-pad left or right |
| Cast a particular spell | 1 through 9, then 0 | Equip it, then RB |
| Jump | Space | A |
| Interact, mount or dismount | F | X |
| Spellbook | Tab | Guides → Spellbook |
| God Mode | Hold G to dictate, / to type or recall | Hold Y to dictate, tap Y to cast, D-pad up/down to select |
| Pause | Esc or P | Menu |

Entering or resuming play captures the pointer for continuous turning. Press Esc to pause and release it. A paired controller becomes active when you press a button. In menus, move horizontally or vertically with the D-pad or left stick and press A to select. During gameplay, A jumps. In the browser edition, M toggles all sound, N changes music volume, and V toggles the frame-rate counter. The Controls menu also has music and mute buttons.

## Music and sound

Vesper Abbey has *Bells at First Light*, a 132 BPM fiddle reel with answering chapel bells. Mount Pyre swings to *The Bellows Hop*, a 146 BPM cittern dance with a hammer backbeat. *Foxfire Jig* sets the Cursed Elvin Forest to pennywhistle and harp in 6/8 at 110 dotted beats per minute. The Drowned Reliquary has *The Lantern Thief*, a 147 BPM reed-pipe waltz with a minor-key refrain. These four tunes each move through three eight-bar sections. The rhythm section plays softly while exploring and rises with enemy pressure. Spell releases briefly lower the score. The opening and selection screens play *Wayfarer*. [Hear the four realm themes](Docs/Realm%20Dances.wav).

Astra's World has its own 48-bar score in 6/8, *The Sea Above Us*. Listen for three falling notes on the beach. Beneath the water, the melody turns upward. The arrangement changes again inside the machine and out on the salt moon.

Stormflight opens with *Run the Thunderhead*, a 178 BPM chase for fiddle, strings and breakbeats. Catching Aster brings in *Crown of Lightning* at 188 BPM through the dragon fight.

In Starling Meadow, *Over the Starling Stile* pairs a wood-flute melody with plucked lute, cittern and a light drum. Grass brushes underfoot and birds answer from opposite hedges. Descending through the ruined arch crossfades into the dungeon score.

Listen for stone, iron or leaf litter underfoot. In the browser edition, nearby undead groans pan toward the enemy. Gates, chest rewards, hits and revivals each have a sound. Choose **Settings → Music** for Full, Soft or Off. In the native project, N changes the music level and K toggles all sound. Native controller shortcuts are shown in the selection and pause menus.

Run `node Tools/compose-score.mjs` to regenerate the original menu and arena scores. The offline HTML includes the score and sound effects.

## First-person hands

First-person view uses **Modeled** hands by default. In **Settings**, select **First-person hands** to switch between **Modeled** and **Illustrated**. The camera perspective has its own setting. Both choices are available during a run from the pause menu, and the game remembers your preference. Each wizard has a different wand and focus in both styles. The hands settle during quiet exploration and rise when you aim, cast or approach danger. In Unreal, J or a left-stick click changes the hand style from character selection or pause. [See each wizard’s illustrated equipment](Docs/Illustrated%20Equipment.jpg), [compare the two grips](Docs/Hand%20Comparison.jpg) or [watch Ivara aim and cast](Docs/Hand%20Motion.webm).

## Casting

Switch spells to see the name, effect and category for 3.9 seconds. The lower-left status panel shows your shard balance beside XP. [View the in-game HUD](Docs/Spell-HUD.jpg).

Hold the primary cast for repeated shots. Tap the defensive or special cast once and keep aiming while the wizard gathers the spell. The glow travels from the offhand relic to the wand. Damage or protection begins as the wand releases. Quick attacks use a short wrist flick. Wards lift both hands, repulsion spells sweep outward, and storms and meteors use an overhead motion. First-person sleeves stay anchored as the hands turn.

## Progression

- Every new Endless Survival run and retry starts each player at level 1 with 0 XP and three starter spells. Adventure saves each wizard’s XP and spellbook separately on this device. Levels **2, 4, 6 and 8** each teach another spell. Leveling continues past level 9. Later even levels refill health and mana, and the three rare spells remain exclusive to the chest.
- The first level costs 200 XP, or ten common zombie kills. Each following level costs 50% more before rounding to whole XP. Common zombies give 20 XP, fast zombies 30, brutes 40 and the Cursed Ent 4,000. Each human player earns the full reward. Between waves, health is restored and fallen teammates return. Wave completion gives no XP or shards.
- The five main boss victories in each Endless arena give 250, 500, 1,000, 2,000 and 4,000 XP in order. After each victory, wizards still below the corresponding milestone receive enough extra XP to reach level **6, 10, 13, 17 or 19**. Big Mamma’s defeat guarantees at least level 17 for the final dragon fight. Players already above the milestone still receive the base reward.
- Start with 100 health and 100 casting mana. At every odd level starting at **3**, both maxima grow by 20% and primary damage increases by half its original value. At levels **3, 5, 7, 9 and 11**, a primary cast deals 1.5×, 2×, 2.5×, 3× and 3.5× base damage respectively, before any chest or relic bonus. Healing and other spells keep their original strength. Every level refills both. Living players recover 2 health and 5 mana per second during play.
- A basic spell costs 3 mana, the other two starter spells cost 10, learned level spells cost 15, and chest spells cost 22.
- In Survival, monsters drop one blue orb for every shard they drop. Inside the Adventure dungeon, zombies, bone hounds and armored sentinels each have a 50% chance to drop one orb, regardless of their shard reward. Walk over an orb to restore 1 casting mana. Each player has their own pickups. Orbs stay on the ground at full mana and expire three minutes after dropping.
- **Teal shards** are the currency for gates and the mystery chest. Opening a gate leaves XP intact. Astra's World has six additional areas. The other arenas have five each. Unlocking the two areas beside a connecting gate creates a shortcut. The cyan lines on the radar show sealed passages.
- In Astra's World, an ivory key pays for your next **400-shard chest draw**. Each draw teaches a different chest-exclusive spell until the wizard has all three. Later draws increase spell damage by 15 percentage points.
- The ward altar restores the team and gives them shields. The ancient relic increases spell damage by 50 percentage points. Both rewards can be claimed once per run.
- Finishing a wave gives nine seconds to regroup and restores the team. Brutes appear from wave three and runners from wave ten. Zombies walk at 1.0 m/s in waves 1–3, then move at 1.7, 2.65 and 3.75 m/s in the next three-wave groups. From wave 13 onward the fastest pursuit stays at 5.0 m/s. Heavy brutes move at 90% of those speeds. In co-op, if either human survives the wave, the fallen partner returns at full health. A player who falls during the break returns when the next wave begins. Adventure also revives fallen partners on encounter clears.

Open **Guides → Shard guide** from the main menu or pause screen to see pickup amounts and each arena’s gate prices. In the main menu, open **Guides → Spellbook** to try every spell, including unlearned spells. Select a wizard, then click a spell or press **A**. The preview starts in third person. Click the view button or press **X** on Xbox to switch to first person. The five zombies take normal first-wave damage and fall when defeated. The tally counts distinct targets. They reset automatically, or use **Replay** to restore them and repeat the cast immediately. Previews use the selected hand style and leave game settings and progression unchanged. The caption explains the selected spell’s category. The in-round book keeps the quick-reference layout and includes a category key. Face a zombie entrance and hold click or Interact (Xbox X) for 3.5 seconds to weave a glowing wall. You can cast at zombies before they climb over its sill.

The 250-shard door in Vesper Abbey, Mount Pyre and the Cursed Elvin Forest leads to an undead dragon that wakes three seconds after its room opens. After roaring, every guardian can walk out of its lair to pursue players through open gates. It escapes the first two defeats with a shower of shards, then returns in another room on the following wave. Each return raises its health and attack damage by 50%. On the third defeat, Big Mamma bursts through the summit of Mount Pyre or descends from the sky in the other arenas. Defeating her summons Big Daddy, who is 50% larger and stronger. Zombies flee his arrival and avoid his lair until he falls. [See the dragon encounter guide](Docs/Dragons.md).

In Astra's World, the 75-shard Crown of Noon opens the first of [six guardian encounters](Docs/Arenas.md#astras-world). Defeating the Last Hour once raises the court from the dead. Defeat him again to restore the planet. [See the sculptures in both forms](Docs/Orrery/Blender/README.md). The home screen tracks your best wave, furthest boss and best single-run boss count across all four arenas.

Read the [arena guide](Docs/Arenas.md) for routes, the [field guide](Docs/Magic.md) for all four spellbooks, and the [Xbox guide](Docs/Xbox.md) for pairing and console testing.

## Laptop playtest

The earlier build with illustrated hands averaged 60.0 FPS in Chrome with Ivara casting in first person on the Apple M1 Pro at a 1440 × 900 viewport. Each of the three survival arenas and the Adventure dungeon ran for 22 seconds with 44 enemies active after entry. The 95th-percentile frame took 16.7–16.8 ms.

Before the Mount Pyre update, in Chrome on an Apple M1 Pro at **1440 × 900**, mounted combat averaged **60.0 FPS on all three Endless maps**. Each 24-second sample included 44 active enemies, sustained casting and side-to-side movement, with first-person tested at Cinderfall. The 99th-percentile frame took 16.8 ms on each map. These samples ran at full internal resolution. Longer 40-second on-foot samples averaged 59.9–60.0 FPS with occasional frames as long as 66.7 ms.

The separate dragon tests included a fire attack and 44 active zombies. They averaged 59.7–60.1 FPS over 8.5 seconds per map. The empowered Aster duel sustained 60.0 FPS over 12.5 seconds with 44 foes. These fixtures keep the opponents alive to maintain the load.

In a fresh-profile test at Vesper Abbey, simulated Xbox inputs earned the West Crypt gate price through combat, found the guide, then rode back into the starting area and dismounted. A C++ soak ran one simulated hour of mounted combat per arena with an invulnerable lead. Waves reached 16 at the Abbey, 31 at Cinderfall and 29 in the forest. AddressSanitizer and UndefinedBehaviorSanitizer reported no errors.

To repeat the mounted Chrome measurement after a rebuild, run `node Tools/prepare-benchmark.mjs` and `node Tools/benchmark-pacing.mjs --mounted --seconds=24`.

Simulated Xbox inputs exercised menu navigation, both sticks, all three cast buttons, jump, view switching, spellbook access and disconnect pause. The C++ suite tested 300 wave and enemy-type combinations, cast and damage timing, haste, all 40 spells on each map, and all 60 gate purchases across the four wizards.

[Watch 16 seconds of casting in both perspectives](Docs/Casting.webm).

To test Stormflight, run `node Tools/verify-sky.mjs` for the simulation, then `node Tools/prepare-benchmark.mjs` followed by `node Tools/verify-cave.mjs`, `node Tools/verify-stormflight.mjs` and `node Tools/flight-endurance.mjs` for Chrome. The endurance run uses two simulated controllers and flies the whole course. `Tools/verify-stormflight.cpp` exercises the native flight simulation.

## Unreal Engine project

For the current native Mac game, use [Astra/Astral.uproject](Astra/README.md). Launch the newest local package with `Astra/Play.command`. The Endless picker includes Astra’s World, Vesper Abbey, Mount Pyre and Cursed Elvin Forest. The four Adventure chapters also run in Unreal. The [private native relay](Astra/Relay/README.md) supports parties in both modes.

### Earlier Unreal prototype

Open **Nightward.uproject** with Unreal Engine 5.7 and a compatible C++ toolchain. Build the NightwardEditor target when prompted. The editor generates materials and texture assets under Content/NightwardMaterials on first startup. Use **Play → Standalone Game** to start. The engine entry map loads the native game mode, which constructs the chosen arena. Choose a game mode on the title screen, then select a wizard before starting a run. The title and pause menus both offer **Guides** and **Settings**.

The Unreal C++ project and the offline WebGL edition execute the same C++ combat, collision, navigation and progression simulation. They have separate renderers and front ends. The standalone browser build was played on this Mac. Native Unreal compilation, packaging and console play require an engine installation and platform access.

## Rebuild the standalone version

Run `npm ci` once and `npm run build` after source changes. npm selects a Zig package for macOS or Linux on ARM64 and x64, or Windows on x64. The build uses Homebrew LLVM when available on Apple Silicon. If the matching compiler package is unavailable, install LLVM with WebAssembly support and LLD. Put `clang++` and `wasm-ld` on PATH or set `WASM_CXX` and `WASM_LD` to the respective executable paths.

The build regenerates the C++ data headers, compiles the shared simulation to WebAssembly and bundles the playable HTML in the project root. The generated HTML is excluded from Git.

## Art

Original artwork supplies the title, selection-menu layers, distant landscapes, dragon hides, wing membranes and optional illustrated grips. The four wizards and common undead have sculpted bodies and equipment. The modeled first-person view uses continuous posed hand meshes, separate nail beds and solid wands and relics. Skin, cloth and metal each respond differently to the light as a hand turns. The mystery chest uses a reduced-resolution version of Rico Cilliers’ CC0 model. [Poly Haven treasure chest](https://polyhaven.com/a/treasure_chest)
