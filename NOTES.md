# Crooked Town

A 3D browser game for Caspersmile. You play the blue ghost, with the frosted aligner case on its back. The town is a dental arch with 14 leaning houses. Find the 12 hidden aligners, and each one pulls the town a little straighter. Four doors in the square lead to four more worlds, each with 7 aligners and a boss. Every boss guards a piece of the big retainer, which keeps the town straight. That makes 40 aligners and 4 bosses.

There is also a Caspersmile shop on the square. The sweets have run off with nine products from the UK accessories range. Each one has its own level, and every level is a different game. Win a product back in its level or in the story, and it pops up in the main game with a discount code.

## Play it

Double-click `index.html`. It needs an internet connection, because the 3D engine (three.js 0.160.0) loads from cdn.jsdelivr.net. Everything else is in this folder.

- Progress saves in the browser. Start again is on the title and pause screens. Saves from earlier versions still load.
- To put it online, upload this folder as it is. There is no build step.
- After you change a file, raise the number in `?v=5` everywhere in `index.html`. Otherwise people who played before may get a mix of old and new files.
- To jump straight into a world while you look around, add `?world=candy`, `?world=breakfast`, `?world=dream` or `?world=bath` to the address. To open one of the nine levels, add `?level=1` up to `?level=9`.
- The effects step down by themselves on slower devices. To choose a level yourself, add `?fx=0` (plain), `?fx=1` (what phones get) or `?fx=2` (all of it) to the address.
- To run it with no internet, save `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js` into `js/` and point the one `cdn.jsdelivr.net` line in `index.html` at it.

## Discount codes

**The codes in the game are samples for the pitch. They do not exist in the shop yet, so they take nothing off at the checkout.** The game says "Sample code, not live yet" above each one, and its buttons open the plain product pages.

A code shows up in a popup in the main game, the moment its product comes back. The game carries on behind it, with the product in 3D over the ghost's head. After that the code stays in the shop.

| Code | Works on | Takes off |
|---|---|---|
| `MINTIMPRESS` | Dental Impression kit | 15% |
| `MINTWHITEN` | Teeth Whitening Kit | 15% |
| `MINTCARE` | Aligner Care Pack | 15% |
| `MINTPEN` | Caspersmile Teeth Whitening Pen | 15% |
| `MINTUV` | UV Ultrasonic Cleaner | 15% |
| `MINTTABS` | Cleansing tablets for aligners, retainers & dentures | 15% |
| `MINTCASE` | Travel Case | 15% |
| `MINTCLEAN` | Aligner Cleaner + Whitener | 15% |
| `MINTBRUSH` | Electric Sonic Toothbrush | 15% |
| `CROOKEDTOWN` | Any of the nine, for finding all 40 aligners and winning all four retainer pieces | 15% |

The same for all ten: one use per customer, 200 uses for each code, ends on 31 March 2027, does not combine with other discounts, never applies to aligners.

To make them real:

1. Make all ten in the **caspersmile.uk** Shopify admin, under Discounts, with the settings above.
2. Open `js/codes.js` in a text editor and change `live: false` to `live: true`. The line above each code then says "Your discount code", and each button opens the product in the shop with its code already applied.
3. If a code or its terms changed, change its `code` and `note` there too. A product whose `code` is empty is shown without one.
4. Raise the number in `?v=5` in `index.html`, then upload.
5. Try every code once in the shop.

Anybody can read `js/codes.js` on the website, and that is why the limits matter. The game does not know when a code has ended or run out: empty it in `js/codes.js`, or put in a new one, or players go on seeing it.

## Controls

| | Keyboard and mouse | Phone |
|---|---|---|
| Move | WASD or arrow keys | Left thumb |
| Look | Drag the mouse | Right thumb |
| Jump | Space, again in the air, hold to glide | Jump |
| Dash | F | Dash |
| Slam down | E in the air | Slam |
| Ring, ride, pick up, or sense the nearest aligner | E | Sense |
| Sound | M | Button at the top |
| Pause | Esc or P | Button at the top |

A gamepad works too. The nine levels have their own controls, and each one shows them before it starts.

## How hard it is

- **Three hearts** in the town and in every world, under the map. A knock or a fall costs one. Every third enemy you pop gives one back, and so does finding an aligner. When they run out you go back to the start of that place and lose 10 mints. Aligners you have found stay found.
- **Guards** wait round about half of the aligners, wherever there is room for a fight. The bubble only opens once they are gone. On open ground there are two to four of them, more as you find more aligners, and one of them soon is a big one. At the top of a climb there is only one.
- **Enemies** are fast, see you from far off and soon come back after you pop them. Most of them come in twos. The Breakfast Table and Dreamland have packs of sugar bugs on the open ground as well.
- **Bosses** take four hits and get faster after each one. You have four hearts there.
- **The nine levels** give you three lives each.

All the numbers for the main game are in one place: `CS.HARD` at the top of `js/danger.js`. Make a number smaller or bigger, save, and reload.

## What there is to do (spoilers)

### The town

Eight aligners are All-Day and come out in daylight. Four are Nightlong and come out after dark. Ring any bell to swap day and night.

| Aligner | When | How to get it |
|---|---|---|
| Over the fountain | Day | Jump, then jump again, in the square |
| In a mint bud | Day | Mint garden. One bud hums. It is a different bud each new game |
| On the big corner roof | Day | Bounce off the pink gum in front of that house |
| On the harbour isle | Day | Hop across the drifting lozenges |
| Behind the sugar wall | Day | Quarry. Dash through the wall |
| On top of the brush | Day | Climb the bristles round the toothbrush tower |
| Halfway down the floss | Day | Ride the floss line from the top of the brush |
| Behind the falls | Day | Walk through the waterfall on the hill |
| At the top of the clouds | Night | Climb the clouds from the hilltop |
| Out on the far rock | Night | Stepping stones rise out of the sea |
| On top of a snore | Night | Bounce onto the sleeping ghost's roof and ride the snore up |
| In the lantern light | Night | Touch all five lanterns in the square before the first goes out |

Also in the town:

- **Ball game**, in the square. Dash into the ball to shoot. Three goals past the keeper wins the bobble hat.
- **Street run**, from the post at the start of the west street: 12 rings in 25 seconds, round the end and back along the harbour.
- **Ring glide**, from the top of the brush: 10 rings in 26 seconds.
- **Hat stand**, in the square. Seven hats cost mints. The bobble hat, one from each boss, and a crown for all 40 aligners have to be earned.
- **Campfire**, in the square. Stoke it and the flames change colour, glide over it and the hot air lifts you, slam beside it and it goes out.
- **Parcels** to smash, arrows that speed you up, mint thieves to chase, and midnight snacks that come out after dark.

### The doors

| Door | Opens after | World | Boss |
|---|---|---|---|
| Pink | 1 town aligner | Sticky Valley | The Big Jawbreaker |
| Yellow | 3 | The Breakfast Table | The Grumpy Teapot |
| Purple | 6 | Dreamland | The Big Alarm |
| Green | 9 | The Waterworks | The Big Clog |

In every world, five aligners open the way to the boss. The ending plays once the town is straight and all four retainer pieces are up.

### Sticky Valley

| Aligner | How to get it |
|---|---|
| On top of the birthday cake | Bounce up the three tiers on the gumdrops |
| Across the lollipops | Cross the lake on turning lollipops and wafers that snap |
| Above the fizz | Stand in the fizz and ride it up from island to island |
| With the gummy bears | Find the five cubs and lead them home. They follow you |
| In the toffee pit | A trap. Pop everyone who jumps out |
| Up in the candy clouds | Carry a gumball from the machine to the cannon, then fly up and hop across the clouds |
| At the end of the ring run | Start at the post on the hill and glide through all eight rings in time |

You can also blow out the candles on the birthday cake. The first time pays five mints.

### The Breakfast Table

| Aligner | How to get it |
|---|---|
| On too many oats | Climb on the toast. The toaster throws you to the cereal box, then hop over the leaning packets |
| In the coffee mug | Ride the toast across the coffee and jump the stirring spoon |
| In a boiled egg | Find the egg that rattles and carry it to the egg cup, under the swinging tea bags |
| In a napkin, as usual | It runs round the Cup Tower. Catch it three times |
| On top of the juicer | Run up the board while the oranges roll down, then climb the turning fruit |
| In the milk spoon | Hop across the cereal hoops and light all eight berries. The spoon comes down |
| On the milk jug | Ride the steam over three pans, each taller than the last |

### Dreamland

| Aligner | How to get it |
|---|---|
| On the top bunk | Bounce up the mattresses. They get bouncier as you go up |
| With the sheep | Touch the six sheep in the order of their numbers |
| In the star that opens | Land on all six star cushions within 25 seconds |
| On the music box | Wind the gold key, listen, and play the tune back with your feet |
| In the pillow fort | Get past four night lamps without stepping into their light |
| At the cuckoo clock | Pink and blue steps take turns. Jump just before the tick |
| On the crescent moon | Hop on to the turning mobile over the crib and climb to the top |

### The Waterworks

| Aligner | How to get it |
|---|---|
| Inside the glass on the sea bed | Turn a wheel to low water and walk past the crabs |
| On the soap stack | Turn a wheel to high water, sail the soap dish to the rim shelf and climb the bottles |
| On top of the giant spout | Hop from bubble to bubble up three streams |
| On the lighthouse island | Steer the giant duck through five flags |
| At the end of the pipe maze | Two valves decide where the see-through pipes come out |
| At the end of the ghost wash | Ride the belt through brushes, foam, drips and mops, and come out clean |
| Behind the big mug | Scrub off eight patches before they grow back |

## The shop and the nine levels

The shop is on the square, between the yellow and the green door. You can also open it from the title and the pause screen. A product comes back in either of two ways, whichever happens first: win its level, or do its part of the story.

| Level | Product | Game | In the story |
|---|---|---|---|
| 1 | Dental Impression kit | **Mint Run.** A maze chase. Eat every mint. Putty holds the four sweets still | Find three aligners in town |
| 2 | Teeth Whitening Kit | **Blue Light.** Shine the stains away before they reach the teeth, then beat the mug they came in | Find all seven in Sticky Valley |
| 3 | Aligner Care Pack | **Stack Up.** Drop each slab on the one below. Whatever hangs over is cut off | Beat The Big Jawbreaker |
| 4 | Teeth Whitening Pen | **Bright Lines.** Draw lines and close off the stained tooth until 70% is white | Find all seven on The Breakfast Table |
| 5 | UV Ultrasonic Cleaner | **Sonic Clean.** Bounce the ball of light until the aligner is clean | Beat The Grumpy Teapot |
| 6 | Cleansing tablets | **Fizz Pop.** Shoot tablets, match three and free five aligners before the ceiling comes down | Find all seven in Dreamland |
| 7 | Travel Case | **Carry On.** Hop across the airport and bring an aligner to each gate | Beat The Big Alarm |
| 8 | Aligner Cleaner + Whitener | **Foam Storm.** Wash away the gumballs, which break into smaller ones | Find all seven in The Waterworks |
| 9 | Electric Sonic Toothbrush | **Brush Rush.** Ride the brush to the finish: change lane, jump, duck | Beat The Big Clog |

- Levels open one after the other. A product that came back through the story opens the next level too.
- Every level also has a **stand** in the main game, with its product under a bubble. Level 1's is on the square and always open. The other eight are in the four worlds, two in each: take on the crowd there and that level opens straight away. The small map shows every stand with its number, green once its product is back.
- Start again clears the products as well as the aligners.

## Effects

Everything is made by code while the game loads. There are no picture or model files. The nine products are 3D models too.

| Effect | What it does here | Where to see it |
|---|---|---|
| Panning noise | Patterns drift across a surface | Sea, waterfalls, open doors, flames, steam, cloud shadows on the ground |
| UV distortion | Bends a pattern, or the whole picture | Open doors, flames, hot air over the campfire, the toaster and the toffee pit, the ring that runs out when you sense |
| Curvature mask | Lightens raised edges and darkens creases | Every solid thing |
| Edge falloff | Clear in the middle, bright at the rim | The bubble round each aligner and each stand, lamp glass, the floating lanterns in Dreamland |
| Opacity maps | Decide which parts are solid, and which go first as something fades | Flames, smoke, steam, bubbles |
| Vertex displacement | Moves the shape itself | Waves, the falls, grass that bends away from the ghost, swaying flames |
| Depth gradient | Clear shallows that turn deep blue, foam round whatever stands in the water, firelight on whatever is near | The sea, the Waterworks, the campfire at night |
| Flow maps | Carry the water along the shore | The sea round the town |
| Particle emitters | Embers, smoke, steam, spray, bubbles | Campfire, chimneys, the falls, pans on the Breakfast Table, the Waterworks |
| Soft particles | Fade out where they touch something solid | Smoke, steam and mist |
| Procedural modelling | Shapes grown from rules, the same for every player | Corals, sponges, weed, stones, logs, crystals, herbs, candles |
| Bloom | Light spills from whatever is brighter than white | Lamps and windows at night, fire, open doors |
| Fire | Flames with light, embers and smoke | Campfire, cake candles, bowls at the doors and the boss gates, gas rings, the copper boiler, lanterns |

- **Strength of the bloom:** `glow: 0.85` near the top of `js/lens.js`.
- **Colours of the flames:** `CS.FLAMES` in `js/fire.js`.
- **A new fire, some steam or a clump of plants in a world:** `K.torch`, `K.candle`, `K.steam` and `K.grow` at the end of `js/grow.js`.

## Change things

- **Products, codes and shop links:** `js/codes.js`. It is set up for the UK shop, caspersmile.uk. A US version needs its own products, links and codes.
- **How hard the main game is:** `CS.HARD` at the top of `js/danger.js`. Where the level stands and the packs of bugs are: `STANDS` and `PACKS` in the same file. `guard: 1` or `guard: false` next to an aligner in a `js/w-*.js` file limits its guards or takes them away.
- **The nine levels:** one file each, `js/level1.js` to `js/level9.js`. The numbers for speed, time and goals are in the first lines. `js/arcade.js` holds what they share, such as the three lives.
- **The 3D products:** `js/goods.js`.
- **How the ghost moves:** `CS.MOVE` at the top of `js/player.js` (run speed, jump, glide, dash, slam, how close you need to be to pick up).
- **When the doors open:** `need` at the top of each `js/w-*.js` file. **Hat prices:** `CS.HAT_LIST` in `js/realms.js`.
- **Wording:** title, pause and end screens are in `index.html` and near the top of `js/ui.js`. Townsfolk lines are at the top of `js/folk.js`, and each world's residents are in its own `js/w-*.js` file. The how-to-play tips are under `LESSONS` in `js/main.js`. Place names are the `place:` entries in `js/places.js` and the world files.

## Files

| File | What it holds |
|---|---|
| `index.html`, `css/` | Screens and styles. `css/font.css` holds the Outfit typeface |
| `js/main.js` | Starts the game, saving, pickups, travel, the ending, picture quality |
| `js/w-candy.js`, `w-breakfast.js`, `w-dream.js`, `w-bath.js` | One file for each world: ground, tasks, enemies, boss, residents |
| `js/codes.js` | The nine products, their links and discount codes |
| `js/corner.js` | The shop on the square and its screens |
| `js/goods.js`, `show.js` | The nine products as 3D models, and how they turn in the shop screens |
| `js/arcade.js`, `level1.js` to `level9.js` | What the nine levels share, and the levels themselves |
| `js/danger.js` | Hearts, guards, level stands, and how hard it all is |
| `js/realms.js` | The list of worlds, the doors, the hat stand |
| `js/kit.js`, `props.js`, `boss.js`, `foes.js`, `air.js` | Shared parts for building worlds: ground, sky, moving platforms, switches, races, bosses, enemies |
| `js/brand.js`, `aligner.js`, `ghost.js` | Logo, the aligner and its case, the mascot and its hats |
| `js/world.js`, `town.js`, `places.js`, `games.js` | The town: island, houses, hiding places, ball game, races |
| `js/items.js`, `folk.js` | Aligners, townsfolk, mints, the town's enemies |
| `js/player.js`, `camera.js`, `col.js`, `input.js` | Movement, camera, collisions, controls |
| `js/lens.js`, `maps.js`, `smoke.js`, `fire.js`, `grow.js` | The effects: bloom and hot air, noise and flow maps, particles, fire, grown scenery |
| `js/ui.js`, `fx.js`, `audio.js`, `util.js` | On-screen text and map, small bursts and splashes, music and sound, shared helpers and materials |

## Before it goes public

- All the wording in the game, with the names of the levels, was written for this build and needs a brand check. The product names are the shop's own, taken from caspersmile.uk on 28 December 2026, so check them if the shop changes. There are no prices in the game.
- The logo is the real artwork. The nine products, the aligner, case, retainer and mascot are 3D models made by eye from the shop's photos and the logo, so check each one against the real product.
- The discount codes are samples. Make them real or empty them first, as described under Discount codes. Then open every product link and try every code once in the live shop.
- Tested in Chrome on one Windows PC, at desktop and phone sizes, mostly by a program that plays the game. Let a few people try it before you settle how hard it should be. Not tested on real phones, in Safari or Firefox, or on a slow computer. The sound levels were measured, not listened to.
