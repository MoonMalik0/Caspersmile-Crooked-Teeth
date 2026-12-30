# Crooked Town, the pitch copy

The short version of the game for the pitch: Crooked Town and one maze game, Mint Run, with six levels. The full game, with its worlds, bosses and nine products, is in `game-crooked-town` and has not been changed.

## How it goes

1. **Title**, with a still popup over it: **Major discounts**, £30, £10 and £5 as 3D numbers with the levels that win them. Play in the popup starts the game, the X closes it.
2. **The note.** What we're offering for free: Level 1 £5, Level 3 £10, Level 6 £30. Under it: "You keep the highest discount you win. Discounts can't be combined. Fail level 6? Try again after 24 hours." Button: Agree.
3. **How to play.** Four big arrow keys come up out of the sea, and the ghost moves when you press them. Button: Start game.
4. **The town.** The blue door leads to the next level you have not cleared. The next prize stands on top of it.
5. **Clear level 1, 3 or 6** and a popup opens in the town: you hold the amount up, with a code beside it.

The 12 aligners are still hidden in the town. Each one you find pulls the houses straighter, and the twelfth plays the ending.

## The popup with the major discounts

- It opens every time the title screen opens, and stays until the player presses Play, the X or Escape. Pressing beside it does nothing. It no longer opens once there is nothing better left to win.
- Nothing in it moves. The game draws the picture from the amounts in `js/offer.js`, so it is always right when an amount changes.
- While level 6 is closed, the line in it says when it opens again.
- To leave it out, set `show: false` under `popup` in `js/offer.js`.

## Only the highest prize counts

The prizes do not add up. £5 and then £10 makes £10, not £15.

- **A new prize replaces the one before.** In the popup the £10 comes up and knocks the £5 out of your hands. The list of levels shows the £5 greyed out, "Replaced by £10", and its code is gone. There is never more than one code on screen.
- **Failing takes nothing away.** Whoever has £10 and fails level 6 sees "You still have £10", with that code.

## Failing level 6 closes it for 24 hours

- A try is three lives. When they are gone, level 6 closes for 24 hours. The time counts down on the card, on the blue door and in the list of levels.
- Until then the player has the £10 to use, and can play levels 1 to 5 again.
- After 24 hours the door opens and **the £30 can be won again**. If a failed try should lose the £30 for good, change `oneTry: false` to `oneTry: true` in `js/offer.js`. The level then opens again after 24 hours only to be played, and the player keeps the £10. Change the last line of the note in the same file to match.
- Levels 1 to 5 can be tried again straight away.
- Leaving the level, closing the page or starting a new game does not give new lives or shorten the wait.

## Before you show it

- Open `index.html` with a double-click. It needs an internet connection, because the 3D engine (three.js 0.160.0) loads from cdn.jsdelivr.net.
- **Start clean:** open it once with `?reset` at the end of the address. That clears everything played on this computer, the 24 hours too. The note and How to play only show in a new game.
- To jump ahead, add one of these to the end of the address. They save nothing, so your own game stays as it is:
  - `?level=6` opens that level, 1 to 6.
  - `?win=3` shows the moment £10 replaces the £5, and `?win=6` the moment £30 replaces the £10.
  - `?lose=6` shows what somebody sees who has £10 and fails level 6.
  - `?lose=6&wait=20` shows the same with 20 seconds instead of 24 hours, so you can watch the door open again.

  The popup does not open with these.

## What to change, and where

| What | File |
| --- | --- |
| Amounts, the levels that win them, codes, the 24 hours, and the words in the popup, on the note and on How to play | `js/offer.js` |
| How hard each maze is, its map and its colours | `js/mazes.js` |

After changing a file, raise the number in `?v=3` everywhere in `index.html`, or people who played before may get a mix of old and new files.

## Still a sample

- **The codes MINT5, MINT10 and MINT30 are not real.** They do not exist in the shop, and the game says "Sample code, not live yet" above each one. When there are real ones, put them in `js/offer.js` and change `live: false` to `live: true`. Anybody can read that file on a website, so real codes need an end date and a limit on how often they can be used.
- **The 24 hours are only kept in the player's own browser.** Another phone, a private window, clearing the browser or changing the clock gets round them. To hold for real, players have to sign in, and the shop has to keep the time.
- **The shop has to keep to the same rule.** Do not let the three codes combine with each other, so nobody can use two on one order. Somebody who copied the £5 code before winning the £10 still knows it, and could use it on another order. To stop that, every player needs a code of their own, and the shop has to cancel it when they win a higher one. The game cannot do that by itself.
- The note at the start does not give the terms of the discount yet: which products it is for, from what order value, and until when. That has to be decided, and it belongs in the note.

## Tested

In Chrome on Windows, at computer, tablet and phone sizes, with keys, mouse, touch and a gamepad. Not on a real phone, a Mac, Safari or Firefox.
