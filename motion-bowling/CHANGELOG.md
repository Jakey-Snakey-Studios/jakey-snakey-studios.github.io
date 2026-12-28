# Motion Bowling Changelog

## 0.9.4 (28 Dec 2026): First In Line
- Tracking comes first. On some computers, drawing the game slowed body tracking to a crawl. The game now draws 30 pictures a second there, and remembers it for a week.
- The hand pointer moves on every drawn picture and is matched to how fast your camera is really read.
- A long freeze no longer stops the tracking for good.

## 0.9.3 (28 Dec 2026): Fast Eyes
- Faster webcams work properly. At 60 pictures a second the ball often could not be picked up, because tiny shakes in the tracking looked like the hand moving.
- Body tracking runs on its own thread, so a fast camera no longer slows the picture down.
- The webcam starts with the game once you have allowed it, so your hand works on the menu straight away.
- With two cameras, the one you plugged in is used instead of the laptop's own.

## 0.9.2 (26 Dec 2026): Quiet Lane
- The motion tracking library can no longer send usage statistics to Google. The page only talks to its own site.

## 0.9.1 (26 Dec 2026): Steady Lights
- Strike shows no longer make the room flicker. Only the neon tubes pulse, and every burst of light swells and fades.
- Going back to the menu can no longer fail if the chosen alley is still loading.

## 0.9.0 (25 Dec 2026): First Public Version
The same game as the test page of 25 Dec 2026 (`/test/bowling/`), now public with a Showcase card.
- Thirteen alleys and 100 Pins. Play with a webcam or the mouse.
- An invisible bowler picks up, swings and releases the ball.
- Still to come before 1.0: a check with a real webcam, sounds by ear, a 20-minute run.
