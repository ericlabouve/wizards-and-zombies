# Nightward menu port checklist

This inventory follows the browser routes and their selectable items. Checked rows have a working native counterpart. Unchecked rows describe outstanding work or an intentional difference to review. Opening the included browser edition counts as a handoff, not a native port. Keep those choices available until their destinations run natively.

## Start and local setup

- [x] Title screen with Endless Survival, Adventure, Online Party, Guides, Settings and Feature Request. The browser shows Online Party only on a hosted build. Unreal connects to the native relay.
- [x] Best wave, furthest boss reached and most bosses defeated.
- [x] Show the active control preset, best wave and named furthest boss with crossing number for the native arena.
- [x] Local records for all four arenas, with the last played arena on the title screen.
- [x] Choose Elara, Orren, Ivara or Sable, with no pick confirmed at entry. Show the chosen portrait. Offer Back and Enter the fray. The native setup checks for a wizard on launch.
- [x] Endless Survival → Astra's World with CPU allies on or off. Native setup also offers View.
- [x] Vesper Abbey, Mount Pyre and Cursed Elvin Forest appear alongside Astra’s World and launch into native play.
- [x] One or two local players. Paired portraits, distinct wizard selection, pad enrollment, keyboard plus controller or two controllers. Shared camera in each chapter.
- [x] Native solo Adventure with direct chapter starts at The Drowned Reliquary, Stormflight, The Last Draw and Beyond the Veil.
- [x] Show chapter completion, description, starting level, HP, mana and attack multiplier in the picker.

## Settings and input

- [x] First or third person. Native focus lock tracks while focusing by default in both views. Always off keeps aim manual. Camera settings include combat framing and reduced motion.
- [x] Settings → Controls both at home and in a run. Choose Laptop + Trackpad, Keyboard + Mouse or Xbox Controller. Click highlighted inputs or actions. LB and RB switch tabs. Back returns to the originating menu.
- [x] Xbox movement, look, sprint, jump, interact and pause. LT focuses, RT attacks or charges, LB defends or parries, RB casts, B dodges, X executes. Hold D-pad left for the wheel or tap right to cycle specials. View expands the map and clicking the right stick changes view.
- [x] Native extras include horizontal and vertical stick inversion, independent mouse and right-stick speed sliders, volume slider, graphics, reduced flashes and reduced camera motion.
- [x] Bind from the action list or diagram, choose an alternate input, cancel, swap conflicts, reset a device and persist independent layouts for the three presets. Stick axes, menu actions, Escape, Xbox B and the scroll gesture are fixed.
- [x] Independent main and P2 Xbox layouts. Named profiles have not been ported.
- [x] Separate laptop and mouse presets. Laptop uses trackpad cast and focus, Q and E for defense and special, T and R for cycling. Mouse uses left, right, both, wheel, Q and E.
- [ ] Review direct slots 1–0, Tab book, frame-rate, music and mute shortcuts against native map, view and graphics keys.
- [x] Choose modeled or illustrated first-person hands in camera settings. Illustrated grips match the selected wizard and follow the casting motion.
- [x] Music → Off, Soft or Full, plus Sound on or off. Keep independent music and master settings. Verify changes during pause.
- [ ] Online first-person Movement preview on or off. Check local movement prediction before enabling.
- [x] Offline Settings → Reset Adventure with confirmation. Saves chapter completion and preserves Endless records and controls. Character stats follow the selected chapter.

## Guides and God Mode

- [x] Guides → Spellbook or Shard guide, with Back. Spellbook has four schools, ten selectable spells each, description, category, mana, cooldown and first or third person preview. Reselect a spell to replay. Practice includes damageable targets.
- [x] Dedicated Replay button, target hits and kills, damage totals, restored status, remaining seeds and active summons. In the pause spellbook add learned markers and source labels for Starter, Level 2/4/6/8 and Chest only. Native can already equip a learned special without leaving play.
- [x] Native Astra's World shard guide shows common and brute drops, unlock prices from the simulation, chest cost, ivory key and mana pickups.
- [x] Shard Guide with routes and rewards for all four grounds and the Adventure dungeon. Gate prices come from the simulation.
- [x] Settings → God Mode on or off for saved spells in solo play. Use D-pad up and down or Page Up and Page Down to cycle, and tap Y or H to cast. The [local converter](Art/local-spells.mjs) resolves the accepted library by level at launch.
- [x] Spellbook → God Mode. Choose a saved spell, wizard and camera. Test all ten tiers, see category, cost, cooldown, notice, model, effort, duration, damage and range. Adjust the solo mana cap or toggle saved spells in game.
- [ ] Connect live request creation, model and thinking controls, plan status and Manage usage to the signed-in launcher. Support three concurrent requests, dictation, progress, retry and accepting results.
- [ ] Workshop edits → Edit spell, Cancel edit, Preview changes, Show original or Preview edit, Accept edit or Discard edit. Support Restore name or Restore request where available. Keep Remove and Confirm removal admin-only.
- [ ] Add live creation, microphone hold, typed recall, multiplayer casting and per-player loadouts. The browser uses G for God Mode and / for text.

## Online party

- [x] Native private relay with Quick party for automatic start or the standard interactive lobby. Native clients connect separately from browser sessions.
- [x] Gather two to four players, join or update a name, see host and seat indicators, leave, remove a member with confirmation and lock the roster. In-match reconnect preserves the seat. A dropped pre-match connection must join again.
- [x] Choose Endless Survival or Adventure, change settings, return to gathering, remove members or leave. The first player hosts. No tailnet identity is assumed.
- [x] Choose available wizards. The host picks the arena or chapter. Players have personal controls, settings and readiness, and the host can force start. Assets ship in the app.
- [x] Return to mode selection for rematches on the same connection. Show errors and offer a route home.

## Pause, transitions and results

- [x] Local Vigil paused → location, wave, slain, XP, Resume, Guides, Settings, Main menu with confirmation. Verify Esc, P and Xbox Menu from the field. Guides and Settings must return to the same game. Solo combat freezes.
- [x] Party menu → Resume, Settings → Controls and Leave party with a warning. Combat continues online. Native also provides Guides.
- [x] My controls shortcut and live party health, level and shard counts in the party pause menu.
- [x] Host can end the current match for everyone and keep the party. Other players can leave.
- [x] Astra's World pause chart and end-of-run chart with landmarks, team positions, collected pearls and final path. Native pearl clues and memories currently live under paused Guides.
- [x] Local defeat → Try again, Change wizard, Main menu. Victory → Play again or Main menu.
- [x] Adventure pause shows chapter, location and objective with Resume, Settings, local Restart level and Main menu. Online pause keeps the simulation live.
- [x] Local and party story prompts show Next in the Reliquary and Skip during Stormflight and Last Draw scenes, including the final escape. A continuous transition confirms the cleared chapter. Direct starts and retries omit that confirmation.

## Feature Request

- [x] Enter an idea, optionally tag a mode, wizard and ground, save locally or go back.
- [ ] Match 2,500 characters, multi-select wizards and levels, filtered options by mode, all four Adventure chapters, Close, Save locally or hosted Submit, Export all for local and owner sessions, and submission feedback. Normalize the browser form's older Drowned Orrery label to Astra's World.

## Verification and sources

Run `python3 Astra/verify.py navigation settings controls0 controls1 controls2 join pause pause_settings fieldbook` after packaging. Check the focus modes in both camera views with a physical controller. Verify online menu returns with a partially filled party draft and confirm party play continues during menu use.

The browser audit covers [menu routes](../Web/game.js), [controls](../Web/controls.js), [device diagrams](../Web/controlsView.js), [spells](../Web/spellbook.js), [workshop](../Web/workshop.js), [God Mode](../Web/godMode.js), [chart](../Web/orreryChart.js), [feature form](../Web/featureRequest.js) and [options](../Server/requests.mjs). Compare against [native navigation](Source/Astral/FrontEnd.inl), [panels](Source/Astral/MenuArt.inl), [pause](Source/Astral/PlayMenu.inl), [diagrams](Source/Astral/ControlGuide.inl) and [input](Source/Astral/Controls.inl).
