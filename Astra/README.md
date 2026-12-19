# Nightward for Unreal Engine

A standalone Nightward client for Apple Silicon. [V1 playtest priorities](../Docs/Orrery/NativeV1.md) · [Design and performance record](../Docs/AstraNative.md) · [Story](../Docs/Orrery/Story.md) · [Private party](Relay/README.md)

## Play

Open `Astra/Play.command` or the newly built `.web-build/Astra/Astral.app`. Choose **Endless Survival** or **Adventure**, then select a wizard and a destination. For solo or online play each client has a personal camera. For two people on the same Mac, choose **Players · 2**, then **Keyboard + controller** or **Two controllers**. Press **A** on each controller to join. Each player chooses a different wizard. With a mouse, select a player under the portraits before changing their wizard.

Local co-op uses a single overhead camera on foot and a shared chase camera in Stormflight. Move and aim independently with the sticks, or use WASD and the mouse for the keyboard seat. Tap D-pad left or right to cycle specials. Either controller can pause. In **Settings → Controls → Xbox**, switch between the main and local P2 bindings to edit each layout separately. Online Party still uses one seat per Mac.

The default solo Endless expedition includes three allies. The browser and native games have separate parties and campaign saves. Both can use the same personal God Mode library on this Mac.

| Action | Keyboard and mouse | Xbox |
| --- | --- | --- |
| Navigate menus | Arrows or pointer | D-pad or left stick |
| Select wizard | 1–4, click or Enter | A |
| Back | Escape | B |
| Change allies or view during selection | C or U | X or Y |
| Enter | Enter or click | A |
| Change rendering preset | K | Settings |
| Move, look | WASD, mouse | Left stick, right stick |
| Adjust look sensitivity | Settings or [ / ] | Settings → Right stick speed |
| Sprint, jump | Left Shift, Space | Press left stick, A |
| Attack, defense, selected spell | Left, right, both or middle click. Keyboard alternatives Z, X, C | RT, LB, RB |
| Dodge | Left Alt | B |
| Open spell wheel | Hold B and aim with mouse or arrows | Hold D-pad left and aim with right stick |
| Cycle equipped spell | Q / E | D-pad right |
| Mark a volley | Hold focus and primary, sweep with mouse or arrows, release primary | Hold LT and RT, sweep right stick, release RT |
| Switch focused target | Left / Right arrows | Flick right stick sideways |
| Cycle guardian weak point | Up / Down arrows | Flick right stick vertically |
| Execute staggered enemy | F | X |
| Focus | Wheel forward / back or hold left Ctrl | LT |
| Cycle focus lock | T | Settings → Focus lock |
| Gate, revive, chest, mount, hold to seal a breach | F | X |
| Change view during combat | U | Press right stick |
| Hold for map | I | View |
| Cast a learned spell on foot or preview it in the spellbook | 1–9, 0 | — |
| Open or close the field spellbook | Tab | Pause → Guides |
| Switch saved God Mode spell | Page Up / Page Down | D-pad up / down |
| Cast a saved God Mode spell | Tap G | Tap Y |
| Dictate a God Mode spell | Hold G | Hold Y |
| Type a God Mode spell or recall one by name | / | — |
| Toggle frame rate | V or F3 | — |
| Cycle music or mute all sound | N or M | Settings |
| Open the in-game menu | Esc or P | Menu |
| Resume | Select Resume, P, or Esc at the pause screen | Select Resume, Menu, or B at the pause screen |
| End a run | Select Main menu or Leave party, then confirm | Same |

Number keys select slots 1–10 in order, with 0 for slot 10. In ground combat, learned spells still require mana. Choosing a special also equips it. Tab opens the field spellbook directly. Use Tab again to return. The number keys, Tab, /, V, F3, M and N are fixed shortcuts. Typing in a field or assigning an input suppresses gameplay shortcuts. If an older custom binding conflicts with a shortcut, check its new assignment in Controls.

**Settings → Controls** shows the keyboard and mouse, laptop and trackpad, and Xbox diagrams. Use LB and RB to switch devices. Choose an action or click its diagram to reassign a button. For paired actions select the key to change first. Confirm a swap if the button is already in use. Escape cancels. B is a combat binding and still backs out of menus. Reset device restores just the current layout. Diagram positions show defaults. Edited assignments appear in gold. Each device type has its own saved layout on this Mac. **Settings** has separate sliders for mouse sensitivity, stick speed and volume. Drag or use left and right. Switch horizontal and vertical stick inversion independently.

**Transfer your soul** appears on defeat in solo Astra’s World runs with a living CPU teammate. Each surviving wizard has a card with their school icon and remaining health. Use the D-pad, left stick or arrow keys to highlight one and press A or Enter, or click a card to transfer directly. The closest visible ally is highlighted initially. You can choose any survivor, even one out of sight. The game pauses during the transfer. You inherit the new wizard’s position, spell school and health percentage, with two seconds of protection. You keep your wave, level, shards, mana and unlocked spell slots. Each transfer permanently reduces the party by one for this run, including after the rewind.

**Settings → Focus lock · Auto aim** enables tracking while focused by default in both native views. Choose **Always off** for manual aim. Under **Settings → Camera** choose modeled or illustrated first-person hands and adjust combat framing, follow distance, smoothing, field of view changes and execution shots. Reduced motion is available.

In first person during an Online Party, **Settings → Camera → Movement preview** lets your view lead your movement by up to 18 cm. It starts off. Focus, casting and network interruptions suspend the preview. All movement and hits still use the party’s synchronized positions.

**During combat**

- Hold LT to track a visible enemy. Target an eye to give yourself more warning or break a limb to reduce incoming damage. When a guardian staggers, hit its exposed core for 2.4× damage. The twins have separate health but share posture. Defeating either stops their joint strike.
- Move and dodge just before impact. A perfect dodge within 200 ms restores 12 mana and boosts your next primary attack by 65% for four seconds. You have two charges and recover one every two seconds.
- Tap defense within 250 ms before a hit to parry. This timing works even while the regular defensive spell is cooling down. Dodge red attacks. Hold RT to charge a primary for up to five seconds. In third person the camera eases forward up to 6 cm and settles back on release. First person, target lock and reduced motion keep the camera steady during the charge.
- **Quick counter** works against walkers and runners. Tap LB just before impact to block the entire blow, stagger the attacker and strike back immediately.
- **Arcane Counter** opens when you parry a brute or a guardian's blockable strike and the attacker survives. Time slows to quarter speed for the party. The defender sees a centered arrow track in place of the spell cards. Teammate health bars hide for the duration of the counter. Your own health stays visible. Flick the right stick from center or tap the matching arrow key as each arrow enters the gold gate. The first beat arrives after 1.05 seconds, then every 0.35 seconds. Each beat sends sparks off the spinning shield. The final beat launches its fragments toward the attacker. Each correct arrow strikes back and blocks an equal share of the blow. Guardians also take a share of reflected damage on each beat. Landing two of four arrows on a 35-damage slam costs 17.5 HP. A perfect sequence blocks everything.
- Missing a beat, pressing too early, choosing the wrong direction or leaving the sequence to attack, dodge or execute ends the chain. Earned hits stand. The remaining share comes straight out of HP once, even with an LB shield active. If the attacker dies during the sequence, the threat ends.
- Brutes require three beats, or four at 600 max HP and above. Guardians require five beats, rising to six for the last two. The first two hits deal 0.6× and 0.9× primary damage. Additional middle beats deal 1.05× each. The finishing hit deals 3×, for 4.5× to 7.65× total before modifiers. In third person the camera moves to frame your wizard and the attacker. Disable combat framing or enable reduced motion for a steady view.
- Approach a staggered regular enemy and press X or F within 2.75 m for a wizard-specific execution. It returns 15% health and 20 mana. Reviving a teammate takes priority.
- Hold the wheel open, point at a spell and release to equip it. Return to center to cancel. LB and RB change pages. Blue wedges equip regular spells on RB. Amber wedges marked GOD equip saved spells on Y. Each wedge shows the role and current strength. Regular spells show the relevant unit, such as damage per pulse, shield capacity or freeze time. God Mode uses the current power budget from tier 1 to 10. A plus sign means the spell has multiple roles. Highlight it to see all of them. Solo play slows to 15% while choosing. Online play continues at full speed.

**Reading the horde**

Watch the shoulders and the ground in front of the enemy. Each strike commits to one direction. Escaping the marked area before contact, breaking line of sight or interrupting the attacker can end the sequence. After a hit you have 0.38 seconds to leave before the enemy checks whether to start a second windup. A return strike deals 65% of the opening damage.

| Enemy | First strike | Possible return |
|---|---|---|
| Walker | One-handed rake, 0.36 s | Wider backhand on alternate sequences, 0.52 s |
| Runner | Hook, 0.36 s | Narrower, longer cross, 0.33 s |
| Brute | Two-handed slam, 0.70 s | Wide sweep, 0.55 s |

In a native match, bodies react to the direction, strength and height of a strike. These reactions and the bodies left after a kill are visual. They do not stall attacks, block movement or delay the reward. A stagger can still interrupt an attack. Clients animate the Blender rigs locally using the same combat timing.

For **Laptop + Trackpad**, click to cast, hold right click or C for focus, use Q for defense and E for the special. T and R cycle the spell on click. Hold I to expand the map and use L to cycle focus lock. Sound and music settings are separate. [Score and voices](Sound.md) covers the stage arrangements, three-minute changes and battle themes.

### God Mode on Mac

**Settings → God Mode** starts off. Enable it for solo or online ground combat. Launch with `Astra/Play.command` to import saved spells using Node and enable the optional Mac dictation helper. Opening the app bundle directly skips this setup. Saved spells can be used without a live generator. See [creator setup](../Docs/GodMode.md#blender-and-unreal-quick-start) for dependencies.

Choose **Guides → Spellbook → God Mode** from the title screen to test saved spells even with gameplay casting off. Select a wizard and view, then a spell. The − and + buttons step through ten power tiers from level 1 to 19. Replay resets seven practice targets. The list shows mana, category, cooldown and any original-design notice. Expected DPS assumes every hit lands on one target. The practice readout reports actual damage to the group. Geometry and textures may differ from browser previews.

**In game** enables casting. **Mana · Auto** follows the wizard's level up to 100 mana. Select a cap between 10 and 90 to limit spending. The practice tier has no effect on a run.

For live creation, sign in with `npm run personal` on this Mac and leave it running. Select **Workshop** on the saved spell screen. Choose the model and thinking level, type or dictate up to 200 characters, then choose **Create spell**. Track up to three jobs, choose **View** or **Retry**, or open **Manage usage**. Choose a spell before entering Workshop to edit it. [The workshop guide](../Docs/GodMode.md#native-workshop) covers approval, restoration, removal and who can access the library.

In a run, press **/** and type a saved name to equip it. Press **Enter** to confirm or **Esc** to cancel. Unmatched text goes to the signed-in launcher as a request. Hold **G** or **Y** to dictate and release to submit. Tap to cast. Solo combat pauses while typing or listening. Online combat continues. Shared-screen co-op, Stormflight and The Last Draw use separate controls.

Solo play and practice offer the full accepted library. Each [party name](Relay/README.md#casting-saved-spells) starts with an empty loadout. Create a spell or recall it by name to learn and equip it. The learned spells and selection follow that name across wizard changes and reconnects on this Mac. People sharing the same macOS account and party name share that preference. Casting sends the selected design to the private relay. Keep personal details out of names and requests.

### Pause and field guides

In solo play, opening the menu freezes the fight and cancels charging. In a party, the match continues while you browse. The pause menu shows current health, level and shards for every player and includes a direct My controls shortcut. The in-game spellbook lets you inspect all spells and equip a learned one without replacing your current run with a demonstration.

In **Guides → Spellbook**, use Replay to reset the practice group. The readout shows targets hit, damage, defeats and spell-specific results. In the field, check which spells you have learned and where to find the others. See the [spell artwork and camera studies](../Docs/Orrery/Spells/README.md).

### Finding the way

Follow the gold lights toward the guardian gate. The route bends around obstacles and appears on the map. Pause to see landmarks and your trail. The results screen keeps the chart and offers a local retry or a change of wizard.

Watch the bell rope after the Prior falls. It takes the party under the waves. Asterion’s defeat releases the tide and the rays carry the party up through the surf. The Glass Newt holds the ship together. Killing it sends the party down to the salt plain.

### Walking, running and gliding

Tilt the left stick lightly for a walk, then push farther to run. Hold the left stick button while moving to glide. On the keyboard, run with WASD and hold Left Shift to glide. Each wizard uses a different posture and wake. Gliding uses the existing sprint speed and collision rules. It does not let you bypass gates. Focus, landing and mounting return you to the appropriate grounded or mounted pose.

### Charging a primary spell

Tap left click, Z or RT for a regular shot. Hold for at least 0.2 seconds and release to fire one stronger shot. The translucent sphere at the wand tip grows with the charge. A chime signals full charge at five seconds. The cost starts at 3 mana and rises by 3 per second, rounded to whole mana, up to 18. Charge is limited by available mana.

Face the enemy before focusing. New locks need a clear view within 36 metres and 28° either side of your facing. Existing locks have 8° of extra room to follow movement. With focus lock enabled, hold focus while charging to mark targets. Gold diamonds track enemies, guardian bodies, intact eyes and limbs. A cyan diamond marks a temporarily exposed core. Sweep across more enemies to add them. Release to divide one shot equally across all valid diamonds before weak-point bonuses. Broken points, dead enemies and targets that move behind cover or beyond range drop out. Release focus while continuing to charge to clear the marks.

The damage multiplier is `1 + 1.25 × shots per second × charged seconds`. The game measures the wizard’s cooldown in simulation ticks. For example, Orren fires twice a second in solo play, so his one-second blast hits for 3.5 regular shots and his five-second blast hits for 13.5.

Go north toward the eclipse to open the Crown of Noon for 14 shards. [Gate costs and guardian pacing](Economy.md) cover detours, expected drops and return visits. The two side beaches start open. Their outer gates lead to power and protection. Keep moving or casting to share in CPU kill XP. Waves break along the coast. No water sweeps across the arena. Stand on a brass dial for a bonus. Each player and dial can claim once in each 20-second interval. Split up across the dials when playing together. Nacre reveals optional pearls after the second wave. Guides in the pause menu shows clues, then each witness’s memory as you collect their pearl. Enter the southern arch after finding all seven. On the ray, follow either ring on the map and press jump to dive. On salt, press jump again at the apex for Salt Break. The second crossing preserves your progress and changes the court. Defeat the Last Hour again to heal the world.

### Escaping a pack

Most zombies patrol until they can see you within 6 m, or 5 m on the salt moon. Break sight or gain another 1.5 m to shake pursuit. When one raises its arms you have 0.36 seconds to step out of reach or move behind it. Brutes and guardians have their own attacks. After all reinforcements arrive the last four enemies seek you out.

When a guardian finishes its entrance, players have three seconds of protection and five seconds before the first warning. Sidestep the aiming lines. The crossing beams and clock hands stay on the warned lanes. Jumping is optional.

In the Inverted Sea, follow the blue streaks and paired shells along the eastern shoal past the Crown of Noon to the Pearl Arcade dial. Circle the outside and return along the Manta Quay seawall. You can run this longer route with the gate still shut.

Wave spawns stop at 16 active enemies in the first two regions and 12 in the Dead Engine and on the salt moon. The next wave still requires every kill. At the final moon, use the open loop around the central dial to recover. The Last Hour begins after the landing wave and the following two waves have been cleared.

## Menus

See the [browser menu checklist](MenuParity.md) for the port status, including pause screens.

- **Online Party** connects to the [private native relay](Relay/README.md). Run it separately. Enter a name and join. The host locks the roster, chooses the game and starts when everyone is ready. The group can switch games without reconnecting. Leave the app open during brief outages so your seat can reconnect and replay missed frames. The fight keeps going.
- **Guides → Spellbook** runs a temporary practice scene with seven targets. Select a wizard, then a spell. Select it again to replay, or switch views. Leaving the menu discards the practice session.
- **Settings** saves camera, aim, performance, look sensitivity, reduced flashes, reduced camera motion and volume preferences on this Mac. The title records the best wave, furthest guardian and most guardians defeated in one native run across both crossings. Browser records stay separate.
- **Feature Request** accepts up to 2,500 characters. Click the text area and press Enter to finish editing. Shift + Enter adds a line. Command + V pastes and Command + C copies the draft. Select any number of wizards and levels. Choosing a mode clears levels outside that mode.
- **Endless Survival** runs Astra’s World, Vesper Abbey, Mount Pyre and Cursed Elvin Forest in Unreal. In an online party the first player chooses the ground. In co-op Adventure the host selects the chapter for the group.
- **Adventure** supports solo and native party starts at The Drowned Reliquary, Stormflight, The Last Draw and Beyond the Veil. Wizard level matches the starting chapter. In Stormflight, steer with WASD or the left stick, hold Shift or X to drift, and line up shots to slow Aster. Acceleration is automatic.

The returning grounds use Blender scenes and export scripts under `Astra/Art`. The native music and dialogue bank is assembled by `Astra/Art/realms-audio.mjs`. The packaged client reads these assets locally.

### Saving and sharing requests

**Save locally** stores a JSON file in the game's `Saved/FeatureRequests` folder. **Export all** writes `Saved/nightward-requests.json`, including older native text requests. Copy that file to share the ideas. A later export replaces the previous export.

With an active personal launcher session, **Submit** sends the request for private review through the signed-in launcher on this Mac. Only the owner can export that session's request journal. A failed submission keeps the draft in the form. Close returns to the title screen.

Run `node --test Astra/Tests/feature-request.test.mjs` from the project root to check the native fields and the server journal offline. After packaging, `python3 Astra/verify.py request navigation` checks the menu with no launcher connection or feedback writes.

## Build

The tested setup used UE 5.7.4 with the Metal toolchain and the Xcode 26.6 SDK for compilation. Point `UE_ROOT` to a different UE 5.7 installation if needed. The command below builds the editor module, cooks the content, builds the native executable and packages a locally signed Development app. The app itself runs without the editor, Blender or Node.

```sh
# Also package the separate offline browser build
npm ci
npm run build
bash Astra/build.sh full
open .web-build/Astra/Astral.app
```

Use `bash Astra/build.sh code` after C++ changes or `bash Astra/build.sh stage` after changes to the loose banks. Both expect an existing full cook. Use the full build for UAssets. The level assembles at runtime in the Entry map, so start Play to see the world in the editor.

## Art pipeline

The cooked project already includes the assets. In Blender 5.3.1 the editable scenes under Art hold the shoreline, the two courts, characters, first-person grips, encounter props and Rime. Most motion uses articulated sections with local transforms, interpolated poses and instances. Rime has its own skeletal asset and animation in Unreal. Several models derive from the original Nightward geometry and pose data. The banks store triangles, normals, vertex paint and material slots. The native runtime builds meshes once and shares them across instances.

The following commands regenerate the authored banks from the repository root with the existing npm dependencies and Blender. They overwrite their generated masters. Keep hand edits separately before rebaking. Rime’s packed Blender master and its imported Unreal assets are independent of these commands.

```sh
node --experimental-default-type=module Astra/Art/court.mjs
for set in court shore actors light grips passage sorcery aegis
do
  "$BLENDER" -b --factory-startup --python-exit-code 1 --python "Astra/Art/$set.py"
done
# After changing shore or actors, bake distance variants from both masters
"$BLENDER" -b --factory-startup --python-exit-code 1 --python Astra/Art/distance.py
# Restore the three new wizard sculpts and their matching joint tables
"$BLENDER" -b --factory-startup --python-exit-code 1 -P Astra/Art/Atelier/game.py -- 0 2 3
# To refresh the original menu paintings, sigils, logo and type
npx playwright install chromium
node Astra/Art/menu.mjs
# For dialogue changes follow the recording steps in Sound.md first
node Astra/Art/audio.mjs
```

The native materials and imported textures are checked in. To edit them, use the material editor or run `Art/finishes.py` in the Unreal editor with the Python and Editor Scripting plugins enabled. It rebuilds the original material graphs in /Game/AstralArt. Run Art/tidelight.py, Art/squall.py, Art/spray.py and Art/portrait.py in the same editor for the newer finishes and character maps. The portrait import expects the original JPEG atlases under Content/Data. Changes to the story also require review of the recordings and the seven witness lines in Memories.inl.

### Wizard hair and clothing

Elara, Ivara and Sable use [separate Blender models](Art/Atelier/README.md). The workshop includes the sources, fitted face animations, hat studies and export commands. Run the workshop export last when rebuilding actors. Orren retains his original rig. The older tresses.blend curves apply only to the legacy heads. The three new heads carry their own movement weights for the native material.

Run `Astra/Art/drape.py` in Unreal Editor to rebuild the movement graph. For a fresh material, create `M_Portrait` first with `Astra/Art/portrait.py`. After a material change, run `bash Astra/build.sh full` to cook and package it.

## Verification

```sh
python3 Astra/inventory.py
node --test Astra/Tests/local-spells.test.mjs Astra/Tests/feature-request.test.mjs Astra/Tests/native-workshop.test.mjs
python3 Astra/Tests/Voice.py
python3 Astra/Tests/review.py scene cast
python3 Astra/Tests/gallery.py  # Open Review.html in the package directory
# Optional 480-frame movement review at 30 fps
# The front camera checks turn response and recovery for each wizard.
python3 Astra/Tests/review.py stride turn
# Matched closeups, facial reactions, then rear turns without and with the simulated locks
python3 Astra/Tests/review.py portrait expression bound groom
for name in Shortcuts MovementPreview HordeMoves Duels Counter Focus Charge Volley Soul Economy Twins Targeting BeaconRoute PostCutSwipe WizardSteps HordeSteps SharedFlight FlightTiming LastDraw Reliquary ReliquaryMotion CouchFrame RealmContacts; do c++ -std=c++17 -O2 Astra/Tests/$name.cpp -o .web-build/$name && .web-build/$name; done
c++ -std=c++17 -O2 Astra/Relay/shore-test.cpp -o .web-build/shore-test
.web-build/shore-test
c++ -std=c++17 -O2 Astra/Relay/pressure-test.cpp -o .web-build/pressure-test
.web-build/pressure-test
c++ -std=c++17 -O2 Tools/verify-orrery-escape.cpp -o .web-build/escape
.web-build/escape --native
.web-build/escape --native-all
python3 Astra/verify.py weave book9 book28 book38 hands12
python3 Astra/verify.py title choose adventure join settings request shards book hands navigation vaultstudio vaultvoice
python3 Astra/verify.py 23 24 25 26 96 97 98 99 100 101 102 103 104 105 106 wheel wheel_god charge_camera
node Astra/Relay/menu-probe.mjs
python3 Astra/verify.py beach 22 2 4 18 19 20 21 turn returned dawn
python3 Astra/verify.py tour
python3 Astra/verify.py 33 34 2 sea seafast
python3 Astra/verify.py hour hourfull hourfast salt saltfast
python3 Astra/verify.py native fast
node --test Astra/Relay/party.test.mjs Astra/Relay/gather.test.mjs
node --test Astra/Relay/magic-probe.mjs
ASTRA_TEST_RECONNECT=1 node --test Astra/Relay/menu-probe.mjs
python3 -B Astra/Tests/check_package.py
c++ -std=c++17 -O2 Astra/Tests/PostCutSwipe.cpp -o .web-build/swipe
.web-build/swipe
c++ -std=c++17 -O2 Tools/verify-two-cycles.cpp -o .web-build/cycles
.web-build/cycles
```

Run `python3 Astra/Tests/review.py horde` for a 504-frame side view of the three attack sequences, impacts and falls. The review stages starting positions and test hits. The simulation controls the strike timing. Set `ASTRA_OUTPUT` to the directory containing the signed app.

Use `weave` for 40 spell releases in each perspective. Numbered book and hands trials use ten slots per wizard, starting at zero. The `-long` suffix on a benchmark requests 3,600 frames. For a comparison with full-detail meshes at every distance, append `-near` to a test key, for example `python3 Astra/verify.py salt salt-near`. The sea profiles capture Sirocco with the stress crowd in the Inverted Sea. The capture script launches temporary game windows and writes real viewport PNGs, logs and timing JSON under `.web-build/Astra`. The tour advances 18 simulation steps per rendered frame, opens all gates, clears hordes and applies lethal hits. It checks both runs and the final win. The hour profiles show the boss after the wave clears. The salt profiles stage a late salt wave with 12 active enemies. The native and fast profiles deliberately surround the wizard with 44 enemies during the boss fight for a stress test that exceeds the gameplay cap. The stress fixture uses an invulnerable caster with surplus mana and an enlarged boss health pool. Its 480 measured frames begin after 100 warmup frames. Trials are opt-in and create no player progress. The optional `cinema` profile requests software Lumen and temporal super resolution for comparison.

### Checking the controls port

Regenerate the diagrams and hit regions together with `node Astra/Art/control-guide.mjs` after changing the browser artwork. Re-stage the client for new artwork. Run `python3 Astra/verify.py navigation settings controls0 controls1 controls2 pause pause_settings fieldbook 40 41 42 43 44 45 46 47` for packaged menu and charge captures. Set `ASTRA_OUTPUT` to a directory containing a different Astral.app to test that package. Use `Astra/Tests/Charge.cpp` for the headless damage, mana and interruption checks.
