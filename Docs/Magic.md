# Nightward field guide

Each wizard starts with an attack, a defensive spell and a way to control a crowd. Each spell has its own cooldown. The fourth through seventh spells unlock at levels **2, 4, 6 and 8**. Every Endless Survival run starts both players at level 1 with the three starter spells. Adventure saves each wizard’s XP and learned spells between runs. Leveling continues beyond level 9. Every odd level from level 3 onward adds 50% of the original primary spell damage and increases maximum health and mana by 20%.

Spend **mana shards** to open gates or draw from the mystery chest. Your XP total stays intact when you spend shards. Each **400-shard** draw grants one of the remaining three chest-exclusive spells at random. Once you have all three, another draw adds 15 percentage points to your damage multiplier.

In **Guides → Spellbook**, cast against five stationary first-wave zombies. Health bars show damage and the tally counts each affected target once, even for repeated hits. Defeated zombies fall, then the group resets automatically. Replay immediately restores the group and casts again. Practice awards no XP or loot.

| Wizard | Starting spells | Level rewards in order | Chest exclusives |
| --- | --- | --- | --- |
| Elara, Starcaller | Star Needle · Glass Halo · Cold Orbit | Constellation · Polar Night · Skyfall · Lightyear | Redshift · Event Horizon · Daybreak |
| Orren, Cinder Sage | Live Coal · Backdraft · Kiln Breath | Black Iron · Bell Toll · Hammerfall · Magma Bloom | Brand · Ember Wake · Furnace Heart |
| Ivara, Thornkeeper | Wildthorn · Heartwood · Briar Snare | Orchard · Seedburst · Sap Rising · Rotbloom | Gale Leaf · Seed Sentry · Old Growth |
| Sable, Veilbinder | Dusk Thread · Wraith Claw · Undertow | Last Fare · Night Ferry · Hush · False Moon | Grave Choir · Eclipse · Death Tide |

## Timing a cast

Keep the reticle on the target until the wand releases. You can still move and aim during the windup. Primary attacks gather for at most 0.14 seconds before haste. A meteor needs 0.64 seconds to cast and then a separate impact delay. Start the cast while the pack is moving toward the marked area. Self-centred spells use the wizard’s position at release, so you can step toward a wounded ally while preparing Heartwood.

## Playing each wizard

- **Elara** wears a bent blue hat and a star embroidered on her cloak. Freeze a group with Cold Orbit, then drop Skyfall before it thaws. Glass Halo protects you while you line up a piercing shot. Aim Daybreak at a group to summon a dragon that breathes frostfire.
- **Orren** wears a brass sun crown and a red cloak. His basic spell bursts on impact. Let the front rank bunch up, sweep it with Kiln Breath, then use Backdraft to clear an exit. Brand amplifies damage from the whole party. Furnace Heart trades a strong hit on one target for a burst of health.
- **Ivara** wears antlers and a green cloak embroidered with branches. Line up Wildthorn along a lane. Move close to injured allies before casting Heartwood. Orchard rewards holding a position, while Gale Leaf buys time to leave it. Seed Sentry plants one turret with 100 explosive seeds. It fires five per second at the nearest enemy with a clear line of sight, with no distance limit. Walls and closed gates block its view. It saves its remaining seeds between waves and waits for a target. Recasting while it is active costs nothing and leaves it in place. The Spellbook resets after its five targets fall.
- **Sable** wears a violet hood with a silver crescent. Undertow gathers a crowd for Night Ferry to pierce. Wraith Claw slashes the front ranks and protects you for 0.6 seconds. Eclipse summons two demons to attack a crowd. Each successful Dusk Thread restores a little health. Swing Death Tide through enemies caught in Undertow.

The forty spells combine eighteen combat effects with different shapes, strengths, durations and recovery times. The [spellbook data](../Web/magic.json) lists base power, radius, cooldown, duration and each spell’s description. The [shared simulation](../Source/Nightward/Simulation.h) resolves cast timing, targeting, damage, zones and unlocks.

## Magic in fantasy fiction

These are design interpretations. The story references below informed the roles, visual cues and limitations.

| Tradition | Observation | Nightward adaptation |
| --- | --- | --- |
| J. K. Rowling’s trained charm caster | A Patronus gives a personal shape to a protective act. The shield charm gives an opponent’s spell an immediate answer. [Patronus](https://www.harrypotter.com/fact-file/spells/the-patronus-charm) · [Shield Charm](https://www.harrypotter.com/fact-file/spells/the-shield-charm) | Give each wizard a recognizable protective action. The team can identify a mage from behind by the emblem stitched into the cloak. |
| Andrzej Sapkowski’s trained monster hunter | Geralt develops his abilities through training and an elixir. The screen adaptation distinguishes quick, gestural signs from magic that requires extensive study. [Orbit’s book description](https://www.hachettebookgroup.com/titles/andrzej-sapkowski/the-last-wish/9780316613972/) · [Netflix’s guide to signs and Chaos](https://www.netflix.com/tudum/articles/witcher-bible-guide-continent-creatures) | Quick, directional escape and push effects suit a moving fight. Give Orren a radial push and Sable a forward escape, each with a different positioning cost. |
| J. R. R. Tolkien’s guardian wizard | Tolkien describes his wizards as guardian figures. Gandalf’s departure gives Bilbo room to act independently. [Tolkien’s 1951 letter to Milton Waldman](https://www.tolkienestate.com/letters/letter-to-milton-waldman-publisher-1951/) | Ivara creates breathing room for others. Staying near allies improves the value of her healing, while leaving a refuge lets her protect a second approach. |
| Ursula K. Le Guin’s student of balance | Ged releases a shadow through reckless ambition and must learn how to restore balance. [A Wizard of Earthsea](https://www.ursulakleguin.com/a-wizard-of-earthsea) | Sable’s powers draw danger together. Casting Undertow close to the party can leave a concentrated threat when the effect ends. Her escape is a separate commitment. |
| Brandon Sanderson’s rule-bound specialist | Vin’s choice of anchor changes what a push or pull can do. Sanderson also explains how clear limitations help readers anticipate consequences. [The Well of Ascension, chapter two](https://www.brandonsanderson.com/blogs/blog/mistborn-2-chapter-two) · [Sanderson’s laws of magic](https://faq.brandonsanderson.com/knowledge-base/what-are-sandersons-laws-of-magic/) | Area spells have identifiable centres. Repulsion starts at the caster, a vortex pulls toward a target, and a delayed impact rewards predicting the horde’s path. |
| Naomi Novik’s resource-conscious student | El stores hard-earned magical energy for future danger. The school makes survival a collective problem. [A Deadly Education, publisher excerpt](https://assets.penguinrandomhouse.com/wp-content/uploads/2020/04/23180953/PRH-Virtual-Con_Chapter-Sampler.pdf#page=212) · [Publisher overview](https://www.penguinrandomhouse.com/books/609361/a-deadly-education-by-naomi-novik/) | The player weighs a trip to the chest against the safety of the group. XP advances the basic spellbook even if reaching the chest is risky. |

## Selection portrait art

The four portraits were made with the built-in image generator. The transparent PNGs are in [Content/Data/Selection](../Content/Data/Selection) and the offline editions use [WebP copies](../Web/Art/Selection).

<details>
<summary>Portrait prompts</summary>

Each final prompt combines the shared direction below, one character description, then the reference and composition instructions.

Illustration-story. Paint original hand-illustrated high fantasy half-elf character key art in a luminous romantic book-cover style. NOT live action, NOT photorealism, no film grain, no photography: idealized graceful elven features, immaculate high cheekbones and expressive jewel-bright eyes, sculpted painterly planes, stylized calligraphic gold details, sweeping brushstrokes, majestic windswept fabric.

- Elara Starcaller: silver-blonde curls swept behind two exposed pointy ears, bent sweeping midnight-blue hat, constellation robe, sapphire wand, armillary sphere. An orbit of cerulean starlight and gold constellations swirls around her silhouette.
- Orren Cinder Sage: powerful older male half-elf, magnificent silver beard swept back from sharply pointed ears, distinguished amber eyes, bronze and crimson forge vestments, enchanted bell and ember wand. Amber-gold phoenix-shaped fire ribbons circle his shoulders.
- Ivara Thornkeeper: regal Black half-elven woman, long braids swept behind her exposed leaf-shaped ears, bright emerald eyes, antler diadem, moss green & gilded leaf robes. Spiraling emerald fireflies, glowing leaves and a flowering vine curl around her wand and silhouette.
- Sable Veilbinder: ash-blonde half-elven woman, pronounced tapered ears emerging from an open amethyst hood, luminous lilac eyes, deep plum robes and silver crescents. Eddies of iridescent violet mist and a narrow silver lunar halo encircle her arms and shoulders.

Reference one is the opening scene's rich nocturnal palette and emotional grandeur; reference two only supplies costume identity, ignore its photographic finish. Show the whole head, pointed ear, both hands, foci and hips, elegant three-quarter view. Upright 2:3 composition with room for fine magical aura. Genuine transparent PNG outside the figure and its isolated aura, including gaps. No background scenery, backing rectangle, text, frame or watermark.

</details>

