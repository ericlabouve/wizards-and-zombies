# Nightward controller and Xbox One testing

Research checked December 10, 2026. This Mac has an M1 Pro, 16 GB of memory, macOS 26.6.2 and Xcode 27.2 selected. The Metal compiler is present. On December 11, the Mac detected the model 1914 Xbox Wireless Controller over Bluetooth, and the player confirmed it worked in Nightward’s menu. The four-way navigation and jump regressions use simulated standard Xbox inputs in Chrome. Native Unreal rendering and console performance still need verification.

## Play together on one Mac

Pair both Bluetooth-capable Xbox controllers in macOS. In Chrome, open either mode, select **Players · 2** and press **A** on each controller so Chrome can see both. Each controller has its own cursor on the same four wizard tiles. Browse with the D-pad or left stick, then press **A** to confirm a wizard. Both players must choose a different wizard before the run can start. An original painting of the pair appears over the selected map. With **Two Xbox controllers**, the first controller shown to the game moves player one. **Keyboard + Xbox** gives the keyboard and pointing device to player one and the first controller to player two. If a controller disconnects during play, reconnect it and resume from the pause menu.

In first person, player one uses the left half of the screen and player two uses the right. In shared overhead view, use the left stick to move relative to the screen and the right stick to aim independently. The camera follows the midpoint of the pair. Close the distance to a downed partner and press **X** to revive them. Each player keeps their wizard’s own spellbook, health, mana, and shard balance.

## Pair an Xbox controller with the Mac

1. Check the model under the battery cover. Apple lists the Bluetooth Xbox Wireless Controller (1708), Series X and S controllers, Elite Series 2 and Adaptive Controller. Older Xbox One controllers can look similar. Verify the model before troubleshooting Bluetooth.
2. Both controller generations use the **XBox** preset in Nightward. Apple’s Bluetooth list begins with Xbox One model 1708. For a wired 360 controller or wireless receiver, confirm that the OS and game actually register your hardware before starting the run. [Apple’s supported Xbox hardware](https://support.apple.com/en-us/111101)
3. Power on the controller with the Xbox button. Hold its small pairing button until the light flashes, then choose **System Settings → Bluetooth → Xbox Wireless Controller → Connect**. Update controller firmware if macOS requests it. [Apple’s compatibility and pairing guide](https://support.apple.com/en-mk/111101)
4. Focus the game window, then press and release a face button. Browsers may hide a controller until it receives deliberate input. For browser troubleshooting, use a current browser on HTTPS or a local loopback address such as `http://127.0.0.1`. A plain HTTP address on another machine can block access to the Gamepad API. [W3C Gamepad](https://www.w3.org/TR/gamepad/) · [W3C Secure Contexts](https://www.w3.org/TR/secure-contexts/)

## Choose a control preset

In the standalone game, open **Settings → Controls** from the title or pause menu. Choose **Laptop**, **Laptop with mouse** or **XBox**. Select a gameplay action, then press a physical input or choose it on the diagram. Escape cancels capture. Choosing an occupied input exchanges the two actions. **Restore defaults** restores the displayed preset. The browser saves your layout in its local storage.

For local co-op in Chrome, select **XBox**, then **Player 1** or **Player 2**. Use that player’s controller or the diagram to reassign a button. Each layout follows its player. In **Keyboard + Xbox**, the first connected controller uses Player 2’s layout. Online, each player edits only their own [personal controls](Online.md).

With [God Mode](GodMode.md) enabled in the browser, hold **Y** to dictate and release to submit. Tap **Y** to cast. **D-pad up/down** changes the selected God Mode spell. **D-pad left/right** still cycles ordinary spells.

In Adventure, the Xbox primary cast button also charges the pipe and throws a right punch. The focus button controls drift and left punches. Defensive and equipped spell buttons control wards and infusions. Menu navigation and the stick axes stay fixed.

In the native Unreal project, open **Settings → Controls** from the title or pause menu. Left/right chooses a preset, up/down highlights an action, and Space/X begins capture. Enter/A applies the profile. Delete/Y restores that profile, and Escape/B cancels or returns. Native settings persist in the game’s user settings. Stick movement and stick look stay available alongside the selected keyboard preset.

| Default action | Laptop | Laptop with mouse | Xbox 360 / Xbox One |
| --- | --- | --- | --- |
| Move and look | WASD and one-finger trackpad movement | WASD and mouse | Left and right sticks |
| Cast and focus | Click to cast selected spell, secondary click to focus. Z quick-casts the basic spell and C focuses when free. | Left click to cast the basic spell. Scroll forward to focus and backward to unfocus. | RT and LT |
| Ward and equipped spell | Q and E | Right click for the ward. Click both buttons together for the equipped spell. | LB and RB |
| Previous and next spell | T and Tab, all learned spells | Q and E | D-pad left and right |
| Jump, sprint and interact | Space, Shift and F | Space, Shift and F | A, left-stick click and X |
| Spellbook and pause | B and P, Escape to pause | Tab and P, Escape to pause | Use Guides for the Spellbook. Start / Menu pauses play. |

**Audio.** N cycles the music level in both editions. The standalone game offers music and mute buttons in Settings and uses M for master mute. Native Unreal uses K or Xbox Back/View for master mute. The score’s percussion grows with nearby enemies and later waves. Music and effects can be checked independently by turning music off and listening for footsteps and spell sounds.

## Check the input path

| Test | Expected result |
| --- | --- |
| Leave both sticks centered for 20 seconds, then gently move each | The view stays still at rest. A small deliberate movement starts smoothly. |
| Strafe in a circle while looking and casting | Each stick works independently. Diagonal movement has the same top speed as forward movement. |
| Hold a repeatable cast, release, then press a single-use action | Casting stops on release. One press triggers one action. |
| Open a menu during a fight, then resume | A menu selection cannot also cast a spell or spend currency in the world. |
| Disconnect during movement, reconnect and press a button | Movement and casting clear on disconnect. The controller can rejoin without reloading. |
| Repeat a crowded wave on each map | Record frame times during turns, several simultaneous spell effects and a full horde. Compare like-for-like resolution and quality settings. |

**Browser reference.** With `mapping === "standard"`, axes 0/1 and 2/3 are the left and right sticks. Up is negative. ABXY are buttons 0–3, bumpers 4–5, analog triggers 6–7, View/Menu 8–9, stick clicks 10–11 and D-pad up/down/left/right 12–15. Poll fresh state each frame, skip empty slots and check the mapping before interpreting indices. [W3C standard layout](https://www.w3.org/TR/gamepad/#remapping)

**Native input.** The project reads Unreal gamepad keys and trigger axes in its player controller. Its stick filter removes a 0.14 dead zone on each axis. The browser filters a 0.16 radial dead zone. Compare fine turning near centre and diagonal movement on the same controller. After remapping an analog trigger to jump, squeeze and hold it to verify a single activation, then release and squeeze again after landing.

## Build prerequisites on Mac

Epic requires sign-in and license acceptance to install the engine from the Launcher. The source route requires a linked GitHub account. An authorized organization can obtain a Mac offline installer and subsequently deploy it silently. These options require prior account access or an authorized installer. [Installation](https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine) · [Source access](https://www.unrealengine.com/ue-on-github) · [Offline installation](https://dev.epicgames.com/documentation/en-us/unreal-engine/offline-installer-of-unreal-engine)

Check the selected engine release against Epic’s Xcode table before compiling. This Mac meets the listed 16 GB minimum. Use conventional meshes and shadow maps on M1 Pro. Epic lists M2 or later for Nanite and Virtual Shadow Maps. Start profiling at 1600 × 900 with a 16.7 ms frame budget for 60 fps. This is a test target. [Epic Mac requirements](https://dev.epicgames.com/documentation/en-us/unreal-engine/macos-development-requirements-for-unreal-engine)

## Test a native build on a retail Xbox One

1. **Get platform access.** Join ID@Xbox, complete Microsoft’s identity and agreement steps, then request Epic’s Xbox permissions with proof of Xbox developer status. Confirm the chosen Unreal branch supports Xbox One and the matching GDK version in the restricted console documentation. [Microsoft developer program](https://www.xbox.com/en-US/developers/id) · [Epic Xbox access](https://dev.epicgames.com/documentation/unreal-engine/xbox-development-in-unreal-engine?lang=en-US)
2. **Build for Xbox One.** Use a supported Windows x64 development PC, Visual Studio, the Microsoft GDK with Xbox extensions and an Unreal source build with the authorized console platform files. Cook and package for Xbox One (Gen 8). A Mac binary or local HTML file cannot be installed as a native Xbox game. [Windows toolchain](https://learn.microsoft.com/en-us/xbox/gdk/docs/gdk-dev/get-started/overviews/set-up-dev-pc?view=gdk-2604) · [Xbox One target](https://learn.microsoft.com/en-us/xbox/gdk/docs/gdk-dev/console-dev/overviews/gdkx-new-layout?view=gdk-2604) · [Epic packaging](https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project)
3. **Set up a private test.** Create the Xbox game in Partner Center, configure valid IARC ratings and upload the Xbox One package. Under **Services → Xbox Playtest**, create a playtest, choose the package and dates, add a known-user group containing the tester’s Microsoft account and publish to that group. Wait for the playtest to go live. [Microsoft Playtest setup](https://learn.microsoft.com/en-us/gaming/game-publishing/concepts/playtest-preview)
4. **Install on the console.** Sign out and back in with the invited account. Open **Full Library → Playtest**, select the build and install it. Test each map on the actual Xbox One model. Capture startup, frame-time spikes, suspend/resume, controller reconnection and repeated restarts. [Microsoft prerelease testing options](https://learn.microsoft.com/en-us/gaming/game-publishing/publishing-processes/managed-creators/publishing-processes-prerelease)

For earlier debugging, ID@Xbox members can check the developer portal for retail console activation eligibility. Microsoft’s December announcement leaves the specific supported models unspecified. Partner Center Playtest explicitly covers retail Xbox One. [Microsoft’s December 2 announcement](https://news.xbox.com/en-us/2026/12/02/making-easier-build-and-ship-games-xbox/)
