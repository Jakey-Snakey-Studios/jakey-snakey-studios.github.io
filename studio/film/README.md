# Showcase Films
Serve all the game folders side by side on 127.0.0.1:8099, then run these from this folder (needs Playwright and ffmpeg).
- `node film.js <slug> scout 0 60`: one picture a second, to choose the best part.
- `node film.js <slug> film 4-24 0 1920 1080`: films that part, exactly 60 frames a second of game time, into `clips/`.
- `bash enc.sh <slug> <second for the picture> [trim start] [trim length]`: makes the TV clip, the phone clip and the shelf picture.
- `node logos.js`: takes the titles from the games' own title screens.
- `dir/<slug>.js` steers a demo into constant action (Void Ace: `GO=1 SKIP=0 D=1.5`, Wreck Rally: `D=2`).
