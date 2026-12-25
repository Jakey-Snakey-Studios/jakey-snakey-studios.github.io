# Showcase Films
Serve all the game folders side by side on 127.0.0.1:8099, then run these from this folder (needs Playwright and ffmpeg).
- `node film.js <slug> scout 0 60`: one picture a second, to choose the best part.
- `node film.js <slug> film 4-24 0 1920 1080`: films that part, exactly 60 frames a second of game time, into `clips/`.
- `bash enc.sh <slug> <second for the picture> [trim start] [trim length]`: makes the TV clip, the phone clip and the shelf picture.
- `node logos.js`: takes the titles from the games' own title screens.
- `dir/<slug>.js` steers a demo into constant action (Void Ace: `GO=1 SKIP=0 D=1.5`, Wreck Rally: `D=2`).

## On The RTX (Dec 2026, Use This One)
Films on the graphics card with the same stepped clock, and rests when the card gets warm. One game per test turn.
1. Put a complete copy of the public build in one folder: `git archive origin/main` into `<folder>/<slug>/`. Loading over the internet can run out of time.
2. `ROOT=<folder> OUT=<clips folder> node filmgpu.mjs <slug> film 3-11,18-26` films those seconds of the game into `<slug>-raw.mp4`. `scout 60` takes a picture a second instead. Void Ace needs `GO=1 SKIP=0`: it paints its sky once, and a skipped frame leaves it black.
3. Look through the raw film, then `OUT=<clips folder> bash cut.sh <slug> <picture second> <from-to> [from-to ...]` joins the best parts into both clips and the shelf picture.
4. Raise the `SHELL` number in `sw.js`, so saved copies pick up the new files.
