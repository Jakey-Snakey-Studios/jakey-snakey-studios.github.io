# The Light Gun Standard

Version 1, 1 Jan 2027. Asked for by Jacob: every shooter, old and new, plays the same way with a light gun. The code is `studio/jss-lightgun.js`, with `studio/gunlink.js` (the X-Gunner's kick) beside it. Edit these masters, then copy both files into each game's `lib/`.

## What Every Shooter Must Do

1. **One Light Gun Mode**, on or off in Settings, remembered for all games on the site. Pointer hidden on every screen, one crosshair from the title screen on, full screen with Esc kept for the game (hold Esc to leave), and a thin white border (0.75% of the screen, 5 px at least). Chrome and Edge only allow full screen after a first pull.
2. **No gun in hand** while the mode is on. The player holds the gun. Lasers and scopes stay: the dart blaster's beam in Gun Range, the laser sight in Steel Badge, the rifle's scope.
3. **Generous hits.** Hit areas at least 1.3 times the body, never under 2.2% of the screen height. After that, a shot that hits nothing goes to the nearest target within 4.5% of the screen height (6% with the mode on), if nothing solid is in the way. Never a civilian or a "hold fire" target.
4. **One impact.** `JSSGun.impact(x, y)` on every hit, in every game, mode on or off. It is Dead Man's Hand's yellow star, about 13% of the screen height, 0.13 s. Blood, sparks and dust are the game's own. No white flash on the body.
5. **The X-Gunner's beat.** See Pace.
6. **Big buttons.** At least 7.4% of the screen height with the mode on. A near miss still presses a button, and the button under the aim when the trigger was pulled is the one that counts. Long lists get two big scroll buttons.
7. **Calibration.** Five marks: middle and corners. One correction, shared by all games.
8. **One trigger.** No held combinations and nothing that needs a second button. Off the screen reloads.

## Pace

Read from the X-Gunner's own program (V261222) and firmware (V261214) on 1 Jan 2027:

- **Single:** one pull is one click.
- **Rapid:** 10 clicks a second from the factory, 1 to 15 in its settings, for as long as the trigger is held.
- **Several games open:** one page at a time can hold the gun. `gunlink.js` 1.2 passes it to the page in front and takes it back on return. Check with `node studio/qa/guntabs.mjs`.
- **Connecting:** a button that connects the gun must not also ask for full screen: one press allows the browser one thing, and its port list was refused (Jacob, 1 Jan 2027: "couldn't connect"). Give a game's own connect button `data-jss-port`. Check with `node studio/qa/gunconnect.mjs` and `node studio/qa/gunlink.mjs`.
- **Kick:** the coil needs 70 ms between two kicks. 10 a second (100 ms) is safe.

So the beat is 0.1 s:

| Weapon | Code | Used by |
|---|---|---|
| Fires while held | `JSSGun.RAPID` (0.1 s) | rifles, chainguns, blasters |
| One shot a pull | `JSSGun.gap(1)` (0.085 s) | pistols and revolvers |
| Heavy | `gap(2)` to `gap(6)` | tank shells, magnums, shotguns, dynamite |

`gap` is 15 ms short, so a click that comes a little early still counts. Timers must carry the remainder (`cd = Math.max(cd, -1 / 30) + RAPID`), or ten a second turns into eight at 60 frames. Keep a click for a tenth of a second if it came while the gun was not ready. When a rate changes, scale damage or ammunition so that the strength per second stays as it was. Then check that whatever one shot used to drop still drops with one.

## Adding It To A Game

1. Copy both files into `lib/`. Make the script the **first** one in `<head>`, before the game's code: `<script src="lib/jss-lightgun.js?v=VERSION"></script>`.
2. `JSSGun.hook({ playing: () => ..., changed: on => ..., own: '#crosshair', grow: '.btn' })`. `playing` is true only while shots count.
3. Two settings buttons: `<button data-jss-gun="mode">` and `<button data-jss-gun="setup">`. The module fills them in.
   And the Gun Kick row (1.1): a `<span data-jss-gun="kicknote">`, `<button data-jss-gun="try" data-kinds="magnum:Magnum,shotgun:Shotgun">`, `<button data-jss-gun="kick">`, and `kickadd` only where two can play. Copy it from Steel Badge's Settings.
4. Hide the held gun while `JSSGun.on`.
5. `JSSGun.shot('pistol')` for each round fired (`light`, `pistol`, `auto`, `magnum`, `rifle`, `shotgun`), `JSSGun.impact` for each hit, `JSSGun.near` for near misses.
6. A controller that steers the game's own crosshair calls `JSSGun.pad(true)`.
7. **Light the button that the shot will press.** With a saved calibration, CSS `:hover` follows the raw gun and lights a neighbour; the module marks the right button with `.jgHot`. So never style plain `:hover` on a button. Write both, and `:where` keeps the rule's strength as it was:

   ```css
   :where(html:not(.jss-lg)) .btn:hover, :where(html.jss-lg) .btn.jgHot, .btn:focus-visible { /* the lit look */ }
   ```

   The `html.jss-lg` part matters: without it the button stays lit after the mode is turned off. Found in Gun Range 0.12.1 (1 Jan 2027). Check with its `tools/qa/gunpress.mjs`, a simulated gun with a calibration that presses every button.

Test switches: `?lightgun` turns the mode on, `?lightgun=0` off, `?window` keeps the page out of full screen.

## Where It Comes From

- [XgunnerGUI](https://github.com/cmjdbb/XgunnerGUI): rapid fire from 1 to 15 clicks a second.
- [Batocera's light gun guide](https://wiki.batocera.org/emulators:lightgun_games): calibrate once for the whole system, and no crosshair when a game can do without one. We show one from the start, because Jacob asked for it.
- Dead Man's Hand: the hit star and the hit areas that Jacob already liked.
