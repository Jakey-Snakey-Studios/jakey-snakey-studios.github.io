# Backlog

All 0.9.x art and sound were scrapped on Dec 13, 2026 (Jacob: "sucks big time"). The game is off the Showcase and the
live page is a holding card until the rebuild reaches a new Vertical Slice. The old fight code stays in `js/game.js`
and `index.template.html` as reference only.

## The Brawler We're Building
References: Streets of Rage 4, Final Fight, TMNT: Shredder's Revenge, Fight'N Rage, River City Girls. Original game, not a copy.

1. **Big, readable fighters.** About a third of the screen tall, with faces, muscle and clothing that read at phone size.
2. **Hits that feel heavy (the priority).** Hit-stop on every hit, screen shake on big ones, enemies stagger, fold and bounce off the ground, recorded smacks and crunches.
3. **Simple to play, deep to master.** One attack button for a four-hit combo, plus jump, grab and special. Juggles, wall bounces, throwing enemies into each other.
4. **A small, distinct cast.** Three or four fighters (all-rounder, fast, big grappler). Enemies you can tell apart by outline: knife guy, charger, blocker, big guy you don't grab.
5. **Short stages that feel like places.** About eight stages, 5 to 8 minutes each: street, subway, rooftop, factory, a moving train or elevator. A boss with a personality and an intro card at the end of each.
6. **Built for phones and iPads.** Big buttons, optional assist aim, no fiddly inputs; one stage per sitting.
7. **A reason to replay.** Stage scores and grades, unlockable fighters, harder difficulty levels; one-iPad co-op later.

## Now
- [x] Look: **gritty** (Jacob, Dec 13). Night city, wet asphalt, sodium and neon light, worn clothes, blood and bruises; Streets of Rage 4 and Final Fight weight, not cartoony
- [x] Hero made in Meshy (Dec 13): textured, simplified to 30k triangles, rigged, with walk, run, fight stance, left jab, straight right, left hook and right uppercut. Files and the style-frame scene script in `Game Assets/Meshy/Knuckle Row`. 55 credits so far
- [ ] Style frame v1 shown to Jacob (Dec 13): hero throwing a straight right on a night street built from library brick, plaster, steel and Poly Haven props. Still rough: flat steel door, hydrant reads as floating, sign cut off, no skyline in shot. Needs his verdict, then a new font pair and palette
- [ ] Fighter pipeline: 3D models (Meshy, rigged and animated with Mixamo) rendered to large pixel sprites (160 px or taller). In the library already: Quaternius animation libraries (jab, cross, hook, hit reacts, knockback, get-up, death, jump, run, throw); Mixamo Prisoner, Yaku, Romero and Copzombie as enemy bases. Still needed: kicks, grab and throw, knockdown falls, fight idle (Mixamo download)
- [ ] First fighter end to end: idle, walk, run, four-hit combo, jump attack, grab, throw, hurt, knockdown, get-up
- [ ] Hit feel pass on the new fighter: hit-stop, shake, stagger and bounce, recorded impact sounds from the library
- [ ] New stage 1 backdrop to match the new fighter scale
- [ ] New sound set and an original music track (nothing reused from 0.9.x)

## Next
- [ ] Vertical Slice: stage 1 with three enemy types and a boss, then back on the Showcase
- [ ] Second and third playable fighters and character select
- [ ] Stages 2 to 4

## Later
- [ ] Stages 5 to 8, grades, unlocks, difficulty levels
- [ ] Two-player co-op on one iPad
