# Crooked Town

A 3D browser game for Caspersmile. You play the blue ghost, with the frosted aligner case on its back. The town is a dental arch with 14 leaning houses. Find the 12 hidden aligners, and each one pulls the town a little straighter. After the last one, a giant clear aligner seats over the street.

## Play it

Double-click `index.html`. It needs an internet connection, because the 3D engine (three.js 0.160.0) loads from cdn.jsdelivr.net. Everything else is in this folder.

- Progress saves in the browser. Start again is on the title and pause screens.
- To put it online, upload this folder as it is. There is no build step.
- To run it with no internet, save `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js` into `js/` and point the one `cdn.jsdelivr.net` line in `index.html` at it.

## Controls

| | Keyboard and mouse | Phone |
|---|---|---|
| Move | WASD or arrow keys | Left thumb |
| Look | Drag the mouse | Right thumb |
| Jump | Space, again in the air, hold to glide | Jump |
| Dash | F | Dash |
| Ring, ride, or sense the nearest aligner | E | Sense |
| Sound | M | Button at the top |
| Pause | Esc or P | Button at the top |

A gamepad works too.

## Where the aligners are (spoilers)

Eight are All-Day and come out in daylight. Four are Nightlong and come out after dark. Ring any bell to swap day and night.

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

## Change things

- **Shop button on the end screen:** fill in `data-shop-url` and `data-shop-label` on the `<body>` line of `index.html`. Empty means no button. Set it per market: UK is caspersmile.uk, USA is caspersmile.com.
- **How the ghost moves:** `CS.MOVE` at the top of `js/player.js` (run speed, jump, glide, dash, how close you need to be to pick up).
- **Wording:** title, pause and end screens are in `index.html` and near the top of `js/ui.js`. Townsfolk lines are at the top of `js/folk.js`. The how-to-play tips are under `LESSONS` in `js/main.js`. Place names are the `place:` entries in `js/places.js`.

## Files

| File | What it holds |
|---|---|
| `index.html`, `css/` | Screens and styles. `css/font.css` holds the Outfit typeface |
| `js/main.js` | Starts the game, saving, pickups, the ending, picture quality |
| `js/brand.js`, `aligner.js`, `ghost.js` | Logo, the aligner and its case, the mascot |
| `js/world.js`, `town.js`, `places.js` | Island, sea and sky, the houses, the hiding places |
| `js/items.js`, `folk.js` | Aligners, townsfolk, mints, sugar bugs |
| `js/player.js`, `camera.js`, `col.js`, `input.js` | Movement, camera, collisions, controls |
| `js/ui.js`, `fx.js`, `audio.js`, `util.js` | On-screen text and map, effects, music and sound, shared helpers |

## Before it goes public

- All the wording in the game was written for this build and needs a brand check. It makes no treatment claims and has no prices, gifts or offers.
- The logo is the real artwork. The aligner, case and mascot are 3D models made from the brand's product photos and logo, so check them against the real product.
- Tested in Chrome on one Windows PC, at desktop and phone sizes. Not tested on real phones, in Safari or Firefox, or on a slow computer. The sound levels were measured, not listened to.
