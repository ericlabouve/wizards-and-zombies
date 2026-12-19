# Nightward menu port checklist

This inventory follows the browser routes and their selectable items. Checked rows have a working native counterpart. Unchecked rows describe outstanding work or an intentional difference to review. Opening the included browser edition counts as a handoff, not a native port. Keep those choices available until their destinations run natively.

## Start and local setup

- [x] Title screen with Endless Survival, Adventure, Online Party, Guides, Settings and Feature Request. The browser shows Online Party only on a hosted build. Unreal connects to the native relay.
- [x] Best wave, furthest boss reached and most bosses defeated.
- [x] Show the active control preset, best wave and named furthest boss with crossing number for the native arena.
- [ ] Add records for the remaining arenas as each comes to Unreal. Keep local records separate until save migration has been tested.
- [x] Choose Elara, Orren, Ivara or Sable, with no pick confirmed at entry. Show the chosen portrait. Offer Back and Enter the fray. The native setup checks for a wizard on launch.
- [x] Endless Survival → Astra's World with CPU allies on or off. Native setup also offers View.
- [ ] Bring Vesper Abbey, Mount Pyre and Cursed Elvin Forest into the same native ground picker, with descriptions. They currently open through Other grounds.
- [ ] Local players 1 or 2, second seat selectors, independent cursors, duplicate wizard handling, shared artwork, Keyboard + Xbox or Two Xbox controllers, readiness before launch. Include split first person and shared overhead third person. Hide CPU fill in Adventure.
- [ ] Adventure → levels 1 The Drowned Reliquary, 2 Stormflight, 3 The Last Draw, 4 Beyond the Veil. The picker and wizard handoff exist. Add native play, completed markers, description, starting level, HP, mana, attack multiplier and Begin level.

## Settings and input

- [x] First person or Third person. Focus lock / Auto aim cycles Default, Always on, Always off. Default is for shared overhead only, so single-seat native play uses manual aim by default. Use Always on for lock while focusing in first or third person.
- [x] Settings → Controls both at home and in a run. Choose Laptop + Trackpad, Keyboard + Mouse or Xbox Controller. Click highlighted inputs or actions. LB and RB switch tabs. Back returns to the originating menu.
- [x] Xbox movement, look, sprint, jump, focus, basic attack, shield, special, previous and next special, interact and pause. LT focuses, RT attacks, LB shields, RB casts, and D-pad left and right cycle specials. Native View expands the map and clicking the right stick changes view.
- [x] Native extras include horizontal and vertical stick inversion, independent mouse and right-stick speed sliders, volume slider, graphics, reduced flashes and reduced camera motion.
- [x] Bind from the action list or diagram, choose an alternate input, cancel, swap conflicts, reset a device and persist independent layouts for the three presets. Stick axes, menu actions, Escape, Xbox B and the scroll gesture are fixed.
- [ ] Add named player layouts on shared machines and independent Player 2 tabs once local multiplayer is available.
- [x] Separate laptop and mouse presets. Laptop uses trackpad cast and focus, Q and E for defense and special, T and R for cycling. Mouse uses left, right, both, wheel, Q and E.
- [ ] Review direct slots 1–0, Tab book, frame-rate, music and mute shortcuts against native map, view and graphics keys.
- [ ] First-person hands → Modeled or Illustrated. Native has modeled hands only.
- [x] Music → Off, Soft or Full, plus Sound on or off. Keep independent music and master settings. Verify changes during pause.
- [ ] Online first-person Movement preview on or off. Check local movement prediction before enabling.
- [ ] Offline title only → Reset Adventure → Cancel or confirm. Preserve endless records and controls. Clear chapter progress, wizard XP and unlocked spells only after native Adventure saves exist.

## Guides and God Mode

- [x] Guides → Spellbook or Shard guide, with Back. Spellbook has four schools, ten selectable spells each, description, category, mana, cooldown and first or third person preview. Reselect a spell to replay. Practice includes damageable targets.
- [x] Dedicated Replay button, target hits and kills, damage totals, restored status, remaining seeds and active summons. In the pause spellbook add learned markers and source labels for Starter, Level 2/4/6/8 and Chest only. Native can already equip a learned special without leaving play.
- [x] Native Astra's World shard guide shows common and brute drops, unlock prices from the simulation, chest cost, ivory key and mana pickups.
- [ ] Add browser map tabs for Vesper Abbey, Mount Pyre, Cursed Elvin Forest and Astra's World. Cover rewards, expiry, mounts, altars, relics and optional objectives for each ground. Use native prices when the versions differ.
- [x] Settings → God Mode on or off for saved spells in solo play. Use D-pad up and down or Page Up and Page Down to cycle, and tap Y or H to cast. The [local converter](Art/local-spells.mjs) resolves the accepted library by level at launch.
- [ ] While enabled show mana caps 10 through 90 by tens or Auto by level, model and model-specific thinking choices, plan status and Manage usage. Read available choices from the signed-in launcher.
- [ ] Spellbook → God Mode → In game toggle, text request, Dictate or Stop, Model, Thinking, Create spell, three concurrent jobs, progress, Retry, result selection and return to Spellbook. Show saved spells with category, cost, cooldown, warning, generation details and effects. Add preview level 1–19, power, mana, duration, DPS and radius.
- [ ] Workshop edits → Edit spell, Cancel edit, Preview changes, Show original or Preview edit, Accept edit or Discard edit. Support Restore name or Restore request where available. Keep Remove and Confirm removal admin-only.
- [ ] Add live creation, microphone hold, typed recall, multiplayer casting and per-player loadouts. The browser uses G for God Mode and / for text.

## Online party

- [x] Native private party setup supports name, size 2–4, wizard, My controls, Settings, Join party and Back. Changing settings must preserve the draft. Joining uses a different service from the browser.
- [ ] Gather party → name, Save name or Update, four named seats with host and self markers, Leave party, host Lock party once everyone has saved a name. Preserve host identity and seats through reconnects.
- [ ] Mode screen → hosted Endless Survival or Adventure, Settings, Party room for host, Manage party, Leave party. Manage party → Kick → Cancel or Kick player. Show roster and waiting state to guests.
- [ ] Selection → identify claimed wizards, host-only map or chapter selection, My controls, Settings, Back or Leave party, Ready or Unready, Force start or Begin level / Enter the fray. Show roster readiness, download state and errors. Current native relay auto-starts after the chosen number join.
- [ ] Route completed games to the party's mode screen, retaining participants. Include failure recovery, unavailable service, Back and Main menu.

## Pause, transitions and results

- [x] Local Vigil paused → location, wave, slain, XP, Resume, Guides, Settings, Main menu with confirmation. Verify Esc, P and Xbox Menu from the field. Guides and Settings must return to the same game. Solo combat freezes.
- [x] Party menu → Resume, Settings → Controls and Leave party with a warning. Combat continues online. Native also provides Guides.
- [x] My controls shortcut and live party health, level and shard counts in the party pause menu.
- [ ] Add host-only End game for party. Separate ending a match from disbanding the group.
- [x] Astra's World pause chart and end-of-run chart with landmarks, team positions, collected pearls and final path. Native pearl clues and memories currently live under paused Guides.
- [x] Local defeat → Try again, Change wizard, Main menu. Victory → Play again or Main menu.
- [ ] Adventure pause includes location, chapter objective, Resume, Settings, Restart level and Main menu. Story and pursuit include Continue, Skip scene and checkpoint state. Flight loss offers Retry level 2 and Main menu. Show local save status at chapter transitions.

## Feature Request

- [x] Enter an idea, optionally tag a mode, wizard and ground, save locally or go back.
- [ ] Match 2,500 characters, multi-select wizards and levels, filtered options by mode, all four Adventure chapters, Close, Save locally or hosted Submit, Export all for local and owner sessions, and submission feedback. Normalize the browser form's older Drowned Orrery label to Astra's World.

## Verification and sources

Run `python3 Astra/verify.py navigation settings controls0 controls1 controls2 join pause pause_settings fieldbook` after packaging. Check the focus modes in both camera views with a physical controller. Verify online menu returns with a partially filled party draft and confirm party play continues during menu use.

The browser audit covers [menu routes](../Web/game.js), [controls](../Web/controls.js), [device diagrams](../Web/controlsView.js), [spells](../Web/spellbook.js), [workshop](../Web/workshop.js), [God Mode](../Web/godMode.js), [chart](../Web/orreryChart.js), [feature form](../Web/featureRequest.js) and [options](../Server/requests.mjs). Compare against [native navigation](Source/Astral/FrontEnd.inl), [panels](Source/Astral/MenuArt.inl), [pause](Source/Astral/PlayMenu.inl), [diagrams](Source/Astral/ControlGuide.inl) and [input](Source/Astral/Controls.inl).
