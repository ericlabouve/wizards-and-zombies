# Astra’s World · what I would ship

A native Apple Silicon expedition through four shores, a reversal and a second crossing. V1 should be an adventure a new group can learn, finish and immediately want to replay. The [asset queue](AssetQueue.md) tracks the first detail pass. These are separate acceptance goals.

## Release priorities

| Priority | What players should experience | How to decide |
| --- | --- | --- |
| 1 · Find the way | Players notice brass dials, know which gate to open and understand that pearls and the aerial passage are optional. | Watch a first-time player get from Salt Wake to the second shore without hints. Ask where they would go next, how to catch the tide and how to retreat. Check controller and mouse. |
| 2 · Survive by skill | A death has a recognizable cause. A raised arm, clock needle or bite mark gives enough time to act. | Watch an unassisted run solo, with allies and with friends. Check the first hit after each cut, offscreen warnings, time to recover, idle CPU carry and the first-to-second crossing difficulty jump. |
| 3 · Make each wizard a real choice | Players can tell which attacks are theirs, see enemy warnings through them and understand mana costs. | Cast each ultimate over the same boss move in both camera views. Repeat with four active casters. Review input to release, blocked sightlines, hit confirmation and actual damage. Test color and shape independently. |
| 4 · Make the reversal matter | The player understands the keeper’s motive, recognizes the returned court and notices what changes on the way back. | Ask a player to explain the reversal and the ending. Balance speech, combat and music on laptop speakers and headphones. Shorten repeat scenes or allow a party vote to skip them. |
| 5 · Protect the evening | A brief interruption or an accidental button press cannot throw away an hour of play. | Add an explicit ready state and review the party roster. Verify reconnect during a guardian encounter. Exercise Wi-Fi loss, a slow client and a teammate leaving the ending early. Consider an explicit suspend and resume for solo play. |
| 6 · Hold a steady frame rate | Camera motion stays smooth in crowded combat, during transitions and after a restart. | Record a full expedition on a warm M1 Pro at the supported settings. Aim for 95% of active frames within 16.7 ms. Review long stalls, memory growth and first use of each effect separately. |
| 7 · Ship a build a friend can use | A friend can install, pair an Xbox controller, change settings, join and finish without the developer present. | On a second clean Mac, verify signing and distribution, save compatibility, remapping, loss of controller focus, legible subtitles, reduced flashes and camera shake. Play across two real networks with 2–4 people. |

## Evidence to retain

- Keep a build identifier, machine, preset, player count and input device with each playtest. Mark scripted victories and synthetic loads clearly.
- Test the Inverted Sea detour through Pearl Arcade in both directions. A player who cannot see a safe way out cannot benefit from the extra space. Check how easily players spot the new blue trail and paired shells.
- Check the next action after a failed run. Returning to the same wizard and party for a quick retry should take less effort than starting from the title.
- Use the [native build guide](../../Astra/README.md) for reproduction and the [measurement record](../AstraNative.md) for results. Keep the public browser service separate from the temporary native relay. Validate direct remote TLS and play over two internet connections before offering a persistent service.

I would defer new maps, another guardian, generated spells, storefront integration and platform ports until these tests are convincing.
